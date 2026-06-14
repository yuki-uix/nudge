import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

interface CheckInEmailProps {
  goalTitle: string;
  checkInId: string;
  lastResponse: string | null;
  appUrl: string;
}

export function CheckInEmail({
  goalTitle,
  checkInId,
  lastResponse,
  appUrl,
}: CheckInEmailProps) {
  const replyUrl = `${appUrl}/checkins/${checkInId}`;

  return (
    <Html>
      <Head />
      <Preview>Time to check in on: {goalTitle}</Preview>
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
            <Heading style={{ fontSize: "20px", color: "#111827", marginBottom: "8px" }}>
              Check-in: {goalTitle}
            </Heading>

            {lastResponse ? (
              <Text style={{ color: "#6b7280", fontSize: "14px", marginBottom: "24px" }}>
                Last time you said: <em>&ldquo;{lastResponse}&rdquo;</em>
              </Text>
            ) : (
              <Text style={{ color: "#6b7280", fontSize: "14px", marginBottom: "24px" }}>
                This is your first check-in. How has it been going?
              </Text>
            )}

            <Text style={{ color: "#111827", fontSize: "16px", marginBottom: "24px" }}>
              Where are you actually at right now? What&rsquo;s moved since last time, and
              what&rsquo;s still stuck?
            </Text>

            <Button
              href={replyUrl}
              style={{
                backgroundColor: "#111827",
                color: "#ffffff",
                padding: "12px 24px",
                borderRadius: "6px",
                fontSize: "14px",
                fontWeight: "600",
                textDecoration: "none",
                display: "inline-block",
              }}
            >
              Reply to Check-in
            </Button>

            <Text style={{ color: "#9ca3af", fontSize: "12px", marginTop: "24px" }}>
              Or reply directly to this email.{" "}
              <Link href={`${appUrl}/settings`} style={{ color: "#9ca3af" }}>
                Manage notifications
              </Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
