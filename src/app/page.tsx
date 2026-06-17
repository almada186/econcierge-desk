// Landing raíz. En producción, el QR del hotel apunta a /h/<hotelId>.
// Esta página es sólo informativa para desarrollo.
export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <h1 className="text-3xl font-bold">Econcierge Desk</h1>
      <p className="text-neutral-600">
        Middleware de ejecución operativa para hoteles.
      </p>
      <ul className="space-y-2 text-sm text-neutral-500">
        <li>
          Huésped: <code>/h/&lt;hotelId&gt;</code> (acceso por QR)
        </li>
        <li>
          Staff: <code>/inbox</code>
        </li>
        <li>
          Admin: <code>/catalog</code>, <code>/stock</code>, <code>/kpis</code>
        </li>
      </ul>
      <p className="text-xs text-neutral-400">
        Fundación de datos lista. Próxima fase: PWA del huésped.
      </p>
    </main>
  );
}
