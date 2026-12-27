import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { downloadDocument, removeDocument, uploadDocument } from "@/lib/site-content";

export function validateMissionPdf(file: Pick<File, "size" | "type" | "name">, header: string) {
  if (file.size > 15 * 1024 * 1024) throw new Error("Le PDF doit faire au maximum 15 Mo.");
  if (file.size === 0 || !file.name.toLowerCase().endsWith(".pdf") || !header.startsWith("%PDF-")) throw new Error("Choisissez un fichier PDF valide.");
}

export const missionDocumentsQuery = (userId: string, missionId: string, page = 0) => queryOptions({
  queryKey: ["mission-documents", userId, missionId, page],
  queryFn: async () => {
    const { data, error, count } = await supabase.from("mission_documents").select("*", { count: "exact" }).eq("user_id", userId).eq("mission_id", missionId).order("created_at", { ascending: false }).order("id").range(page * 25, page * 25 + 24);
    if (error) throw error;
    return { items: data, total: count ?? 0 };
  },
});

export async function uploadMissionPdf(userId: string, missionId: string, file: File) {
  validateMissionPdf(file, await file.slice(0, 5).text());
  const id = crypto.randomUUID();
  await uploadDocument(userId, `mission-${id}`, file);
  const { error } = await supabase.from("mission_documents").insert({ id, user_id: userId, mission_id: missionId, name: file.name });
  if (error) { await removeDocument(userId, `mission-${id}`).catch(() => undefined); throw error; }
}

export async function downloadMissionPdf(userId: string, id: string, name: string) {
  const blob = await downloadDocument(userId, `mission-${id}`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = name; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function reviewMissionPdf(userId: string, id: string, status: "pending" | "approved" | "rejected", note: string) {
  const { error } = await supabase.from("mission_documents").update({ status, review_note: note }).eq("id", id).eq("user_id", userId);
  if (error) throw error;
}