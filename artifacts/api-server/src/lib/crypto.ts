import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const ENCRYPTED_PREFIX = "enc:v1:";

function getKey(): Buffer | null {
  const key = process.env.APP_PASSWORD_KEY?.trim();
  if (!key) return null;
  const buf = Buffer.from(key, "hex");
  if (buf.length !== 32) {
    throw new Error("APP_PASSWORD_KEY must be exactly 64 hex characters (32 bytes)");
  }
  return buf;
}

/**
 * Encrypt a plaintext string using AES-256-GCM.
 * Falls back to returning plaintext if APP_PASSWORD_KEY is not set.
 */
export function encryptSecret(plaintext: string): string {
  const key = getKey();
  if (!key) return plaintext; // no key configured — store as-is (dev mode)

  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENCRYPTED_PREFIX}${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypt a value produced by encryptSecret.
 * Transparently handles legacy plaintext values (before encryption was introduced).
 */
export function decryptSecret(stored: string): string {
  if (!stored.startsWith(ENCRYPTED_PREFIX)) {
    return stored; // legacy plaintext — return as-is
  }
  const key = getKey();
  if (!key) {
    throw new Error("APP_PASSWORD_KEY is required to decrypt stored secrets");
  }
  const payload = stored.slice(ENCRYPTED_PREFIX.length);
  const parts = payload.split(":");
  if (parts.length !== 3) throw new Error("Invalid encrypted secret format");
  const [ivHex, tagHex, dataHex] = parts;
  const iv = Buffer.from(ivHex, "hex");
  const tag = Buffer.from(tagHex, "hex");
  const data = Buffer.from(dataHex, "hex");
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return decipher.update(data).toString("utf8") + decipher.final("utf8");
}
