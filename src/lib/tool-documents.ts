import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";

export const toolDocumentSchema = z.object({
  kind: z.enum(["cv", "letter"]),
  html: z.string().min(1).max(200000),
  body_text: z.string().trim().min(1).max(50000),
});
export type ToolDocumentInput = z.infer<typeof toolDocumentSchema>;

// Stored HTML is untrusted, including student edits. Never render it in the admin DOM.
export function documentPreview(html: string) {
  return '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"></head><body>' + html + '<style>body{margin:0;background:white}#sheet{box-sizing:border-box;width:100%;min-height:0;padding:0;box-shadow:none;transform:none!important}pre{box-sizing:border-box;overflow-wrap:anywhere}</style></body></html>';
}

export async function saveToolDocument(input: ToolDocumentInput) {
  const document = toolDocumentSchema.parse(input);
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error("Connexion requise");
  const { error } = await supabase.from("student_tool_documents").upsert({ user_id: userId, ...document });
  if (error) throw error;
}

export async function fetchToolDocuments(userId: string) {
  const { data, error } = await supabase.from("student_tool_documents")
    .select("kind, html, body_text, updated_at").eq("user_id", userId).order("kind");
  if (error) throw error;
  return data;
}