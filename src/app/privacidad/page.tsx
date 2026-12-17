import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Política de privacidad y tratamiento de datos" };
export const dynamic = "force-static";

export default function Privacidad() {
  const L = LEGAL;
  return (
    <LegalPage title="Política de privacidad y tratamiento de datos personales" updated={L.vigenteDesde}>
      <p>
        Esta política explica qué datos recoge <strong>Pila</strong> ({L.sitio}), para qué los usa, cómo los protege y cómo puedes
        ejercer tus derechos. Se expide en cumplimiento de la <strong>Ley 1581 de 2012</strong>, el <strong>Decreto 1377 de 2013</strong>{" "}
        (compilado en el Decreto 1074 de 2015) y demás normas colombianas sobre protección de datos personales.
      </p>

      <h2>1. Responsable del tratamiento</h2>
      <ul>
        <li>
          <strong>Responsable:</strong> {L.responsable}, persona natural, quien desarrolla y opera Pila.
        </li>
        <li>
          <strong>Domicilio:</strong> {L.ciudad}.
        </li>
        <li>
          <strong>Correo para peticiones, consultas y reclamos:</strong> <a href={`mailto:${L.correo}`}>{L.correo}</a>
        </li>
        {L.telefono && (
          <li>
            <strong>Teléfono:</strong> {L.telefono}
          </li>
        )}
      </ul>
      <p>El mismo responsable atiende las peticiones, consultas y reclamos sobre tus datos.</p>

      <h2>2. Qué datos recogemos</h2>
      <h3>Datos de tu cuenta</h3>
      <ul>
        <li>Nombre, correo electrónico y foto de perfil que entrega Google (o tu correo si entras con enlace).</li>
        <li>Idioma y preferencias de la app.</li>
      </ul>
      <h3>Datos que tú registras o envías</h3>
      <ul>
        <li>Tu salario o ingresos, días de pago y metas.</li>
        <li>
          Tus cuentas, tarjetas, deudas, inversiones y pagos fijos: nombre de la entidad, tipo, saldos, cupos, tasas, fechas y, si lo
          decides, los <strong>últimos 4 dígitos</strong> de una cuenta o tarjeta para reconocerla.
        </li>
        <li>Tus movimientos: monto, fecha, comercio o destinatario, categoría, notas y cuenta.</li>
        <li>
          El <strong>texto</strong> de los avisos, mensajes SMS y comprobantes que tus atajos del iPhone envían a Pila (por ejemplo,
          “Compraste $32.900 en Rappi”). Estos textos pueden incluir el nombre de la persona a quien le enviaste o de quien recibiste
          plata, tal como lo escribe tu banco.
        </li>
        <li>Las categorías, palabras clave y reglas de lectura que crees.</li>
      </ul>
      <h3>Datos técnicos</h3>
      <ul>
        <li>
          La suscripción de notificaciones de tu navegador (necesaria para enviarte avisos), la fecha de último uso de tu código de
          conexión y las cookies de sesión.
        </li>
      </ul>
      <h3>Lo que Pila NO recoge</h3>
      <ul>
        <li>
          <strong>No pide ni guarda claves, usuarios ni contraseñas de tus bancos</strong>, ni se conecta a tus cuentas bancarias.
        </li>
        <li>
          <strong>No pide ni guarda números completos de tarjetas, códigos de seguridad (CVV) ni claves dinámicas.</strong>
        </li>
        <li>No guarda tu contraseña de Google: el inicio de sesión lo hace Google.</li>
        <li>
          No recibe tus pantallazos: el atajo de comprobantes lee el texto dentro de tu iPhone y solo envía ese texto. La imagen no se
          guarda.
        </li>
        <li>No usa tu ubicación, tus contactos ni tu micrófono. El dictado a Siri lo procesa tu iPhone y solo llega el texto.</li>
      </ul>
      <p>
        Pila no recoge datos sensibles (salud, origen, creencias, orientación, datos biométricos, etc.). Te pedimos no escribirlos en
        notas o descripciones.
      </p>

      <h2>3. Para qué usamos tus datos (finalidades)</h2>
      <ol>
        <li>Crear y administrar tu cuenta e identificarte cuando entras.</li>
        <li>
          Registrar, clasificar y mostrarte tus ingresos, gastos, deudas, pagos fijos, presupuestos e inversiones, y calcular saldos y
          cuánto te queda para gastar.
        </li>
        <li>Leer el texto de los avisos que tú envías para convertirlo en movimientos.</li>
        <li>
          Si tienes activado el <strong>Asistente con IA</strong>, interpretar esos avisos con un modelo de inteligencia artificial para
          decidir si son un gasto, un ingreso, un movimiento entre tus cuentas, el pago de una deuda o de un pago fijo, y evitar
          duplicados. Puedes apagarlo cuando quieras en <em>Ajustes</em>; en ese caso Pila usa solo reglas automáticas.
        </li>
        <li>
          Con el mismo Asistente activado, que tu <strong>agente de Pila</strong> te dé un consejo diario y responda las preguntas que le
          hagas en el chat, usando un resumen de tus finanzas en la app. La conversación se guarda en tu cuenta para que el agente
          tenga contexto; puedes borrarla desde el chat y apagar el consejo diario en <em>Ajustes</em>.
        </li>
        <li>Enviarte notificaciones que tú activas (registro de un movimiento, recordatorios de pagos, alertas de presupuesto).</li>
        <li>Darte soporte, atender tus peticiones y mejorar el funcionamiento de la app (corrección de errores).</li>
        <li>Cumplir obligaciones legales y atender requerimientos de autoridades competentes.</li>
      </ol>
      <p>
        <strong>No vendemos, alquilamos ni compartimos tus datos con terceros para publicidad.</strong> Pila no muestra anuncios ni
        crea perfiles para venderlos. Los datos solo se usan para las finalidades descritas aquí.
      </p>

      <h2>4. Autorización</h2>
      <p>
        Antes de usar Pila te pedimos tu autorización previa, expresa e informada para tratar tus datos según esta política. La
        aceptación queda registrada con la fecha y la versión de la política. Puedes revocarla en cualquier momento eliminando tu cuenta
        o escribiendo al correo indicado, salvo que exista un deber legal de conservar algún dato.
      </p>
      <p>Pila no está dirigida a menores de 18 años. Si eres menor de edad, no la uses sin la autorización de tu representante legal.</p>

      <h2>5. Con quién se comparten (encargados) y transferencia internacional</h2>
      <p>Para funcionar, Pila usa proveedores tecnológicos que tratan los datos por cuenta del responsable y bajo sus instrucciones:</p>
      <ul>
        <li>
          <strong>Supabase</strong>: base de datos e inicio de sesión.
        </li>
        <li>
          <strong>Vercel</strong>: alojamiento de la aplicación.
        </li>
        <li>
          <strong>Google</strong>: inicio de sesión con tu cuenta de Google.
        </li>
        <li>
          <strong>Proveedor de inteligencia artificial</strong>, solo si el Asistente con IA está activado. Actualmente es{" "}
          <strong>Groq</strong> (con modelos abiertos como gpt-oss) y, solo cuando su cupo gratis se agota, uno de estos respaldos:
          GitHub Models (Microsoft), Cerebras, Mistral u OpenRouter. Recibe el texto del aviso y un resumen de tu cuenta en Pila (nombres
          y tipos de tus cuentas, últimos 4 dígitos si los registraste, categorías, pagos fijos y cuotas pendientes y movimientos de
          las últimas horas) para devolver una decisión. Para el consejo diario y el chat con tu agente recibe además un resumen de tus
          finanzas: saldos de tus cuentas y deudas, ingreso mensual que registraste, gastos del mes por categoría y comercio,
          presupuestos, próximos pagos, últimos movimientos, tu primer nombre y lo que escribas en el chat. Nunca recibe tu correo,
          tus contraseñas ni números completos de tarjetas o cuentas. Se usan configurados para que no entrenen modelos con estos datos.
        </li>
        <li>
          <strong>Apple, Google y Mozilla</strong>: servicios de notificaciones push de tu dispositivo o navegador, que solo reciben el
          texto del aviso.
        </li>
      </ul>
      <p>
        Estos proveedores pueden almacenar o procesar datos en servidores ubicados fuera de Colombia (por ejemplo, en Estados Unidos).
        Al aceptar esta política autorizas esa transmisión internacional, que se hace con proveedores que ofrecen medidas de seguridad
        adecuadas. Tus datos también podrán entregarse a una autoridad cuando una norma o una orden judicial lo exija.
      </p>

      <h2>6. Cómo protegemos tus datos</h2>
      <ul>
        <li>Conexión cifrada (HTTPS) en todo momento.</li>
        <li>Seguridad a nivel de fila en la base de datos: cada usuario solo puede ver y modificar sus propios datos.</li>
        <li>
          Tu código de conexión para los atajos se guarda cifrado y se valida por su huella (hash). Puedes cambiarlo cuando quieras.
        </li>
        <li>Las llaves de administración del sistema solo existen en el servidor.</li>
      </ul>
      <p>
        Ningún sistema es 100 % infalible. Si ocurriera un incidente que afecte tus datos, te informaremos y lo reportaremos a la
        Superintendencia de Industria y Comercio cuando corresponda.
      </p>

      <h2>7. Tus derechos como titular</h2>
      <p>De acuerdo con el artículo 8 de la Ley 1581 de 2012, tienes derecho a:</p>
      <ol>
        <li>Conocer, actualizar y rectificar tus datos personales.</li>
        <li>Solicitar prueba de la autorización que diste.</li>
        <li>Ser informado, previa solicitud, del uso que se le ha dado a tus datos.</li>
        <li>
          Presentar quejas ante la <strong>Superintendencia de Industria y Comercio (SIC)</strong> por infracciones a la ley, una vez
          agotado el trámite de consulta o reclamo ante el responsable.
        </li>
        <li>Revocar la autorización y/o solicitar la supresión de tus datos.</li>
        <li>Acceder en forma gratuita a tus datos personales.</li>
      </ol>
      <p>
        Dentro de la app puedes ejercer varios de estos derechos tú mismo: ver y editar tus datos, <strong>descargar una copia de todos
        tus datos</strong> y <strong>eliminar tu cuenta</strong> desde <em>Ajustes → Tus datos</em>.
      </p>

      <h2>8. Cómo presentar consultas y reclamos</h2>
      <p>
        Escribe a <a href={`mailto:${L.correo}`}>{L.correo}</a> desde el correo con el que usas Pila (o acreditando tu identidad), con tu
        nombre, la descripción de lo que pides y, si es un reclamo, los hechos y documentos que lo soporten.
      </p>
      <ul>
        <li>
          <strong>Consultas</strong> (conocer qué datos tenemos y su uso): se responden en máximo <strong>10 días hábiles</strong> desde
          su recibo. Si no es posible, te informaremos el motivo y la nueva fecha, que no superará 5 días hábiles adicionales.
        </li>
        <li>
          <strong>Reclamos</strong> (corrección, actualización, supresión o incumplimiento): se responden en máximo{" "}
          <strong>15 días hábiles</strong> desde el día siguiente a su recibo, prorrogables hasta 8 días hábiles más informándote el
          motivo. Si el reclamo está incompleto, te pediremos completarlo dentro de los 5 días siguientes; si pasan 2 meses sin
          respuesta, se entenderá que desististe.
        </li>
      </ul>

      <h2>9. Cuánto tiempo guardamos tus datos</h2>
      <p>
        Mientras tengas tu cuenta activa. Cuando eliminas tu cuenta se borran tus datos de forma inmediata y permanente de la base de
        datos de Pila. Copias técnicas de seguridad de los proveedores pueden conservarlos por un tiempo limitado hasta que se
        sobrescriban, sin que se usen para ninguna finalidad.
      </p>

      <h2>10. Cookies y almacenamiento local</h2>
      <p>
        Pila usa cookies estrictamente necesarias para mantener tu sesión iniciada, y el almacenamiento local de tu navegador para
        preferencias como el tema claro u oscuro. No usa cookies de publicidad ni de rastreo de terceros.
      </p>

      <h2>11. Cambios a esta política y vigencia</h2>
      <p>
        Esta política rige desde el {L.vigenteDesde}. Si cambia de forma sustancial (por ejemplo, en las finalidades o en el
        responsable), te lo avisaremos en la app y te pediremos aceptarla de nuevo antes de seguir usándola. La base de datos estará
        vigente mientras Pila preste el servicio.
      </p>
      <p>
        Consulta también los <Link href="/terminos">Términos y condiciones</Link>.
      </p>
    </LegalPage>
  );
}
