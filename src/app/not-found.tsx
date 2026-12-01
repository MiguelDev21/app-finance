import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <LogoMark className="size-14" />
      <h1 className="mt-6 text-2xl font-extrabold">No encontramos esa página</h1>
      <p className="mt-2 text-muted">Puede que la hayas borrado o que el enlace esté mal.</p>
      <Link href="/inicio" className={buttonClass("brand", "md", "mt-6")}>
        Volver al inicio
      </Link>
    </main>
  );
}
