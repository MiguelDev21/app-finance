import {
  Baby,
  Send,
  Beer,
  BookOpen,
  Coffee,
  Gamepad2,
  Gift,
  Heart,
  Landmark,
  PawPrint,
  PiggyBank,
  Plane,
  Shirt,
  Tag,
  TrendingUp,
  Wrench,
  Car,
  Droplets,
  Dumbbell,
  Flame,
  Music,
  Receipt,
  Shield,
  Smartphone,
  Tv,
  Wifi,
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
  tag: Tag,
  send: Send,
  gift: Gift,
  "paw-print": PawPrint,
  plane: Plane,
  shirt: Shirt,
  baby: Baby,
  dumbbell: Dumbbell,
  gamepad: Gamepad2,
  wrench: Wrench,
  car: Car,
  smartphone: Smartphone,
  coffee: Coffee,
  beer: Beer,
  "book-open": BookOpen,
  "piggy-bank": PiggyBank,
  "trending-up": TrendingUp,
  landmark: Landmark,
  music: Music,
  tv: Tv,
  heart: Heart,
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

// Íconos para pagos fijos
export const BILL_ICONS: Record<string, LucideIcon> = {
  receipt: Receipt,
  home: Home,
  wifi: Wifi,
  smartphone: Smartphone,
  zap: Zap,
  droplets: Droplets,
  flame: Flame,
  tv: Tv,
  music: Music,
  car: Car,
  shield: Shield,
  dumbbell: Dumbbell,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
};

export function BillIcon({ name, tone = "brand" }: { name?: string | null; tone?: "brand" | "done" | "late" }) {
  const Icon = BILL_ICONS[name ?? "receipt"] ?? Receipt;
  const tones = {
    brand: "bg-brand/30 text-brand-ink dark:bg-brand/15 dark:text-brand",
    done: "bg-income/15 text-income",
    late: "bg-expense/15 text-expense",
  };
  return (
    <span className={`inline-flex size-11 shrink-0 items-center justify-center rounded-2xl ${tones[tone]}`}>
      <Icon className="size-5" />
    </span>
  );
}
