import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Ícono para "Agregar a pantalla de inicio" en iPhone (PNG generado en build).
export default function AppleIcon() {
  const bar = (h: number, opacity: number) => (
    <div style={{ width: 26, height: h, borderRadius: 13, background: "#C6F24E", opacity }} />
  );
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#0F1A14",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          gap: 10,
          paddingBottom: 42,
        }}
      >
        {bar(42, 0.55)}
        {bar(68, 0.8)}
        {bar(96, 1)}
      </div>
    ),
    size,
  );
}
