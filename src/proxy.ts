import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isOwnerPage = pathname === "/owner" || pathname.startsWith("/owner/");
  const isOwnerLogin = pathname === "/owner/login";

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    if (isOwnerPage && !isOwnerLogin) {
      return NextResponse.redirect(new URL("/owner/login", request.url));
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isOwnerPage) {
    if (!isOwnerLogin && !user) {
      return NextResponse.redirect(new URL("/owner/login", request.url));
    }
    if (isOwnerLogin && user) {
      return NextResponse.redirect(new URL("/owner/dashboard", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/owner", "/owner/:path*", "/auth/:path*", "/api/owner/:path*"],
};
