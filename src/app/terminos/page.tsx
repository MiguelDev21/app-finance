import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Términos y condiciones" };
export const dynamic = "force-static";

export default function Terminos() {
  const L = LEGAL;
  return (
    <LegalPage title="Términos y condiciones de uso" updated={L.vigenteDesde}>
      <p>
        Estos términos regulan el uso de <strong>Pila</strong> ({L.sitio}), una aplicación web para organizar tus finanzas personales,
        desarrollada y operada por {L.responsable} (“el responsable”). Al crear una cuenta o usar Pila aceptas estos términos y la{" "}
        <Link href="/privacidad">Política de privacidad</Link>. Si no estás de acuerdo, no uses la app.
      </p>

      <h2>1. Qué es Pila</h2>
      <p>
        Pila te ayuda a registrar y visualizar tus ingresos, gastos, cuentas, deudas, pagos fijos, presupuestos e inversiones. Los
        movimientos se registran a mano o a partir del <strong>texto</strong> de los avisos que tu banco ya te envía, mediante atajos
        que tú configuras en tu propio iPhone.
      </p>
      <ul>
        <li>
          <strong>Pila no es un banco ni una entidad financiera</strong>, no está vigilada por la Superintendencia Financiera, no
          guarda ni mueve dinero y no se conecta a tus cuentas bancarias.
        </li>
        <li>
          <strong>Pila no da asesoría financiera, tributaria ni legal.</strong> Los cálculos (cuánto te queda, intereses, cuotas de
          manejo, presupuestos) son estimaciones a partir de los datos que tú registras y pueden no coincidir con los de tu entidad.
          Para cualquier decisión, verifica siempre con tu banco o un profesional.
        </li>
      </ul>

      <h3>Asistente con inteligencia artificial</h3>
      <p>
        Si lo activas, un modelo de IA ayuda a clasificar los avisos de tus bancos y tu agente de Pila te da consejos y responde tus
        preguntas con base en tus datos. Puede equivocarse: revisa tus movimientos y corrígelos cuando haga falta. Sus consejos son
        orientativos y educativos, no son asesoría financiera, tributaria ni de inversión profesional; las decisiones sobre tu plata
        son tuyas. Puedes apagarlo en cualquier momento desde <em>Ajustes</em>.
      </p>

      <h2>2. Proyecto en desarrollo y gratuito</h2>
      <p>
        Pila es un proyecto personal, nuevo y en constante mejora. Se ofrece <strong>gratis</strong> y “tal como está”: puede tener
        errores, interrupciones o cambios en sus funciones. El responsable puede modificar, suspender o terminar el servicio en
        cualquier momento, procurando avisar con anticipación razonable para que puedas descargar tus datos.
      </p>

      <h2>3. Tu cuenta</h2>
      <ul>
        <li>Debes ser mayor de 18 años o contar con autorización de tu representante legal.</li>
        <li>Tu cuenta es personal. Eres responsable de lo que se haga con ella y con tu código de conexión de los atajos.</li>
        <li>
          Si crees que alguien conoce tu código de conexión, cámbialo en <em>Ajustes → Atajos del iPhone</em>.
        </li>
        <li>Puedes eliminar tu cuenta y todos tus datos cuando quieras desde <em>Ajustes → Tus datos</em>.</li>
      </ul>

      <h2>4. Tus datos y tu información</h2>
      <p>
        Los datos que registras son tuyos. Tú decides qué registras y eres responsable de que sea correcto. El tratamiento de tus datos
        personales se rige por la <Link href="/privacidad">Política de privacidad y tratamiento de datos</Link>.
      </p>
      <p>
        No ingreses en Pila claves, contraseñas, números completos de tarjeta ni códigos de seguridad. La app no los necesita y nunca te
        los pedirá.
      </p>

      <h2>5. Uso permitido</h2>
      <p>Te comprometes a no:</p>
      <ul>
        <li>Usar Pila para actividades ilegales o para registrar información de terceros sin su autorización.</li>
        <li>Intentar acceder a cuentas o datos de otras personas, ni vulnerar la seguridad de la app.</li>
        <li>Enviar cantidades abusivas de solicitudes a la app o a sus servicios (por ejemplo, de forma automatizada).</li>
        <li>Copiar, revender o explotar comercialmente el servicio sin autorización.</li>
      </ul>
      <p>El responsable puede suspender cuentas que incumplan estos términos.</p>

      <h2>6. Servicios de terceros</h2>
      <p>
        Pila funciona con servicios de terceros como Google (inicio de sesión), Apple (Atajos, Siri, Apple Pay, notificaciones),
        Supabase y Vercel. Su uso está sujeto a los términos de cada uno. Pila no es responsable por fallas, cambios o interrupciones
        de esos servicios, ni por los mensajes que envíen los bancos.
      </p>

      <h2>7. Limitación de responsabilidad</h2>
      <p>
        En la medida permitida por la ley, el responsable no será responsable por pérdidas económicas, decisiones financieras, cobros,
        intereses o perjuicios derivados del uso o de la imposibilidad de usar Pila, ni de errores en la lectura de avisos o en los
        cálculos. Nada de lo anterior limita los derechos que la ley colombiana te reconoce y que no pueden renunciarse.
      </p>

      <h2>8. Propiedad intelectual</h2>
      <p>
        La marca Pila, su diseño, logotipo y código son del responsable. El uso de la app no te concede derechos sobre ellos, salvo el
        de usarla según estos términos.
      </p>

      <h2>9. Cambios a estos términos</h2>
      <p>
        Si estos términos cambian de forma importante, te avisaremos en la app y te pediremos aceptarlos de nuevo. Si no estás de
        acuerdo, puedes dejar de usar Pila y eliminar tu cuenta.
      </p>

      <h2>10. Ley aplicable y contacto</h2>
      <p>
        Estos términos se rigen por las leyes de la República de Colombia. Para cualquier pregunta, sugerencia o reclamo escribe a{" "}
        <a href={`mailto:${L.correo}`}>{L.correo}</a>.
      </p>
    </LegalPage>
  );
}
