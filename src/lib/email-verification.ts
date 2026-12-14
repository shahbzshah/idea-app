import { createEmailVerificationToken } from "@/lib/auth";
import { sendEmail } from "@/lib/email";

/**
 * App public base URL for links inside emails. Same env var the password
 * reset email uses.
 */
export function appBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "https://app-green-ten-35.vercel.app";
}

/**
 * Send the "verify your email" message. Returns true when the provider
 * accepted it; failures are logged, not thrown — registration still succeeds
 * and the user can ask for another email.
 */
export async function sendVerificationEmail(user: {
  id: string;
  email: string;
  name?: string | null;
}): Promise<boolean> {
  try {
    const token = await createEmailVerificationToken(user);
    const url = `${appBaseUrl()}/verify-email?token=${encodeURIComponent(token)}`;
    await sendEmail(
      user.email,
      "Verify your Ideas App email",
      `<p>Confirm this email address for your Ideas App account.</p>
       <p><a href="${url}">Verify your email</a> (expires in 24 hours).</p>
       <p>If you didn't create this account, ignore this email.</p>`
    );
    return true;
  } catch (err) {
    console.error("[email-verification] send failed:", err);
    return false;
  }
}
