import { cn } from "@/lib/cn";

/** Sello de Pila: tres barras que suben, como la batería de tu plata en el mes. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9", className)} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#0F1A14" />
      <rect x="15" y="34" width="9" height="15" rx="4.5" fill="#C6F24E" opacity="0.55" />
      <rect x="27.5" y="25" width="9" height="24" rx="4.5" fill="#C6F24E" opacity="0.8" />
      <rect x="40" y="15" width="9" height="34" rx="4.5" fill="#C6F24E" />
    </svg>
  );
}

export function Logo({ tone = "auto", className }: { tone?: "auto" | "light"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={tone === "light" ? "ring-1 ring-white/10 rounded-[10px]" : undefined} />
      <span
        className={cn(
          "text-2xl font-extrabold tracking-[-0.04em]",
          tone === "light" ? "text-hero-text" : "text-text",
        )}
      >
        pila
      </span>
    </span>
  );
}
