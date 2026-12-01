import { parseAmount } from "@/lib/money";

export const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};

export const money = (fd: FormData, k: string) => parseAmount(str(fd, k) ?? "");

export const int = (fd: FormData, k: string, min = -Infinity, max = Infinity) => {
  const v = Number.parseInt(str(fd, k) ?? "", 10);
  return Number.isFinite(v) && v >= min && v <= max ? v : null;
};

export const dec = (fd: FormData, k: string) => {
  const raw = str(fd, k);
  if (!raw) return null;
  const v = Number(raw.replace(",", "."));
  return Number.isFinite(v) ? v : null;
};

export const list = (fd: FormData, k: string) =>
  (str(fd, k) ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export type ActionState = { ok?: boolean; error?: string; message?: string } | null;
