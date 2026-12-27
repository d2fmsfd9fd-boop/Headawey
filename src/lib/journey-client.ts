import { queryOptions } from "@tanstack/react-query";
import type { UIMessage } from "ai";

import { supabase } from "@/integrations/supabase/client";
import { savedTasksSchema } from "@/lib/journey-context";

export async function fetchJourney(userId: string) {
  const [journey, missions] = await Promise.all([
    supabase.from("student_journeys").select("introduction, generation_id, updated_at").eq("user_id", userId).maybeSingle(),
    supabase.from("student_missions").select("*").eq("user_id", userId).eq("active", true).order("sort_order").order("id").limit(40),
  ]);
  if (journey.error) throw journey.error;
  if (missions.error) throw missions.error;
  return { journey: journey.data, missions: missions.data.map((mission) => ({ ...mission, tasks: savedTasksSchema.parse(mission.tasks) })) };
}
export type StudentJourney = Awaited<ReturnType<typeof fetchJourney>>;
export const journeyQuery = (userId: string) => queryOptions({ queryKey: ["journey", userId], queryFn: () => fetchJourney(userId) });

export async function fetchMissionHistory(userId: string, missionId: string, page = 0) {
  const { data, error, count } = await supabase.from("mission_messages").select("id,role,body,created_at", { count: "exact" })
    .eq("user_id", userId).eq("mission_id", missionId).order("created_at", { ascending: false }).order("id", { ascending: false }).range(page * 25, page * 25 + 24);
  if (error) throw error;
  const messages: UIMessage[] = data.reverse().map((row) => ({ id: row.id, role: row.role === "user" ? "user" : "assistant", parts: [{ type: "text", text: row.body }] }));
  return { messages, total: count ?? 0 };
}
export const missionHistoryQuery = (userId: string, missionId: string, page = 0) => queryOptions({ queryKey: ["mission-history", userId, missionId, page], queryFn: () => fetchMissionHistory(userId, missionId, page) });

export async function setMissionTask(missionId: string, taskId: string, done: boolean) {
  const { error } = await supabase.rpc("set_mission_task", { p_mission: missionId, p_task: taskId, p_done: done });
  if (error) throw error;
}

type JourneyEvent = { type: "progress" | "text" | "complete" | "error"; text?: string; message?: string };
export async function requestJourney(action: "generate" | "chat", options: { missionId?: string; message?: string; onText?: (text: string) => void } = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Connexion requise.");
  const response = await fetch("/api/journey", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action, runId: crypto.randomUUID(), missionId: options.missionId, message: options.message }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(error?.error ?? "Le conseiller est indisponible.");
  }
  if (!response.body) throw new Error("Réponse indisponible.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "", complete = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split("\n\n"); buffer = frames.pop() ?? "";
    for (const frame of frames) {
      const line = frame.split("\n").find((item) => item.startsWith("data: "));
      if (!line) continue;
      const event = JSON.parse(line.slice(6)) as JourneyEvent;
      if (event.type === "error") throw new Error(event.message ?? "Le conseiller est indisponible.");
      if (event.type === "progress" || event.type === "text") options.onText?.(event.text ?? "");
      if (event.type === "complete") complete = true;
    }
  }
  if (!complete) throw new Error("La réponse a été interrompue. Rechargez pour vérifier ce qui a été enregistré avant de relancer.");
}