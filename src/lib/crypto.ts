import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";

declare global {
  var __leadRescueDevEncryptionSecret: string | undefined;
}

function requiresConfiguredSecret(): boolean {
  return (
    process.env.REQUIRE_PROD_SECRETS === "true" ||
    process.env.LIVE_CALLS_ENABLED === "true" ||
    process.env.LIVE_SMS_ENABLED === "true" ||
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim())
  );
}

function deriveKey(): Buffer {
  const configured = process.env.PHONE_ENCRYPTION_SECRET?.trim();
  if (configured) {
    if (requiresConfiguredSecret() && configured.length < 32) {
      throw new Error(
        "PHONE_ENCRYPTION_SECRET must be at least 32 characters in live/hosted deployments."
      );
    }
    return crypto.createHash("sha256").update(`lr-phone-enc-v1:${configured}`).digest();
  }

  if (requiresConfiguredSecret()) {
    throw new Error(
      "PHONE_ENCRYPTION_SECRET is required in live/hosted deployments to encrypt destination phone numbers."
    );
  }

  // Ephemeral CSPRNG fallback for local zero-config demo/tests only (never hardcoded)
  if (!globalThis.__leadRescueDevEncryptionSecret) {
    globalThis.__leadRescueDevEncryptionSecret = crypto.randomBytes(32).toString("hex");
  }
  return crypto
    .createHash("sha256")
    .update(`lr-phone-enc-dev:${globalThis.__leadRescueDevEncryptionSecret}`)
    .digest();
}

export function encryptSensitiveValue(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const key = deriveKey();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSensitiveValue(ciphertext: string | null | undefined): string | null {
  if (!ciphertext) return null;
  const parts = ciphertext.split(":");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  try {
    const iv = Buffer.from(parts[0], "base64");
    const authTag = Buffer.from(parts[1], "base64");
    const encrypted = Buffer.from(parts[2], "base64");
    const decipher = crypto.createDecipheriv(ALGORITHM, deriveKey(), iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}
