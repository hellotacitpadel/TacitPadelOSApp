import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = [
  "/",
  "/admin-panel",
  "/admin-panel/login",
  "/admin-panel/signup",
  "/api/mail-provider",
];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPublic =
    PUBLIC_PATHS.includes(request.nextUrl.pathname) ||
    request.nextUrl.pathname.startsWith("/auth/");

  const isAuthPage =
    request.nextUrl.pathname === "/admin-panel/login" ||
    request.nextUrl.pathname === "/admin-panel/signup";

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin-panel/login";
    return NextResponse.redirect(url);
  }

  if (user && isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin-panel/dashboard";
    return NextResponse.redirect(url);
  }

  // MFA gate — privileged roles must enroll + reach aal2 before the panel
  if (
    user &&
    request.nextUrl.pathname.startsWith("/admin-panel") &&
    request.nextUrl.pathname !== "/admin-panel/mfa"
  ) {
    const { data: aal } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel === "aal1") {
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      const privileged = (roles ?? []).some((r) =>
        ["admin", "supervisor", "staff"].includes(r.role)
      );
      if (privileged) {
        const url = request.nextUrl.clone();
        url.pathname = "/admin-panel/mfa";
        url.search =
          aal.nextLevel === "aal2" ? "?mode=challenge" : "?mode=enroll";
        return NextResponse.redirect(url);
      }
    }
  }

  return supabaseResponse;
}
