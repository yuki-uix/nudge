import { inngest } from "./client";
import { prisma } from "@/lib/db";
import { resend } from "@/lib/email";
import { CheckInEmail } from "@/emails/checkin";

// Scheduled job: fires per goal schedule, sends check-in email
export const sendCheckIn = inngest.createFunction(
  { id: "send-checkin" },
  { event: "nudge/checkin.schedule" },
  async ({ event, step }) => {
    const { goalId } = event.data as { goalId: string };

    const goal = await step.run("fetch-goal", async () => {
      return prisma.goal.findUniqueOrThrow({
        where: { id: goalId },
        include: {
          user: true,
          checkIns: {
            orderBy: { scheduledAt: "desc" },
            take: 3,
            include: { response: true },
          },
          patterns: { orderBy: { lastSeen: "desc" }, take: 5 },
        },
      });
    });

    const checkIn = await step.run("create-checkin", async () => {
      return prisma.checkIn.create({
        data: {
          goalId: goal.id,
          scheduledAt: new Date(),
          sentAt: new Date(),
          status: "SENT",
        },
      });
    });

    await step.run("send-email", async () => {
      const lastResponse = goal.checkIns[0]?.response?.rawText;

      await resend.emails.send({
        from: "Nudge <checkin@nudge.app>",
        to: goal.user.email,
        subject: `Check-in: ${goal.title}`,
        react: CheckInEmail({
          goalTitle: goal.title,
          checkInId: checkIn.id,
          lastResponse: lastResponse ?? null,
          appUrl: process.env.NEXT_PUBLIC_APP_URL!,
        }),
      });
    });

    return { checkInId: checkIn.id };
  }
);
