import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

interface InsightEmailProps {
  goalTitle: string;
  commitmentScore: number;
  blockers: string[];
  followUpQuestion: string;
}

const scoreLabel: Record<number, string> = {
  1: "回复比较模糊，缺乏具体行动计划",
  2: "有些不确定，下一步还不够清晰",
  3: "有一定进展，但还有提升空间",
  4: "方向清晰，行动意愿强",
  5: "非常具体，显示出强烈的承诺",
};

export function InsightEmail({
  goalTitle,
  commitmentScore,
  blockers,
  followUpQuestion,
}: InsightEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>你的 AI 洞察来了 — {goalTitle}</Preview>
      <Body style={{ backgroundColor: "#f9fafb", fontFamily: "sans-serif" }}>
        <Container style={{ maxWidth: "560px", margin: "40px auto", padding: "0 20px" }}>
          <Section
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "8px",
              padding: "32px",
              border: "1px solid #e5e7eb",
            }}
          >
            <Heading style={{ fontSize: "18px", color: "#111827", marginBottom: "4px" }}>
              AI 洞察
            </Heading>
            <Text style={{ color: "#6b7280", fontSize: "13px", marginTop: "0", marginBottom: "24px" }}>
              {goalTitle}
            </Text>

            {/* Commitment Score */}
            <Section
              style={{
                backgroundColor: "#f9fafb",
                borderRadius: "6px",
                padding: "16px",
                marginBottom: "20px",
              }}
            >
              <Text style={{ fontSize: "12px", color: "#9ca3af", margin: "0 0 4px 0", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                承诺指数
              </Text>
              <Text style={{ fontSize: "28px", fontWeight: "700", color: "#111827", margin: "0 0 4px 0" }}>
                {commitmentScore} <span style={{ fontSize: "16px", color: "#9ca3af" }}>/ 5</span>
              </Text>
              <Text style={{ fontSize: "13px", color: "#6b7280", margin: "0" }}>
                {scoreLabel[commitmentScore] ?? ""}
              </Text>
            </Section>

            {/* Blockers */}
            {blockers.length > 0 && (
              <Section style={{ marginBottom: "20px" }}>
                <Text style={{ fontSize: "12px", color: "#9ca3af", margin: "0 0 8px 0", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  识别到的障碍
                </Text>
                {blockers.map((b, i) => (
                  <Text key={i} style={{ fontSize: "14px", color: "#374151", margin: "0 0 4px 0", paddingLeft: "12px", borderLeft: "2px solid #e5e7eb" }}>
                    {b}
                  </Text>
                ))}
              </Section>
            )}

            {/* Follow-up question */}
            <Section
              style={{
                borderTop: "1px solid #f3f4f6",
                paddingTop: "20px",
              }}
            >
              <Text style={{ fontSize: "12px", color: "#9ca3af", margin: "0 0 8px 0", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                下次我会问你
              </Text>
              <Text style={{ fontSize: "15px", color: "#111827", margin: "0", fontStyle: "italic", lineHeight: "1.6" }}>
                &ldquo;{followUpQuestion}&rdquo;
              </Text>
            </Section>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
