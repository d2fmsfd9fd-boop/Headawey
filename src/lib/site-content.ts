import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { ContentKind, ContentRow } from "@/lib/original-site";

const PAGE = 1000;

// Every edit the admin made to the form, the roadmap, the universities and the language schools.
export async function fetchContentRows(): Promise<ContentRow[]> {
  const rows: ContentRow[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("content_items")
      .select("kind, item_key, data, removed")
      .order("kind")
      .order("item_key")
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    for (const row of data) {
      const value = row.data;
      rows.push({
        kind: row.kind,
        item_key: row.item_key,
        removed: row.removed,
        data: value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {},
      });
    }
    if (data.length === 0 || data.length < PAGE) return rows;
  }
}

export const contentQuery = queryOptions({ queryKey: ["content"], queryFn: fetchContentRows });

// The original website is one large file, so its download reports how far it is and gives up
// when the connection stops delivering, instead of leaving the student on a silent wait.
const STALL_MS = 30_000;
// The size of the original page, used only to show how far the download has come.
const ORIGINAL_SITE_SIZE = 18_124_974;
let loadProgress = 0;
const progressListeners = new Set<() => void>();
const setLoadProgress = (value: number) => {
  loadProgress = value;
  progressListeners.forEach((notify) => notify());
};
export const subscribeLoadProgress = (listener: () => void) => {
  progressListeners.add(listener);
  return () => {
    progressListeners.delete(listener);
  };
};
export const getLoadProgress = () => loadProgress;

export const originalHtmlQuery = queryOptions({
  queryKey: ["original-site-html"],
  staleTime: Infinity,
  queryFn: async () => {
    // The page is handed out by the server only to a signed-in student.
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error("Connexion requise");

    const abort = new AbortController();
    let stall = setTimeout(() => abort.abort(), STALL_MS);
    try {
      setLoadProgress(0);
      const response = await fetch("/api/original-site", {
        signal: abort.signal,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Unable to load Headaway");
      if (!response.body) {
        const text = await response.text();
        setLoadProgress(1);
        return text;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const parts: string[] = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        clearTimeout(stall);
        stall = setTimeout(() => abort.abort(), STALL_MS);
        received += value.byteLength;
        parts.push(decoder.decode(value, { stream: true }));
        setLoadProgress(Math.min(received / ORIGINAL_SITE_SIZE, 0.99));
      }
      parts.push(decoder.decode());
      setLoadProgress(1);
      return parts.join("");
    } finally {
      clearTimeout(stall);
    }
  },
});

export async function saveContentItem(kind: ContentKind, key: string, data: object, removed = false) {
  const { error } = await supabase
    .from("content_items")
    .upsert({ kind, item_key: key, data: data as Json & object, removed });
  if (error) throw error;
}

export async function deleteContentItem(kind: ContentKind, key: string) {
  const { error } = await supabase.from("content_items").delete().eq("kind", kind).eq("item_key", key);
  if (error) throw error;
}

type Snapshot = {
  form: Record<string, Json>;
  sectionsDone: number;
  sectionsTotal: number;
  parcours: Record<string, Json> & { done?: number; total?: number };
};

export async function loadDossier(userId: string) {
  const { data, error } = await supabase
    .from("student_dossiers")
    .select("form_data, parcours")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    form: data.form_data as Record<string, unknown>,
    parcours: data.parcours as Record<string, unknown>,
  };
}

export async function saveDossier(userId: string, snapshotJson: string) {
  const snapshot = JSON.parse(snapshotJson) as Snapshot;
  const { error } = await supabase.from("student_dossiers").upsert({
    user_id: userId,
    form_data: snapshot.form,
    parcours: snapshot.parcours,
    sections_done: snapshot.sectionsDone,
    sections_total: snapshot.sectionsTotal,
    missions_done: snapshot.parcours.done ?? 0,
    missions_total: snapshot.parcours.total ?? 0,
  });
  if (error) throw error;
}

const BUCKET = "dossier-documents";
const documentPath = (userId: string, docId: string) => `${userId}/${docId}.pdf`;

export async function uploadDocument(userId: string, docId: string, file: File) {
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(documentPath(userId, docId), file, { upsert: true, contentType: "application/pdf" });
  if (error) throw error;
}

export async function removeDocument(userId: string, docId: string) {
  const { error } = await supabase.storage.from(BUCKET).remove([documentPath(userId, docId)]);
  if (error) throw error;
}

export async function downloadDocument(userId: string, docId: string) {
  const { data, error } = await supabase.storage.from(BUCKET).download(documentPath(userId, docId));
  if (error) throw error;
  return data;
}
