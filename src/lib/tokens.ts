import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Código de conexión para Atajos.
 *  • token_hash (SHA-256): para validar cada llamada sin guardar el código en claro.
 *  • token_enc (AES-256-GCM): para poder mostrárselo de nuevo a su dueño en la app.
 */
export function generateToken() {
  const token = `pila_${randomBytes(24).toString("base64url")}`;
  return { token, hash: hashToken(token), prefix: token.slice(0, 9), enc: encryptToken(token) };
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Clave de cifrado derivada de un secreto del servidor (TOKEN_SECRET o, si no existe, la service role key). */
function key() {
  const secret = process.env.TOKEN_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!secret) throw new Error("Falta TOKEN_SECRET o SUPABASE_SERVICE_ROLE_KEY");
  return createHash("sha256").update(`pila-token:${secret}`).digest();
}

export function encryptToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ct]).toString("base64url");
}

/** Devuelve el código o null si no se puede descifrar (p. ej. cambió la clave del servidor). */
export function decryptToken(enc: string | null | undefined) {
  if (!enc) return null;
  try {
    const buf = Buffer.from(enc, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12));
    decipher.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function readBearer(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const fromHeader = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : null;
  return fromHeader ?? req.headers.get("x-pila-token")?.trim() ?? null;
}
