/**
 * Shared password policy (client-safe, no server imports).
 * Rules: 10+ characters, not a common password, not all digits, and must not
 * contain the account's email, email username part, or name (case-insensitive).
 */

export const MIN_PASSWORD_LENGTH = 10;

/** Exact user-facing message for the personal-info rule. */
export const PASSWORD_PERSONAL_INFO_ERROR =
  "Password cannot be your email or name";

/** Common/weak passwords that are never accepted. */
const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "12345678", "123456789", "1234567890",
  "qwerty", "qwerty123", "abc123", "letmein", "welcome", "welcome123",
  "admin", "admin123", "administrator", "123456", "1234567", "11111111",
  "iloveyou", "monkey", "dragon", "master", "sunshine", "princess",
  "thetool", "hunter", "opportunity",
]);

export type PasswordIdentity = {
  email?: string | null;
  name?: string | null;
};

function identityTerms(identity?: PasswordIdentity | null): string[] {
  if (!identity) return [];
  const terms: string[] = [];
  const email = (identity.email ?? "").trim().toLowerCase();
  if (email) {
    terms.push(email);
    const username = email.split("@")[0]?.trim();
    // Ignore 1-2 char fragments so a fake address like a@b.co doesn't reject
    // every password containing that letter.
    if (username && username.length >= 3) terms.push(username);
  }
  const name = (identity.name ?? "").trim().toLowerCase();
  if (name) {
    terms.push(name);
    for (const part of name.split(/\s+/)) {
      if (part.length >= 3) terms.push(part);
    }
  }
  return [...new Set(terms)];
}

/**
 * Validate a password. Returns an error message, or null if acceptable.
 */
export function validatePassword(
  password: string,
  identity?: PasswordIdentity | null
): string | null {
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  const lower = password.toLowerCase().trim();
  if (COMMON_PASSWORDS.has(lower)) {
    return "That password is too common - pick something harder to guess.";
  }
  if (/^\d+$/.test(password)) {
    return "Password can't be all numbers.";
  }
  const passwordLower = password.toLowerCase();
  for (const term of identityTerms(identity)) {
    if (passwordLower.includes(term)) {
      return PASSWORD_PERSONAL_INFO_ERROR;
    }
  }
  return null;
}
