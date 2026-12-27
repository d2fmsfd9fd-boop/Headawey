import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type MissionTemplate = Database["public"]["Tables"]["mission_templates"]["Row"];
export const templateDraftSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(160),
  objective: z.string().trim().min(1).max(1000),
  guidance: z.string().trim().min(1).max(12000),
  sort_order: z.number().int(),
  dependencies: z.array(z.string().min(1).max(80)).max(30),
  active: z.boolean(),
});
export type TemplateDraft = z.infer<typeof templateDraftSchema>;

export async function fetchMissionTemplates(page = 0) {
  const { data, count, error } = await supabase.from("mission_templates")
    .select("*", { count: "exact" }).order("sort_order").order("id")
    .range(page * 25, page * 25 + 24);
  if (error) throw error;
  return { items: data, total: count ?? 0 };
}

export const missionTemplatesQuery = (page = 0) => queryOptions({
  queryKey: ["mission-templates", page], queryFn: () => fetchMissionTemplates(page),
});

export async function saveMissionTemplate(draft: TemplateDraft) {
  const value = templateDraftSchema.parse(draft);
  if (value.dependencies.includes(value.id)) throw new Error("Une mission ne peut pas dépendre d’elle-même.");
  const { error } = await supabase.from("mission_templates").upsert({ ...value, updated_at: new Date().toISOString() });
  if (error) throw error;
}