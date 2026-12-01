import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** Token para Atajos: se muestra UNA vez; en BD solo queda el hash SHA-256. */
export function generateToken() {
  const token = `pila_${randomBytes(24).toString("base64url")}`;
  return { token, hash: hashToken(token), prefix: token.slice(0, 9) };
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function readBearer(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const fromHeader = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : null;
  return fromHeader ?? req.headers.get("x-pila-token")?.trim() ?? null;
}
