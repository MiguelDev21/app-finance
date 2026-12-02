import { ImageResponse } from "next/og";

export const runtime = "edge";

/**
 * Imagen de arranque para el iPhone (apple-touch-startup-image).
 * iOS la muestra al instante al abrir la app instalada, en vez de una pantalla en negro.
 * Uso: /splash?w=1179&h=2556
 */
export function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const w = Math.min(3000, Math.max(320, Number(searchParams.get("w")) || 1179));
  const h = Math.min(3000, Math.max(480, Number(searchParams.get("h")) || 2556));
  const u = Math.round(Math.min(w, h) / 13); // tamaño base del sello

  const bar = (height: number, opacity: number) => (
    <div style={{ width: u * 0.42, height, borderRadius: u, background: "#C6F24E", opacity }} />
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#0F1A14",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: u * 0.6,
        }}
      >
        <div
          style={{
            width: u * 2.6,
            height: u * 2.6,
            borderRadius: u * 0.7,
            background: "#16241B",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            gap: u * 0.18,
            paddingBottom: u * 0.55,
          }}
        >
          {bar(u * 0.62, 0.55)}
          {bar(u * 1.0, 0.8)}
          {bar(u * 1.42, 1)}
        </div>
        <div style={{ color: "#F4F8EF", fontSize: u * 1.1, fontWeight: 800, letterSpacing: -u * 0.05 }}>pila</div>
      </div>
    ),
    { width: w, height: h },
  );
}
