import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { inngest } from "@/inngest/client";

const createGoalSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  targetDate: z.string().datetime().optional(),
  schedule: z.object({
    frequency: z.enum(["daily", "weekly"]),
    dayOfWeek: z.number().min(0).max(6).optional(),
    checkInHour: z.number().min(0).max(23),
    checkInMinute: z.number().min(0).max(59).default(0),
  }),
});

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createGoalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { title, description, targetDate, schedule } = parsed.data;

  const user = await prisma.user.findUniqueOrThrow({ where: { clerkId: userId } });

  const goal = await prisma.goal.create({
    data: {
      userId: user.id,
      title,
      description,
      targetDate: targetDate ? new Date(targetDate) : null,
      schedules: {
        create: {
          frequency: schedule.frequency,
          dayOfWeek: schedule.dayOfWeek,
          checkInHour: schedule.checkInHour,
          checkInMinute: schedule.checkInMinute,
        },
      },
    },
    include: { schedules: true },
  });

  // Fire-and-forget: if Inngest isn't running (e.g. dev without keys), goal creation still succeeds
  inngest.send({ name: "nudge/goal.created", data: { goalId: goal.id } }).catch(() => {});

  return NextResponse.json({ goal }, { status: 201 });
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUniqueOrThrow({ where: { clerkId: userId } });

  const goals = await prisma.goal.findMany({
    where: { userId: user.id },
    include: {
      schedules: true,
      checkIns: {
        orderBy: { scheduledAt: "desc" },
        take: 1,
      },
      _count: { select: { checkIns: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ goals });
}
