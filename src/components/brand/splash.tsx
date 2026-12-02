/**
 * Pantalla de arranque de Pila: fondo de marca y las tres barras del sello
 * "llenándose". Solo CSS (sin JavaScript), así se ve desde el primer instante.
 */
export function Splash({ label }: { label?: string }) {
  return (
    <div className="pila-splash" role="status" aria-label={label ?? "Pila"}>
      <div className="pila-splash-mark" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <p className="pila-splash-word">pila</p>
    </div>
  );
}
