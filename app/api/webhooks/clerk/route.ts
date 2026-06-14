import { headers } from "next/headers";
import { Webhook } from "svix";
import { prisma } from "@/lib/db";

type UserCreatedEvent = {
  type: "user.created";
  data: {
    id: string;
    primary_email_address_id: string;
    email_addresses: { id: string; email_address: string }[];
  };
};

type WebhookEvent = UserCreatedEvent;

export async function POST(req: Request) {
  const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return new Response("Webhook secret not configured", { status: 500 });
  }

  // 1. 拿到请求头里的签名信息
  const headerPayload = await headers();
  const svixId = headerPayload.get("svix-id");
  const svixTimestamp = headerPayload.get("svix-timestamp");
  const svixSignature = headerPayload.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return new Response("Missing svix headers", { status: 400 });
  }

  // 2. 验证签名，确认请求来自 Clerk 而不是伪造的
  const payload = await req.text();
  const wh = new Webhook(webhookSecret);
  let event: WebhookEvent;

  try {
    event = wh.verify(payload, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as WebhookEvent;
  } catch {
    return new Response("Invalid signature", { status: 401 });
  }

  // 3. 处理 user.created 事件，把用户写入数据库
  if (event.type === "user.created") {
    const primaryEmail = event.data.email_addresses.find(
      (e) => e.id === event.data.primary_email_address_id
    )?.email_address;

    if (!primaryEmail) {
      return new Response("No primary email", { status: 400 });
    }

    await prisma.user.create({
      data: {
        clerkId: event.data.id,
        email: primaryEmail,
      },
    });
  }

  return new Response("OK", { status: 200 });
}
