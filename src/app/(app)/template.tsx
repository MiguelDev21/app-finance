/** Se vuelve a montar en cada navegación: entrada suave de cada pantalla. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
