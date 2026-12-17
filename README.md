<div align="center">

<img src="assets/readme/portada.jpg" alt="Pila: tu plata, tus tarjetas y tus deudas en un solo lugar" width="100%">

<br><br>

[![Next.js](https://img.shields.io/badge/Next.js-15-0F1A14?style=for-the-badge&logo=nextdotjs&logoColor=C6F24E)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-0F1A14?style=for-the-badge&logo=supabase&logoColor=3ECF8E)](https://supabase.com)
[![Tailwind](https://img.shields.io/badge/Tailwind-v4-0F1A14?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-0F1A14?style=for-the-badge&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-0F1A14?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com)
[![Claude](https://img.shields.io/badge/Hecho%20con-Claude-0F1A14?style=for-the-badge&logo=anthropic&logoColor=D97757)](https://claude.ai)

**Tu salario, tus tarjetas y tus deudas en un solo lugar.**<br>
Una web app que se instala en el iPhone y anota sola lo que pagas y lo que te llega, leyendo los avisos que tu banco ya te manda.

**[Probar Pila](https://app-finance-seven-sooty.vercel.app)** · [Cómo funciona](#-cómo-funciona) · [Atajos del iPhone](#-atajos-del-iphone) · [Seguridad](#%EF%B8%8F-seguridad-y-privacidad) · [Empezar](#-empezar-en-5-minutos)

</div>

---

## 📱 Así se ve

<div align="center">

| Inicio | En qué se va | Movimientos | Presupuestos |
|:---:|:---:|:---:|:---:|
| <img src="assets/readme/inicio.png" width="200" alt="Inicio: libre para gastar"> | <img src="assets/readme/inicio-gastos.png" width="200" alt="Gasto por categoría y próximos pagos"> | <img src="assets/readme/movimientos.png" width="200" alt="Movimientos"> | <img src="assets/readme/presupuestos.png" width="200" alt="Presupuestos con topes"> |
| **Pagos fijos** | **Cuentas** | **Registrar** | **Atajos del iPhone** |
| <img src="assets/readme/deudas-fijos.png" width="200" alt="Pagos fijos"> | <img src="assets/readme/cuentas.png" width="200" alt="Cuentas y efectivo"> | <img src="assets/readme/registrar.png" width="200" alt="Registrar movimiento"> | <img src="assets/readme/atajos.png" width="200" alt="Atajos del iPhone"> |

<img src="assets/readme/inicio-claro.png" width="200" alt="Modo claro"><br>
<sub>Capturas reales de la app con <b>datos de ejemplo</b>. También tiene modo claro. 🌗</sub>

</div>

---

## ✨ Qué hace

<table>
<tr>
<td width="50%" valign="top">

### 💸 Libre para gastar
Toma tu salario, le resta lo que ya salió y lo que vence este mes, y te dice **cuánto te queda de verdad**, también **por día**. Además ves cuánto **tienes**, cuánto **debes** y tu **patrimonio neto**.

</td>
<td width="50%" valign="top">

### 📲 Se registra solo
Con **Atajos del iPhone** llegan solos los pagos con **Apple Pay**, los **avisos de Nequi, Nu y Bancolombia**, los **SMS del banco** y lo que le dictes a **Siri** (“20 mil en almuerzo con Nequi”). Para lo que no avisa, como los envíos de Nequi, das **dos toques atrás del iPhone** sobre el comprobante.

</td>
</tr>
<tr>
<td valign="top">

### 🏷️ Categorías que se ponen solas
Cada categoría tiene **palabras clave** (almuerzo, Rappi, arriendo, droguería, fútbol…) y Pila categoriza cada movimiento por ellas. Creas categorías propias con su ícono y color, y les pones **topes mensuales** con alerta al 80 %.

</td>
<td valign="top">

### 💳 Deudas y pagos fijos
**Tarjetas de crédito**, **Addi**, **Sistecrédito** y **créditos**. Cada mes suma solo la **cuota de manejo** y los **intereses** de la tarjeta en su fecha de corte. Tus **pagos fijos** pueden ser mensuales, quincenales, bimestrales, trimestrales, semestrales o anuales, y con **monto variable**.

</td>
</tr>
<tr>
<td valign="top">

### 🏦 Cuentas, efectivo e inversiones
Tus bancos y billeteras (**Nequi, Nu, Bancolombia, Falabella…**), un **bolsillo de efectivo** (los retiros de cajero pasan ahí solos) e **inversiones**: CDT, cajitas y fondos, con lo que pusiste, lo que vale hoy y una **meta mensual**.

</td>
<td valign="top">

### 🔔 Te avisa al instante
**Notificaciones push** cada vez que se registra algo (“Gasto $ 32.900 · Rappi · Nu”), recordatorios de pagos y alertas de presupuesto. La app se **actualiza en tiempo real** y tienes un **widget** para la pantalla de inicio y la de bloqueo, con varios diseños.

</td>
</tr>
<tr>
<td valign="top">

### 🔁 Entiende tus movimientos
Si te mandas plata de **Nu a Nequi**, lo registra como **movimiento entre tus cuentas**, no como gasto. Un **retiro de cajero** pasa a efectivo. Los **duplicados** se descartan y la **publicidad** de los bancos se ignora.

</td>
<td valign="top">

### 👥 Cada quien lo suyo
Entras con **Google** o con un **enlace a tu correo**. Tus datos son **privados**: la base de datos los aísla por persona con seguridad a nivel de fila.

</td>
</tr>
</table>

<div align="center">

🌗 **Modo claro y oscuro** · 🌎 **Español / English** · 📐 **Responsive** · 📥 **Nada se pierde (Pendientes)** · 🇨🇴 **Pesos y hora de Colombia**

</div>

---

## 🧠 Cómo funciona

```mermaid
flowchart LR
    A["💳 Apple Pay"] -->|Automatización 'Wallet'| D
    N["🔔 Aviso de Nequi / Nu / Bancolombia"] -->|Automatización 'Notificación'| D
    B["✉️ SMS del banco"] -->|Automatización 'Mensaje'| D
    C["🗣️ Oye Siri, gasto en Pila"] -->|Atajo| D
    R["🧾 Comprobante en pantalla"] -->|Tocar atrás · texto leído en el iPhone| D
    D["🔐 API /api/v1/ingest<br/>código personal"] --> E["🧩 Monto, cuenta, categoría,<br/>duplicados y publicidad"]
    E --> F[("🐘 Supabase<br/>Postgres + RLS")]
    F -->|Tiempo real + push| G["📱 Pila en tu iPhone<br/>saldos, deudas y gráficas"]
```

Los atajos corren **en tu iPhone**. A Pila solo llega el **texto** del aviso o del comprobante, nunca claves ni datos de tarjetas.

### Las reglas que evitan errores

| | Regla | Por qué |
|---|---|---|
| 🧾 | **Pagar la tarjeta no es un gasto** | El gasto se cuenta al comprar. El pago solo baja la deuda, así nada se cuenta dos veces. |
| 🔁 | **Mover plata entre tus cuentas no es gasto** | Pasar de Nu a Nequi no cambia tu patrimonio. Pila reconoce tu nombre (aunque venga con `***`) y los últimos dígitos de tus cuentas. |
| 🏧 | **Un retiro pasa a efectivo** | Retirar en un cajero mueve la plata de tu cuenta a tu bolsillo de efectivo. |
| 🧮 | **Los saldos los calcula la base de datos** | Un trigger aplica, revierte y reaplica cada movimiento. |
| 👯 | **Sin duplicados** | Si el mismo pago llega dos veces (Apple Pay y SMS, o los dos avisos de un envío entre tus cuentas), se guarda una sola vez. |
| 📣 | **La publicidad no cuenta** | “¡Tienes un crédito preaprobado!” no es un movimiento: Pila lo ignora y no te notifica nada. |
| 📥 | **Nada se pierde** | Lo que no se entiende queda en **Pendientes** para completarlo con un toque. |

---

## 📲 Atajos del iPhone

| Atajo | Cómo se dispara | Qué envía |
|---|---|---|
| **Apple Pay** | Automatización → *Wallet* | `amount`, `merchant`, `card` |
| **Avisos de apps** | Automatización → *Notificación* (Nequi, Nu, Bancolombia…) | `title`, `text`, `sender` |
| **SMS del banco** | Automatización → *Mensaje* | `text`, `sender` |
| **Siri** | “Oye Siri, gasto en Pila” | `text` (“20 mil en almuerzo con Nequi”) |
| **Comprobantes** | Tocar atrás (dos toques) o botón de acción | `text` leído del pantallazo en el iPhone |
| **Sin conexión** | Guarda en un archivo y reenvía cuando vuelve el internet | lo mismo, con `date` |

```http
POST /api/v1/ingest
Authorization: Bearer pila_xxxxxxxx
Content-Type: application/json

{ "kind": "notification", "sender": "Nu", "text": "Enviaste $20.000 a Laura Gómez" }
```

```json
{ "ok": true, "message": "Gasto $ 20.000 · Laura Gómez · Nu" }
```

> La guía paso a paso está dentro de la app, en **Ajustes → Atajos del iPhone**. Ahí cada persona copia su código y, si configuras los enlaces de iCloud (`NEXT_PUBLIC_SHORTCUT_*_URL`), instala los atajos listos con un toque. La primera vez que corre cada atajo hay que tocar **Permitir siempre**. Más detalles en **[docs/ATAJOS.md](docs/ATAJOS.md)**.

### 🧩 Widget

En **Ajustes → Widget** está el script para **Scriptable**, con diseños (libre para gastar, pagos, gastos de la semana, cuentas, últimos movimientos…), tema claro u oscuro y versión para la pantalla de bloqueo. Funciona sin internet con la última información guardada.

---

## 🛡️ Seguridad y privacidad

- 🙅 **No pide claves de bancos ni datos de tarjetas.** Pila no se conecta a tus cuentas: lee los avisos que tu banco ya te envía.
- 📱 **Los atajos corren en tu iPhone.** Lo único que viaja es el texto del movimiento (“Compraste $ 32.900 en Rappi”). Los pantallazos de comprobantes se leen en el teléfono y no se guardan.
- 🔐 **Autenticación** con Supabase Auth (Google y enlace mágico). No se guardan contraseñas.
- 🧱 **RLS en todas las tablas**: cada persona solo ve y modifica sus propios datos. Un trigger impide usar cuentas o categorías ajenas.
- 🔑 El **código de conexión** de los atajos se valida por su **hash** (SHA-256) y se guarda **cifrado** (AES-256-GCM) para que solo su dueño pueda volver a verlo. Se puede cambiar cuando quieras.
- 🚫 La *secret key* solo vive en el servidor y nunca llega al navegador.
- ⚖️ [Política de privacidad](https://app-finance-seven-sooty.vercel.app/privacidad) y [Términos](https://app-finance-seven-sooty.vercel.app/terminos) según la Ley 1581 de 2012. Cada persona acepta antes de usar la app, puede **descargar sus datos** y **eliminar su cuenta** desde Ajustes.

---

## 🚀 Empezar en 5 minutos

```bash
git clone https://github.com/MiguelDev21/app-finance.git
cd app-finance
npm install
cp .env.example .env.local   # llénalo (tabla de abajo)
npm run dev                  # → http://localhost:3000
```

1. Crea un proyecto en **[Supabase](https://supabase.com)**.
2. En **SQL Editor** ejecuta, en orden, las migraciones de `supabase/migrations`, de `0001_init.sql` a `0014_agente_conversacion.sql` (incluye efectivo, inversiones y frecuencias, la categoría Transferencias, tiempo real, palabras clave, cargos de tarjeta y el registro de aceptación de la política de datos).
3. Activa **Google** en *Authentication → Providers* (opcional: el enlace por correo funciona sin configurar nada).
4. Despliega en **[Vercel](https://vercel.com)** con las mismas variables. Los recordatorios y los cargos de tarjeta corren con un cron diario (`vercel.json`).

📖 La guía completa está en **[docs/SETUP.md](docs/SETUP.md)**.

### 🔑 Variables de entorno

| Variable | Dónde la encuentras | ¿Pública? |
|---|---|:---:|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → **Connect** o *Project Settings → Data API* | ✅ |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | *Project Settings → API Keys* → **Publishable key** | ✅ |
| `SUPABASE_SERVICE_ROLE_KEY` | *Project Settings → API Keys* → **Secret key** | 🔒 **Nunca** |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` en local, la URL de Vercel en producción | ✅ |
| `NEXT_PUBLIC_ENABLE_APPLE` | `false` (Apple requiere Apple Developer Program) | ✅ |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Generada con el comando de [docs/SETUP.md](docs/SETUP.md) | ✅ |
| `VAPID_PRIVATE_KEY` | Generada con el mismo comando | 🔒 **Nunca** |
| `VAPID_SUBJECT` | `mailto:tu-correo@…` | ✅ |
| `CRON_SECRET` | Texto largo aleatorio (recordatorios y cargos de tarjeta) | 🔒 **Nunca** |
| `GROQ_API_KEY` | [console.groq.com/keys](https://console.groq.com/keys) (plan gratis). Activa el **Asistente con IA** que interpreta los avisos (opcional). Respaldos opcionales en cadena: `GITHUB_MODELS_TOKEN`, `CEREBRAS_API_KEY`, `MISTRAL_API_KEY`, `OPENROUTER_API_KEY` (ver `.env.example`) | 🔒 **Nunca** |
| `NEXT_PUBLIC_SHORTCUT_*_URL` | Enlaces de iCloud de los atajos listos: `WALLET`, `SIRI`, `SMS`, `NOTIF`, `RECEIPT`, `FLUSH` (opcionales) | ✅ |

### 📲 Instalar en el celular

- **iPhone:** abre la URL en **Safari** → **Compartir** → **Agregar a pantalla de inicio**. Se abre a pantalla completa, como una app. ✨
- **Android:** abre la URL en **Chrome** → menú **⋮** → **Instalar app** (o *Agregar a la pantalla principal*). Los avisos del banco se pueden reenviar con apps de automatización como MacroDroid al mismo endpoint.

---

## 🎬 Video

En [`video/`](video) está el video promocional hecho con **[Remotion](https://www.remotion.dev)** (vertical, para reels), con capturas reales y datos de ejemplo. `npm run video` genera la voz y lo renderiza. Ver [video/README.md](video/README.md).

---

## 🗂️ Estructura

```
app-finance/
├── src/
│   ├── app/
│   │   ├── (app)/            # inicio, movimientos, presupuestos, deudas, cuentas, inversiones, pendientes, ajustes
│   │   ├── actions/          # Server Actions (todas las escrituras, con RLS)
│   │   ├── api/v1/ingest/    # Endpoint para los atajos del iPhone
│   │   ├── api/cron/         # Recordatorios y cargos de tarjeta
│   │   ├── bienvenida/       # Configuración inicial
│   │   └── login/            # Google · correo · (Apple)
│   ├── components/           # UI, gráficas, formularios, navegación, marca
│   └── lib/                  # finance · parsers · receipt · categorize · ingest · card-charges · dates
├── supabase/migrations/      # Esquema, triggers de saldo y políticas RLS
├── video/                    # Video promocional (Remotion)
└── docs/                     # PLAN · SETUP · ATAJOS · MARCA
```

---

## 🎨 Marca

<table>
<tr>
<td><img src="src/app/icon.svg" width="72" alt="Sello de Pila"></td>
<td>
<b>Pila</b>, de <i>“ponte pila”</i>: estar atento.<br>
El sello son tres barras que suben, como la batería de tu plata en el mes.
</td>
</tr>
</table>

![Lima](https://img.shields.io/badge/%23C6F24E-Lima-C6F24E?style=flat-square)
![Tinta](https://img.shields.io/badge/%230F1A14-Tinta-0F1A14?style=flat-square)
![Ingreso](https://img.shields.io/badge/%2315803D-Ingreso-15803D?style=flat-square)
![Gasto](https://img.shields.io/badge/%23DC3C41-Gasto-DC3C41?style=flat-square)
![Deuda](https://img.shields.io/badge/%23FFB224-Deuda-FFB224?style=flat-square)

Tipografía **Plus Jakarta Sans**.

---

## 🗺️ Roadmap

- [x] **MVP**: marca, auth, onboarding, panel, deudas, presupuestos y API de atajos
- [x] **Puesta en marcha**: Supabase, Google OAuth, Vercel e instalación en el iPhone
- [x] **Bancos**: lectura de avisos y SMS de Nequi, Nu y Bancolombia, comprobantes y filtro de publicidad
- [x] **Más control**: push, tiempo real, widget, efectivo, inversiones, frecuencias de pagos fijos, cuota de manejo e intereses
- [ ] **Siguiente**: cuadrar saldo, guía para Android, exportar a Excel, simulador de deudas
- [ ] **Calidad**: pruebas, tipos generados y monitoreo

---

<div align="center">
<img src="src/app/icon.svg" width="40" alt=""><br>
<sub>Hecho en Colombia 🇨🇴 con Next.js, Supabase y Claude, para ponerle pila a la plata.</sub>
</div>
