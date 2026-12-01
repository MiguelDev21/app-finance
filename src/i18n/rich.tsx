import { Fragment } from "react";

/**
 * Texto con formato simple desde los diccionarios:
 *   **negrita**   [[Botón del iPhone]]   _cursiva_
 */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[\[[^\]]+\]\]|_[^_]+_)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("**") && p.endsWith("**")) return <b key={i}>{p.slice(2, -2)}</b>;
        if (p.startsWith("[[") && p.endsWith("]]"))
          return (
            <span
              key={i}
              className="mx-0.5 inline-block rounded-lg border border-border bg-surface-2 px-1.5 py-0.5 text-[13px] font-semibold"
            >
              {p.slice(2, -2)}
            </span>
          );
        if (p.length > 2 && p.startsWith("_") && p.endsWith("_")) return <i key={i}>{p.slice(1, -1)}</i>;
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}
