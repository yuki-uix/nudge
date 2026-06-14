import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { inngest } from "@/inngest/client";

const respondSchema = z.object({
  text: z.string().min(1).max(5000),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: checkInId } = await params;
  const body = await req.json();

  const parsed = respondSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const checkIn = await prisma.checkIn.findUnique({ where: { id: checkInId } });
  if (!checkIn) return NextResponse.json({ error: "Check-in not found" }, { status: 404 });
  if (checkIn.status === "RESPONDED" || checkIn.status === "ANALYZED") {
    return NextResponse.json({ error: "Already responded" }, { status: 409 });
  }

  await prisma.$transaction([
    prisma.response.create({
      data: { checkInId, rawText: parsed.data.text },
    }),
    prisma.checkIn.update({
      where: { id: checkInId },
      data: { status: "RESPONDED", respondedAt: new Date() },
    }),
  ]);

  // Fire-and-forget: AI analysis runs asynchronously
  await inngest.send({ name: "nudge/checkin.responded", data: { checkInId } });

  return NextResponse.json({ ok: true });
}
