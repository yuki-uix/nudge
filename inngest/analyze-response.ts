import { z } from "zod";
import { inngest } from "./client";
import { prisma } from "@/lib/db";
import { deepseek } from "@/lib/ai";
import { resend } from "@/lib/email";
import { InsightEmail } from "@/emails/insight";

const analysisSchema = z.object({
  blockers: z.array(z.string()),
  blockerTypes: z.array(z.string()),
  followUpQuestion: z.string(),
  commitmentScore: z.number().min(1).max(5),
  patternDetected: z.boolean(),
  patternDescription: z.string().optional(),
});

export const analyzeResponse = inngest.createFunction(
  { id: "analyze-response", triggers: [{ event: "nudge/checkin.responded" }] },
  async ({ event, step }) => {
    const { checkInId } = event.data as { checkInId: string };

    const context = await step.run("fetch-context", async () => {
      return prisma.checkIn.findUniqueOrThrow({
        where: { id: checkInId },
        include: {
          response: true,
          goal: {
            include: {
              user: true,
              checkIns: {
                where: { status: "ANALYZED" },
                orderBy: { scheduledAt: "desc" },
                take: 5,
                include: { response: true },
              },
              patterns: true,
            },
          },
        },
      });
    });

    const analysis = await step.run("call-deepseek", async () => {
      const completion = await deepseek.chat.completions.create({
        model: "deepseek-chat",
        tools: [
          {
            type: "function",
            function: {
              name: "analyze_checkin_response",
              description: "Analyze a user's check-in response and extract structured insights",
              parameters: {
                type: "object",
                properties: {
                  blockers: {
                    type: "array",
                    items: { type: "string" },
                    description: "Specific blockers mentioned by the user",
                  },
                  blockerTypes: {
                    type: "array",
                    items: { type: "string" },
                    description: "Categories: time, environment, motivation, skill, external",
                  },
                  followUpQuestion: {
                    type: "string",
                    description: "A direct, probing follow-up question for the next check-in",
                  },
                  commitmentScore: {
                    type: "number",
                    description: "1-5: how committed the response sounds (1=vague/avoidant, 5=specific/committed)",
                  },
                  patternDetected: {
                    type: "boolean",
                    description: "Whether this response shows a recurring pattern",
                  },
                  patternDescription: {
                    type: "string",
                    description: "Description of the pattern if detected",
                  },
                },
                required: ["blockers", "blockerTypes", "followUpQuestion", "commitmentScore", "patternDetected"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "analyze_checkin_response" } },
        messages: [
          {
            role: "system",
            content:
              "You must respond ONLY by calling the provided function. Never include any text outside the function call. In all string values, do NOT use quotation marks — rephrase to avoid them.",
          },
          { role: "user", content: buildPrompt(context) },
        ],
      });

      const toolCall = completion.choices[0]?.message.tool_calls?.[0];
      if (!toolCall || toolCall.type !== "function") throw new Error("No tool call in response");

      let parsed: unknown;
      try {
        parsed = JSON.parse(toolCall.function.arguments);
      } catch {
        throw new Error(`DeepSeek returned invalid JSON: ${toolCall.function.arguments.slice(0, 200)}`);
      }
      return analysisSchema.parse(parsed);
    });

    await step.run("save-analysis", async () => {
      await prisma.response.update({
        where: { checkInId },
        data: { aiAnalysis: analysis },
      });

      if (analysis.patternDetected && analysis.patternDescription) {
        const existingPattern = context.goal.patterns.find(
          (p) => p.description.toLowerCase().includes(analysis.blockerTypes[0]?.toLowerCase() ?? "")
        );

        if (existingPattern) {
          await prisma.pattern.update({
            where: { id: existingPattern.id },
            data: { frequency: { increment: 1 }, lastSeen: new Date() },
          });
        } else {
          await prisma.pattern.create({
            data: {
              goalId: context.goal.id,
              patternType: analysis.blockerTypes[0] ?? "unknown",
              description: analysis.patternDescription,
            },
          });
        }
      }

      await prisma.checkIn.update({
        where: { id: checkInId },
        data: { status: "ANALYZED", analyzedAt: new Date() },
      });
    });

    await step.run("send-insight-email", async () => {
      await resend.emails.send({
        from: "Nudge <onboarding@resend.dev>",
        to: context.goal.user.email,
        subject: `你的 AI 洞察 — ${context.goal.title}`,
        react: InsightEmail({
          goalTitle: context.goal.title,
          commitmentScore: analysis.commitmentScore,
          blockers: analysis.blockers,
          followUpQuestion: analysis.followUpQuestion,
        }),
      });
    });

    return { analysis };
  }
);

function buildPrompt(context: {
  response: { rawText: string } | null;
  goal: {
    title: string;
    description: string | null;
    user: { email: string };
    checkIns: Array<{ response: { rawText: string; aiAnalysis: unknown } | null }>;
    patterns: Array<{ description: string; frequency: number }>;
  };
}) {
  const history = context.goal.checkIns
    .filter((c) => c.response)
    .map((c) => `- ${c.response!.rawText}`)
    .join("\n");

  const patterns = context.goal.patterns
    .map((p) => `- ${p.description} (seen ${p.frequency}x)`)
    .join("\n");

  return `
Goal: ${context.goal.title}
${context.goal.description ? `Description: ${context.goal.description}` : ""}

User's latest check-in response:
"${context.response?.rawText ?? ""}"

Previous check-in responses:
${history || "None yet"}

Known patterns:
${patterns || "None detected yet"}

Analyze this response. Be direct and probing — your job is accountability, not cheerleading.
`.trim();
}
