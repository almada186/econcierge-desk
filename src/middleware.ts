import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Gate de seguridad para /admin/*: exige una sesión con rol 'admin'. La sesión
// vive en cookies (@supabase/ssr), legibles aquí. Defensa en profundidad junto
// con el guard de cliente (useAdminSession) y las políticas RLS de escritura.
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: Array<{
            name: string;
            value: string;
            options?: Record<string, unknown>;
          }>,
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options as never),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let isAdmin = false;
  if (user) {
    const { data } = await supabase
      .from("staff_roles")
      .select("role")
      .eq("profile_id", user.id)
      .eq("role", "admin")
      .limit(1);
    isAdmin = !!data && data.length > 0;
  }

  const isLogin = request.nextUrl.pathname === "/admin/login";

  // No autenticado o no admin → al login (salvo que ya esté en login).
  if (!isLogin && !isAdmin) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    return NextResponse.redirect(url);
  }
  // Ya es admin y está en login → al dashboard.
  if (isLogin && isAdmin) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/dashboard";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*"],
};
