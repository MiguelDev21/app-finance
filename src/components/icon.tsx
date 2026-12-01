import {
  Briefcase,
  Bus,
  Circle,
  GraduationCap,
  HeartPulse,
  Home,
  PlusCircle,
  Popcorn,
  Repeat,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Utensils,
  Zap,
  type LucideIcon,
} from "lucide-react";

// Íconos disponibles para categorías (nombre guardado en BD → componente).
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "shopping-cart": ShoppingCart,
  utensils: Utensils,
  bus: Bus,
  home: Home,
  zap: Zap,
  repeat: Repeat,
  "heart-pulse": HeartPulse,
  "shopping-bag": ShoppingBag,
  popcorn: Popcorn,
  "graduation-cap": GraduationCap,
  sparkles: Sparkles,
  circle: Circle,
  briefcase: Briefcase,
  "plus-circle": PlusCircle,
  "rotate-ccw": RotateCcw,
};

export function CategoryIcon({ name, color, size = "md" }: { name?: string | null; color?: string | null; size?: "sm" | "md" }) {
  const Icon = CATEGORY_ICONS[name ?? "circle"] ?? Circle;
  const box = size === "sm" ? "size-8 rounded-xl" : "size-11 rounded-2xl";
  return (
    <span
      className={`${box} inline-flex shrink-0 items-center justify-center`}
      style={{ background: `${color ?? "#9AA59F"}22`, color: color ?? "#9AA59F" }}
    >
      <Icon className={size === "sm" ? "size-4" : "size-5"} />
    </span>
  );
}

/** Ficha circular con la inicial y color de la entidad (Nequi, Nu, Bancolombia…). */
export function InstitutionBadge({ name, color, size = "md" }: { name: string; color?: string | null; size?: "sm" | "md" }) {
  const box = size === "sm" ? "size-8 text-xs" : "size-11 text-sm";
  const bg = color ?? "#5B665F";
  return (
    <span
      className={`${box} inline-flex shrink-0 items-center justify-center rounded-full font-extrabold`}
      style={{ background: bg, color: readableOn(bg) }}
      aria-hidden
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

function readableOn(hex: string) {
  const h = hex.replace("#", "");
  if (h.length !== 6) return "#fff";
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#0F1A14" : "#FFFFFF";
}
