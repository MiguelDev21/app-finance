<div align="center">

<img src="docs/images/banner.svg" alt="Pila: ponte pila con tu plata" width="100%">

<br><br>

[![Next.js](https://img.shields.io/badge/Next.js-15-0F1A14?style=for-the-badge&logo=nextdotjs&logoColor=C6F24E)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-0F1A14?style=for-the-badge&logo=supabase&logoColor=3ECF8E)](https://supabase.com)
[![Tailwind](https://img.shields.io/badge/Tailwind-v4-0F1A14?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-0F1A14?style=for-the-badge&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-0F1A14?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com)

**Tu salario, tus tarjetas y tus deudas en un solo lugar.**<br>
Una web app que se instala en el iPhone y anota sola tus pagos con Apple Pay.

[Empezar](#-empezar-en-5-minutos) · [Cómo funciona](#-cómo-funciona) · [Atajos del iPhone](#-atajos-del-iphone) · [Plan](docs/PLAN.md)

</div>

---

## 📱 Así se ve

<div align="center">
<img src="docs/images/pantallas.svg" alt="Pantallas de Pila: inicio, deudas en modo oscuro y registro con atajos" width="100%">
<br>
<sub>Maquetas del diseño. Se reemplazan por capturas reales después del primer despliegue.</sub>
</div>

---

## ✨ Qué hace

<table>
<tr>
<td width="50%" valign="top">

### 💸 Libre para gastar
Toma tu salario, le resta lo que ya salió y las cuotas que vencen este mes, y te dice **cuánto te queda de verdad**, también **por día**, para que no te quedes corto.

</td>
<td width="50%" valign="top">

### 📲 Se registra solo
Con **Atajos del iPhone**, cada pago con **Apple Pay** llega a Pila con el monto, el comercio y la tarjeta. También puede leer los **SMS del banco** y recibir gastos por **Siri**.

</td>
</tr>
<tr>
<td valign="top">

### 💳 Todas tus deudas y pagos fijos
**Tarjetas de crédito**, **Addi**, **Sistecrédito** y **créditos**, más tus **pagos fijos** (arriendo, internet, celular) con los días que faltan y un toque para marcarlos pagados. Se reinician cada mes.

</td>
<td valign="top">

### 🏦 Tus bancos, a tu manera
Elige los bancos que usas (**Nequi, Nu, Bancolombia, Falabella…**) y marca cuáles son principales. Pila **aprende el nombre de tus tarjetas de Apple Wallet** con cada pago y las vinculas con un toque.

</td>
</tr>
<tr>
<td valign="top">

### 🔔 Te avisa a tiempo
**Notificaciones push** cuando se registra un pago, recordatorios de pagos fijos, tarjetas y cuotas, y alerta cuando un presupuesto llega al 80 %. Además, **widget** en la pantalla de inicio.

</td>
<td valign="top">

### 👥 Para ti y los tuyos
Cada persona entra con **Google** o con su **correo**, y sus datos son **privados**: la base de datos los aísla con políticas de seguridad por fila.

</td>
</tr>
</table>

<div align="center">

🌗 **Modo claro y oscuro** · 🌎 **Español / English** · 📐 **100 % responsive** · 🔒 **Sin contraseñas propias** · 🇨🇴 **Pesos y hora de Colombia**

</div>

---

## 🧠 Cómo funciona

```mermaid
flowchart LR
    A["💳 Pagas con Apple Pay"] -->|Atajo 'Transacción'| D
    B["✉️ SMS del banco"] -->|Atajo 'Mensaje'| D
    C["🗣️ Oye Siri, gasto en Pila"] -->|Atajo manual| D
    D["🔐 API /api/v1/ingest<br/>token personal"] --> E["🧩 Detecta cuenta,<br/>categoría y duplicados"]
    E --> F[("🐘 Supabase<br/>Postgres + RLS")]
    F --> G["📱 Pila en tu iPhone<br/>saldos, deudas y gráficas"]
```

### Las reglas que evitan errores

| | Regla | Por qué |
|---|---|---|
| 🧾 | **Pagar la tarjeta no es un gasto** | El gasto se cuenta al comprar; el pago solo baja la deuda. Nada se cuenta dos veces. |
| 🔁 | **Transferir entre tus cuentas no es gasto** | Pasar de Nu a Nequi no cambia tu patrimonio. |
| 🧮 | **Los saldos los calcula la base de datos** | Un trigger aplica, revierte y reaplica cada movimiento. |
| 👯 | **Sin duplicados** | Si el mismo pago llega por Apple Pay y por SMS, se guarda una sola vez. |
| 🟠 | **Lo dudoso queda “por revisar”** | Si no se reconoce la cuenta o la categoría, Pila te avisa. |
| 📥 | **Nada se pierde** | Lo que no se puede registrar (Siri, mensajes raros, sin internet) queda en **Pendientes** para completarlo después. |

---

## 📲 Atajos del iPhone

| Atajo | Disparador | Qué envía |
|---|---|---|
| **Apple Pay** | Automatización → *Transacción* (en iOS 26 aparece como *Wallet*) | `amount`, `merchant`, `card` |
| **SMS del banco** | Automatización → *Mensaje* | `text`, `sender` |
| **Notificaciones** | Automatización → *Notificación* (si tu iOS la tiene) | `title`, `text` |
| **Siri** | Atajo “Gasto en Pila” | `text` (“20 mil en almuerzo con Nequi”) |

```http
POST /api/v1/ingest
Authorization: Bearer pila_xxxxxxxx
Content-Type: application/json

{ "kind": "wallet", "amount": "$23.900", "merchant": "Rappi", "card": "Nu" }
```

```json
{ "ok": true, "message": "Gasto $23.900 · Rappi · Nu" }
```

> La guía paso a paso está dentro de la app, en **Ajustes → Atajos del iPhone**, donde cada persona crea su token. Para armarlos y compartirlos con enlaces de iCloud, ver **[docs/ATAJOS.md](docs/ATAJOS.md)**.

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
2. Ve a **SQL Editor** y ejecuta, en orden, [`0001_init.sql`](supabase/migrations/0001_init.sql), [`0002_grants.sql`](supabase/migrations/0002_grants.sql) , [`0003_idioma_y_wallet.sql`](supabase/migrations/0003_idioma_y_wallet.sql), [`0004_pagos_fijos_y_push.sql`](supabase/migrations/0004_pagos_fijos_y_push.sql), [`0005_pendientes.sql`](supabase/migrations/0005_pendientes.sql) [`0006_codigo_visible.sql`](supabase/migrations/0006_codigo_visible.sql) [`0007_efectivo_inversiones_frecuencias.sql`](supabase/migrations/0007_efectivo_inversiones_frecuencias.sql) y [`0008_categoria_transferencias.sql`](supabase/migrations/0008_categoria_transferencias.sql).
3. Activa **Google** en *Authentication → Providers*. Es opcional: el enlace por correo funciona sin configurar nada.
4. Despliega en **[Vercel](https://vercel.com)** con las mismas variables.

📖 La guía completa, paso a paso, está en **[docs/SETUP.md](docs/SETUP.md)**.

### 🔑 Variables de entorno

| Variable | Dónde la encuentras | ¿Pública? |
|---|---|:---:|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → **Connect** o *Project Settings → Data API* → Project URL | ✅ |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | *Project Settings → API Keys* → **Publishable key** (`sb_publishable_…`) | ✅ |
| `SUPABASE_SERVICE_ROLE_KEY` | *Project Settings → API Keys* → **Secret key** (`sb_secret_…`) | 🔒 **Nunca** |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` en local, la URL de Vercel en producción | ✅ |
| `NEXT_PUBLIC_ENABLE_APPLE` | `false` (Apple requiere Apple Developer Program) | ✅ |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Generada con el comando de [docs/SETUP.md](docs/SETUP.md#41-notificaciones-push-opcional-recomendado) | ✅ |
| `VAPID_PRIVATE_KEY` | Generada con el mismo comando | 🔒 **Nunca** |
| `VAPID_SUBJECT` | `mailto:tu-correo@…` | ✅ |
| `CRON_SECRET` | Texto largo aleatorio (recordatorio diario) | 🔒 **Nunca** |

### 📲 Instalar en el iPhone

Abre la URL en **Safari** → **Compartir** → **Agregar a pantalla de inicio**. Se abre a pantalla completa, con el ícono de Pila. ✨

---

## 🗂️ Estructura

```
app-finance/
├── src/
│   ├── app/
│   │   ├── (app)/            # Pantallas con sesión: inicio, movimientos, cuentas, deudas…
│   │   ├── actions/          # Server Actions (todas las escrituras, con RLS)
│   │   ├── api/v1/ingest/    # Endpoint para Atajos del iPhone
│   │   ├── bienvenida/       # Configuración inicial
│   │   └── login/            # Google · correo · (Apple)
│   ├── components/           # UI, gráficas, formularios, marca
│   └── lib/                  # finance.ts · parsers.ts · ingest.ts · supabase/
├── supabase/migrations/      # Esquema, triggers de saldo y políticas RLS
└── docs/                     # PLAN · SETUP · MARCA · imágenes
```

---

## 🛡️ Seguridad

- 🔐 **Autenticación** con Supabase Auth (Google y enlace mágico). No se guardan contraseñas.
- 🧱 **RLS en todas las tablas**: cada persona solo ve y modifica sus propios datos.
- 🧷 Un trigger impide usar las cuentas o categorías de otra persona.
- 🔑 El código de conexión de los atajos se valida por su **hash** (SHA-256) y se guarda **cifrado** (AES-256-GCM) para que solo su dueño pueda volver a verlo y copiarlo. Se puede cambiar cuando quieras.
- 🚫 La *secret key* solo vive en el servidor y nunca llega al navegador.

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

Tipografía **Plus Jakarta Sans**. Más detalles en **[docs/MARCA.md](docs/MARCA.md)**.

---

## 🗺️ Roadmap

- [x] **Fase 1, MVP**: marca, auth, onboarding, panel, deudas, presupuestos y API de atajos
- [ ] **Fase 2, puesta en marcha**: Supabase, Google OAuth, Vercel e instalación en el iPhone
- [ ] **Fase 3, bancos**: reglas por defecto para Nequi, Nu, Bancolombia y Falabella con SMS reales
- [ ] **Fase 4, más control**: notificaciones push, movimientos recurrentes, simulador de deudas, exportar a Excel
- [ ] **Fase 5, calidad**: pruebas, tipos generados y monitoreo

El detalle está en **[docs/PLAN.md](docs/PLAN.md)**.

---

<div align="center">
<img src="src/app/icon.svg" width="40" alt=""><br>
<sub>Hecho en Colombia 🇨🇴 para ponerle pila a la plata.</sub>
</div>
