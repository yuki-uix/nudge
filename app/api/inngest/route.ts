import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { sendCheckIn } from "@/inngest/send-checkin";
import { analyzeResponse } from "@/inngest/analyze-response";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [sendCheckIn, analyzeResponse],
});
