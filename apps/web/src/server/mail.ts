import { getDb, schema } from "./db/client";

/**
 * Outgoing mail. No email provider is connected during development (none is
 * paid for), so messages are written to the `email_outbox` table and shown in
 * Admin → Mail outbox. To send real email later, add a provider here behind
 * the EMAIL_PROVIDER environment variable — callers do not change.
 */
export async function sendMail(input: { to: string; kind: string; subject: string; body: string }): Promise<void> {
  const db = await getDb();
  await db.insert(schema.emailOutbox).values({ toEmail: input.to, kind: input.kind, subject: input.subject, body: input.body });
}

export function appUrl(pathname: string): string {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return base + pathname;
}
