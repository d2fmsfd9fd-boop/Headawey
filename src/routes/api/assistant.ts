// The AI behind the student tools (CV, motivation letter, dossier analysis): it verifies the
// student's own session, lets the server decide what each tool may do, and streams the reply.

import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { Database } from "@/integrations/supabase/types";
import type { ContentRow } from "@/lib/original-site";
import { buildAssistantContext, toolInstructions } from "@/lib/assistant-context";

const bodySchema = z.object({
  tool: z.enum(["cv", "letter", "analyse"]),
  prompt: z.string().min(1).max(16000),
});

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

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export const Route = createFileRoute("/api/assistant")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) return Response.json({ error: "Backend indisponible" }, { status: 500 });

        const authHeader = request.headers.get("authorization");
        const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
        if (!token || token.split(".").length !== 3) {
          return Response.json({ error: "Connexion requise" }, { status: 401 });
        }

        // RLS applies as the student: the dossier read below can only ever be their own.
        const supabase = createClient<Database>(url, key, {
          global: { fetch: supabaseFetch(key), headers: { Authorization: `Bearer ${token}` } },
          auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
        });

        const { data: claims, error: claimsError } = await supabase.auth.getClaims(token);
        const userId = claims?.claims?.sub;
        if (claimsError || !userId) return Response.json({ error: "Connexion requise" }, { status: 401 });

        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "Requête invalide" }, { status: 400 });

        const { tool, prompt } = parsed.data;

        // Only the analysis reads the saved dossier; the CV and the letter use what the tool sends.
        let context: string | undefined;
        if (tool === "analyse") {
          const [dossierRes, contentRes] = await Promise.all([
            supabase
              .from("student_dossiers")
              .select("form_data, parcours, sections_done, sections_total, missions_done, missions_total")
              .eq("user_id", userId)
              .maybeSingle(),
            supabase.from("content_items").select("kind, item_key, data, removed").limit(500),
          ]);

          const row = dossierRes.data;
          const dossier = row
            ? {
                form: asRecord(row.form_data),
                parcours: asRecord(row.parcours),
                sectionsDone: row.sections_done,
                sectionsTotal: row.sections_total,
                missionsDone: row.missions_done,
                missionsTotal: row.missions_total,
              }
            : null;

          const rows: ContentRow[] = (contentRes.data ?? []).map((item) => ({
            kind: item.kind,
            item_key: item.item_key,
            removed: item.removed,
            data: asRecord(item.data),
          }));
          context = buildAssistantContext(dossier, rows);
        }

        // The rules come from the server; the tool's brief is only ever the student's message.
        const { streamResponse } = await import("@lovable.dev/ai-gateway");
        const stream = await streamResponse({
          model: "openai/gpt-6.1-sol",
          instructions: toolInstructions(tool, context),
          input: [{ role: "user", content: prompt }],
        });

        return stream.toResponse({ headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
