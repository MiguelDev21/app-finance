import { Fragment } from "react";
import { ChevronRight } from "lucide-react";
import { SectionLink } from "@/components/shell/nav-stack";

// Rutas de la app a las que el agente puede enlazar (lo demás se muestra como texto).
const SAFE = /^\/(inicio|movimientos(\/nuevo)?|presupuestos|deudas(#fijos)?|cuentas|pendientes|inversiones|ajustes|agente)$/;

/** Pinta lo que escribe el agente: **negrita**, listas con "-", y [enlaces](/ruta) como botones de acción. */
export function AgentText({ text, className }: { text: string; className?: string }) {
  const links: { label: string; href: string }[] = [];
  const inline = (line: string, key: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
    return parts.map((p, i) => {
      const bold = p.match(/^\*\*([^*]+)\*\*$/);
      if (bold) return <strong key={`${key}-${i}`}>{bold[1]}</strong>;
      const link = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (link) {
        if (SAFE.test(link[2]) && !links.some((l) => l.href === link[2])) links.push({ label: link[1], href: link[2] });
        return <Fragment key={`${key}-${i}`}>{SAFE.test(link[2]) ? <strong>{link[1]}</strong> : link[1]}</Fragment>;
      }
      return <Fragment key={`${key}-${i}`}>{p}</Fragment>;
    });
  };

  const blocks: React.ReactNode[] = [];
  let list: React.ReactNode[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={`ul${blocks.length}`} className="ml-4 list-disc space-y-0.5">{list}</ul>);
    list = [];
  };
  text
    .replace(/\r/g, "")
    .split("\n")
    .forEach((raw, i) => {
      const line = raw.trim();
      const item = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
      if (item) return list.push(<li key={i}>{inline(item[1], `l${i}`)}</li>);
      flush();
      if (!line) return;
      const h = line.match(/^#{1,4}\s+(.*)$/);
      blocks.push(
        <p key={i} className={h ? "font-bold" : undefined}>
          {inline(h ? h[1] : line, `p${i}`)}
        </p>,
      );
    });
  flush();

  return (
    <div className={className}>
      <div className="space-y-2 leading-relaxed">{blocks}</div>
      {links.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {links.map((l) => (
            <SectionLink
              key={l.href}
              href={l.href}
              className="inline-flex items-center gap-1 rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-brand-ink active:scale-95"
            >
              {l.label} <ChevronRight className="size-3.5" />
            </SectionLink>
          ))}
        </div>
      )}
    </div>
  );
}
