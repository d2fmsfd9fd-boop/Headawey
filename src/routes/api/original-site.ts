// The original website's page is handed out only to a signed-in student. The browser asks for
// it with its own session token, so the file's address never appears in the page a visitor
// downloads and the form workspace stays behind the sign-in that guards it.

import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

// New Supabase API keys are opaque strings, not bearer JWTs: they go in `apikey` only.
function supabaseFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}

export const Route = createFileRoute("/api/original-site")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) return Response.json({ error: "Backend indisponible" }, { status: 500 });

        const authHeader = request.headers.get("authorization");
        const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
        if (!token || token.split(".").length !== 3) {
          return Response.json({ error: "Connexion requise" }, { status: 401 });
        }

        const supabase = createClient(url, key, {
          global: { fetch: supabaseFetch(key), headers: { Authorization: `Bearer ${token}` } },
          auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
        });

        const { data: claims, error: claimsError } = await supabase.auth.getClaims(token);
        if (claimsError || !claims?.claims?.sub) {
          return Response.json({ error: "Connexion requise" }, { status: 401 });
        }

        // Read inside the handler so the file's address stays on the server.
        const originalSite = (await import("@/assets/headawey-original.html.asset.json")).default as {
          url: string;
        };

        const upstream = await fetch(new URL(originalSite.url, request.url), {
          headers: { accept: "text/html" },
        });
        if (!upstream.ok || !upstream.body) {
          return Response.json({ error: "Site indisponible" }, { status: 502 });
        }

        return new Response(upstream.body, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "private, no-store",
          },
        });
      },
    },
  },
});
