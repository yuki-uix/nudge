import { inngest } from "./client";
import { prisma } from "@/lib/db";
import { resend } from "@/lib/email";
import { CheckInEmail } from "@/emails/checkin";

export const sendCheckIn = inngest.createFunction(
  { id: "send-checkin", triggers: [{ cron: "0 * * * *" }] },
  async ({ step }) => {
    const now = new Date();
    const currentHour = now.getUTCHours();
    const currentDay = now.getUTCDay(); // 0=Sun, 6=Sat

    const startOfToday = new Date(now);
    startOfToday.setUTCHours(0, 0, 0, 0);

    const dueGoals = await step.run("fetch-due-goals", async () => {
      return prisma.goal.findMany({
        where: {
          status: "ACTIVE",
          schedules: {
            some: {
              active: true,
              checkInHour: currentHour,
              OR: [
                { frequency: "daily" },
                { frequency: "weekly", dayOfWeek: currentDay },
                { frequency: "weekly", dayOfWeek: null },
              ],
            },
          },
          // skip goals that already got a check-in today
          checkIns: {
            none: {
              scheduledAt: { gte: startOfToday },
              status: { in: ["SENT", "RESPONDED", "ANALYZED"] },
            },
          },
        },
        include: {
          user: true,
          schedules: { where: { active: true } },
          checkIns: {
            orderBy: { scheduledAt: "desc" },
            take: 1,
            include: { response: true },
          },
        },
      });
    });

    const results: { goalId: string; checkInId: string }[] = [];

    for (const goal of dueGoals) {
      const result = await step.run(`send-checkin-${goal.id}`, async () => {
        const checkIn = await prisma.checkIn.create({
          data: {
            goalId: goal.id,
            scheduledAt: now,
            sentAt: now,
            status: "SENT",
          },
        });

        await resend.emails.send({
          from: "Nudge <onboarding@resend.dev>",
          to: goal.user.email,
          subject: `Check-in: ${goal.title}`,
          react: CheckInEmail({
            goalTitle: goal.title,
            checkInId: checkIn.id,
            lastResponse: goal.checkIns[0]?.response?.rawText ?? null,
            appUrl: process.env.NEXT_PUBLIC_APP_URL!,
          }),
        });

        return { goalId: goal.id, checkInId: checkIn.id };
      });

      results.push(result);
    }

    return { sent: results.length, results };
  }
);
