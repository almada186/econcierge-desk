// Shell del staff: contenedor algo más ancho que el del huésped (tablets),
// pero igualmente mobile-first. El guard de sesión vive en cada página.
export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto min-h-screen w-full max-w-xl bg-neutral-50">
      {children}
    </div>
  );
}
