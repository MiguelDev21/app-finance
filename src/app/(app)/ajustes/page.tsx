import Link from "next/link";
import { ChevronRight, LogOut, MessageSquareText, Smartphone } from "lucide-react";
import { setInstitutionPriority } from "@/app/actions/accounts";
import { InstitutionBadge } from "@/components/icon";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { loadCore } from "@/lib/data";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "Ajustes" };

export default async function Ajustes() {
  const { profile, user, institutions, myInstitutions } = await loadCore();
  const mine = new Map(myInstitutions.map((m) => [m.institution_id, m.priority]));

  return (
    <div className="space-y-5">
      <PageHeader title="Ajustes" subtitle={user.email ?? undefined} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Tu perfil y salario" />
          <ProfileForm profile={profile} />
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Apariencia" subtitle="Claro, oscuro o según tu iPhone" />
            <ThemeToggle />
          </Card>
          <Card className="p-2">
            <NavRow href="/ajustes/atajos" Icon={Smartphone} title="Atajos del iPhone" text="Apple Pay, SMS y Siri → Pila" />
            <NavRow href="/ajustes/reglas" Icon={MessageSquareText} title="Reglas de lectura" text="Cómo leer los mensajes de tus bancos" />
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader title="Tus bancos y billeteras" subtitle="Qué tan pendiente debe estar Pila de cada una" />
        <ul className="divide-y divide-border">
          {institutions.map((i) => {
            const prio = mine.get(i.id);
            return (
              <li key={i.id} className="flex items-center gap-3 py-3">
                <InstitutionBadge name={i.name} color={i.color} size="sm" />
                <span className="flex-1 font-semibold">{i.name}</span>
                <form action={setInstitutionPriority} className="flex items-center gap-2">
                  <input type="hidden" name="institution_id" value={i.id} />
                  <Select name="priority" defaultValue={prio ?? ""} className="h-10 w-36 text-sm">
                    <option value="">No la uso</option>
                    <option value="principal">Principal</option>
                    <option value="secundario">Secundaria</option>
                    <option value="poco_uso">Poco uso</option>
                  </Select>
                  <Button type="submit" size="sm" variant="outline">
                    OK
                  </Button>
                </form>
              </li>
            );
          })}
        </ul>
      </Card>

      <form action="/auth/signout" method="post">
        <Button type="submit" variant="ghost" className="w-full text-expense">
          <LogOut className="size-4" /> Cerrar sesión
        </Button>
      </form>
    </div>
  );
}

function NavRow({ href, Icon, title, text }: { href: string; Icon: typeof Smartphone; title: string; text: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-2xl p-3 hover:bg-surface-2">
      <span className="flex size-11 items-center justify-center rounded-2xl bg-brand text-brand-ink">
        <Icon className="size-5" />
      </span>
      <span className="flex-1">
        <span className="block font-bold">{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
      <ChevronRight className="size-5 text-muted" />
    </Link>
  );
}
