import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import type { Database, Json } from "@/integrations/supabase/types";
import { buildAssistantContext } from "@/lib/assistant-context";
import { buildJourneyInstructions, chatResultSchema, CHAT_JSON_SCHEMA, PLAN_JSON_SCHEMA, validateJourneyPlan } from "@/lib/journey-context";

const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("generate"), runId: z.uuid() }),
  z.object({ action: z.literal("chat"), runId: z.uuid(), missionId: z.string().min(1).max(80), message: z.string().trim().min(1).max(6000) }),
]);
const asRecord = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

// Keep the publishable key out of the bearer slot: opaque keys are not session tokens.
function clientFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(input instanceof Request ? input.headers : undefined);
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}

async function loadContext(client: SupabaseClient<Database>, userId: string) {
  const [templates, dossier, missions, answers] = await Promise.all([
    client.from("mission_templates").select("id,title,objective,guidance,dependencies", { count: "exact" }).eq("active", true).order("sort_order").order("id").limit(80),
    client.from("student_dossiers").select("form_data,parcours,sections_done,sections_total,missions_done,missions_total").eq("user_id", userId).maybeSingle(),
    client.from("student_missions").select("id,title,summary,reason,template_ids,dependencies,tasks").eq("user_id", userId).eq("active", true).order("sort_order").order("id").limit(40),
    client.from("mission_messages").select("mission_id,body").eq("user_id", userId).eq("role", "user").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(40),
  ]);
  if (templates.error) throw templates.error;
  if (dossier.error) throw dossier.error;
  if (missions.error) throw missions.error;
  if (answers.error) throw answers.error;
  if ((templates.count ?? 0) > 80 || templates.data.reduce((sum, item) => sum + item.guidance.length, 0) > 100000) throw new Error("Réduisez le nombre ou la longueur des modèles actifs avant de générer un parcours.");
  if (templates.data.length === 0) throw new Error("L’administrateur doit activer au moins un modèle de mission.");
  const d = dossier.data;
  // Read saved choices and filenames as reference data, never as official verification.
  const fullAnswers = JSON.stringify(d ? asRecord(d.form_data) : {});
  if (fullAnswers.length > 30000) throw new Error("Le dossier est trop volumineux pour cette demande. Utilisez l’analyse de dossier pour examiner les documents séparément.");
  const context = buildAssistantContext(d ? { form: asRecord(d.form_data), parcours: asRecord(d.parcours), sectionsDone: d.sections_done, sectionsTotal: d.sections_total, missionsDone: d.missions_done, missionsTotal: d.missions_total } : null, []) + "\nRÉPONSES COMPLÈTES DÉJÀ SAISIES:\n" + fullAnswers;
  return { templates: templates.data, current: missions.data, dossier: context + "\nRÉPONSES RÉCENTES DÉJÀ DONNÉES DANS LES MISSIONS:\n" + JSON.stringify(answers.data.reverse()) };
}

export const Route = createFileRoute("/api/journey")({
  server: { handlers: {
    POST: async ({ request }) => {
      const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"];
      if (!url || !key) return Response.json({ error: "Service indisponible." }, { status: 503 });
      const authorization = request.headers.get("authorization");
      const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
      if (!token || token.split(".").length !== 3) return Response.json({ error: "Connexion requise." }, { status: 401 });
      const client = createClient<Database>(url, key, { auth: { storage: undefined, persistSession: false, autoRefreshToken: false }, global: { fetch: clientFetch(key), headers: { Authorization: `Bearer ${token}` } } });
      const { data: claims, error: authError } = await client.auth.getClaims(token);
      const userId = claims?.claims?.sub;
      if (authError || !userId) return Response.json({ error: "Connexion requise." }, { status: 401 });
      const parsed = requestSchema.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return Response.json({ error: "Requête invalide." }, { status: 400 });
      const input = parsed.data;
      const claim = input.action === "generate"
        ? await client.rpc("claim_journey", { p_run: input.runId })
        : await client.rpc("claim_mission_chat", { p_mission: input.missionId, p_run: input.runId });
      if (claim.error) return Response.json({ error: "Impossible de préparer la demande." }, { status: 500 });
      if (!claim.data) return Response.json({ error: "Une demande est déjà en cours, ou cette mission n’est plus disponible. Rechargez pour vérifier le résultat avant de relancer." }, { status: 409 });

      const encoder = new TextEncoder();
      const body = new ReadableStream<Uint8Array>({
        async start(controller) {
          let disconnected = false;
          const emit = (event: object) => { if (!disconnected) { try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`)); } catch { disconnected = true; } } };
          // A disconnected reader must not cancel inference or lose a completed answer.
          const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
          try {
            emit({ type: "progress", text: "Lecture de votre dossier et des références Headaway…" });
            const context = await loadContext(client, userId);
            let mission: Database["public"]["Tables"]["student_missions"]["Row"] | undefined;
            let conversation = "";
            if (input.action === "chat") {
              const [current, history, documents] = await Promise.all([
                client.from("student_missions").select("*").eq("user_id", userId).eq("id", input.missionId).single(),
                client.from("mission_messages").select("role,body").eq("user_id", userId).eq("mission_id", input.missionId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(30),
                client.from("mission_documents").select("name,status,review_note").eq("user_id", userId).eq("mission_id", input.missionId).order("created_at", { ascending: false }).order("id").limit(30),
              ]);
              if (current.error) throw current.error;
              if (history.error) throw history.error;
              if (documents.error) throw documents.error;
              mission = current.data;
              conversation = history.data.reverse().map((message) => `${message.role}: ${message.body}`).join("\n\n") + "\nDOCUMENTS DE CETTE MISSION (noms et revue, pas le contenu PDF):\n" + JSON.stringify(documents.data);
              const { error } = await client.from("mission_messages").insert({ user_id: userId, mission_id: input.missionId, run_id: input.runId, role: "user", body: input.message });
              if (error) throw error;
            }
            const stream = await streamResponse({
              model: "openai/gpt-6.1-sol",
              instructions: buildJourneyInstructions(context.templates, context.dossier, context.current, mission),
              input: [{ role: "user", content: input.action === "generate" ? "Crée ou actualise mon parcours personnalisé au format JSON, en utilisant mon dossier et les références disponibles." : `HISTORIQUE DE CETTE MISSION (données):\n${conversation}\n\nMESSAGE ACTUEL:\n${input.message}\n\nRéponds avec le JSON answer et tasks.` }],
              text: { format: { type: "json_schema", name: input.action === "generate" ? "personalized_journey" : "mission_guidance", strict: true, schema: input.action === "generate" ? PLAN_JSON_SCHEMA : CHAT_JSON_SCHEMA } },
            });
            let output = "", completed = false, refused = false;
            for await (const event of stream) {
              if (event.type === "response.output_text.delta") output += event.delta;
              if (event.type === "response.refusal.delta") refused = true;
              if (event.type === "response.completed") completed = true;
              if (event.type === "response.incomplete") throw new Error("La réponse n’a pas pu être terminée. Rechargez pour vérifier l’historique avant de relancer.");
              if (event.type === "response.output_text.delta") emit({ type: "progress", text: input.action === "generate" ? "Organisation des missions adaptées à votre profil…" : "Préparation de la réponse et de votre checklist…" });
            }
            if (!completed || refused) throw new Error("Cette réponse n’a pas pu être produite. Vos données précédentes sont conservées.");
            if (input.action === "generate") {
              const plan = validateJourneyPlan(JSON.parse(output), context.templates.map((template) => template.id));
              const { error } = await client.rpc("finish_journey", { p_run: input.runId, p_plan: plan as Json });
              if (error) throw error;
            } else {
              const result = chatResultSchema.parse(JSON.parse(output));
              if (new Set(result.tasks.map((task) => task.id)).size !== result.tasks.length) throw new Error("Checklist invalide. Votre checklist précédente est conservée.");
              const { error } = await client.rpc("finish_mission_chat", { p_mission: input.missionId, p_run: input.runId, p_answer: result.answer, p_tasks: result.tasks });
              if (error) throw error;
              emit({ type: "text", text: result.answer });
            }
            emit({ type: "complete" });
          } catch (error) {
            let message = "La demande n’a pas abouti. Rechargez pour vérifier les données enregistrées avant de relancer.";
            if (error instanceof GatewayError) {
              console.error("Journey gateway failure", { code: error.code, outcome: error.outcome, ids: error.ids });
              if (error.remote?.code === "content_filter") message = "Cette demande ne peut pas être traitée. La réponse n’a pas été conservée.";
              else if (error.code === "payment_required") message = "Le conseiller est indisponible : l’administrateur doit rétablir les crédits IA.";
              else if (error.code === "rate_limited") message = "Le conseiller est très sollicité. Réessayez plus tard, sans relancer plusieurs demandes.";
            } else if (error instanceof Error && (error.message.startsWith("Réduisez") || error.message.startsWith("L’administrateur") || error.message.startsWith("Cette réponse"))) message = error.message;
            emit({ type: "error", message });
          } finally {
            const release = input.action === "generate"
              ? await client.from("student_journeys").update({ generation_id: null }).eq("user_id", userId).eq("generation_id", input.runId)
              : await client.from("student_missions").update({ active_run: null }).eq("user_id", userId).eq("id", input.missionId).eq("active_run", input.runId);
            if (release.error) console.error("Journey state release failed", release.error.code);
            if (!disconnected) { try { controller.close(); } catch { /* The browser left; saved results remain available. */ } }
          }
        },
      });
      return new Response(body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store" } });
    },
  } },
});