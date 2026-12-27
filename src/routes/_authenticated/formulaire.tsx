import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { AccountButton } from "@/components/account-button";
import { Button } from "@/components/ui/button";
import { askTool } from "@/lib/assistant-client";
import { saveToolDocument } from "@/lib/tool-documents";
import { fetchJourney, requestJourney, setMissionTask } from "@/lib/journey-client";
import { prepareOriginalSite, readSnapshot, roadFiles, type FileMeta } from "@/lib/original-site";
import {
  downloadDocument,
  fetchContentRows,
  getLoadProgress,
  loadDossier,
  originalHtmlQuery,
  removeDocument,
  saveDossier,
  subscribeLoadProgress,
  uploadDocument,
} from "@/lib/site-content";

export const Route = createFileRoute("/_authenticated/formulaire")({
  validateSearch: (search: Record<string, unknown>): { tool?: string; parcours?: boolean } => ({
    ...(typeof search["tool"] === "string" ? { tool: search["tool"] } : {}),
    ...(search["parcours"] === true ? { parcours: true } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Mon formulaire — Headaway" },
      { name: "description", content: "Complétez votre profil et préparez votre projet d’études en Allemagne." },
      { property: "og:title", content: "Mon formulaire — Headaway" },
      { property: "og:description", content: "Votre espace étudiant et vos outils de préparation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: FormulairePage,
});

const SAVE_EVERY_MS = 2500;
const MAX_FILE_BYTES = 15 * 1024 * 1024;

function FormulairePage() {
  const { user, queryClient } = Route.useRouteContext();
  const userId = user.id;
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const [html, setHtml] = useState<string>();
  const savedFiles = useRef<Record<string, FileMeta>>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const progress = useSyncExternalStore(subscribeLoadProgress, getLoadProgress, () => 0);
  const percent = Math.round(progress * 100);

  // The site's CV, letter and dossier-analysis tools call the AI through this page.
  useEffect(() => {
    const host = window as Window & { __headawayAi?: typeof askTool; __headawaySaveDocument?: typeof saveToolDocument };
    host.__headawayAi = askTool;
    host.__headawaySaveDocument = saveToolDocument;
    return () => {
      delete host.__headawayAi;
      delete host.__headawaySaveDocument;
    };
  }, []);

  useEffect(() => {
    const host = window as Window & { __headawayJourney?: (action: string, payload?: { missionId?: string; taskId?: string; done?: boolean }, onText?: (text: string) => void) => Promise<unknown> };
    host.__headawayJourney = async (action, payload, onText) => {
      if (action === "load") return fetchJourney(userId);
      if (action === "task" && payload?.missionId && payload.taskId) return setMissionTask(payload.missionId, payload.taskId, payload.done === true);
      if (action === "generate" || action === "open") {
        const snapshot = readSnapshot(frame.current);
        if (snapshot) await saveDossier(userId, snapshot);
        if (action === "generate") {
          await requestJourney("generate", { ...(onText ? { onText } : {}) });
          await queryClient.invalidateQueries({ queryKey: ["journey", userId] });
          return;
        }
        if (payload?.missionId) return navigate({ to: "/parcours/$missionId", params: { missionId: payload.missionId } });
      }
      throw new Error("Action indisponible.");
    };
    return () => { delete host.__headawayJourney; };
  }, [userId, queryClient, navigate]);

  // The saved answers and the admin's content edits are loaded before the site starts.
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    Promise.all([queryClient.fetchQuery(originalHtmlQuery), fetchContentRows(), loadDossier(userId)])
      .then(([source, content, dossier]) => {
        if (cancelled) return;
        savedFiles.current = (dossier?.parcours["files"] as Record<string, FileMeta> | undefined) ?? {};
        setHtml(prepareOriginalSite(source, { content, dossier, ...(search.parcours ? { openRoad: true } : {}), ...(search.tool ? { openTool: search.tool } : {}) }));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, userId, queryClient, search.parcours, search.tool]);

  // Answers and documents are written to the student's account shortly after they change.
  useEffect(() => {
    if (!html) return;
    let stopped = false;
    let ready = false;
    let saved: string | null = null;
    let saving = false;
    let warned = false;
    const stored = new Map<string, File>();
    const refused = new WeakSet<File>();

    // Stored PDFs are put back first, so a file that has not arrived yet is never taken for a removed one.
    const restore = async () => {
      while (!stopped && !roadFiles(frame.current)) await new Promise((done) => window.setTimeout(done, 200));
      await Promise.all(
        Object.entries(savedFiles.current).map(async ([id, meta]) => {
          try {
            const blob = await downloadDocument(userId, id);
            const file = new File([blob], meta.name ?? `${id}.pdf`, { type: "application/pdf" });
            if (stopped) return;
            roadFiles(frame.current)?.restoreFile(id, file, meta);
            stored.set(id, file);
          } catch {
            // The file was never uploaded or is gone: the student simply adds it again.
          }
        }),
      );
      ready = true;
    };

    const syncFiles = async (snapshot: string) => {
      const road = roadFiles(frame.current);
      if (!road) return;
      const parsed = JSON.parse(snapshot) as { parcours?: { files?: Record<string, FileMeta> } };
      const current = parsed.parcours?.files ?? {};
      for (const id of Object.keys(current)) {
        const file = road.fileOf(id);
        if (!file || stored.get(id) === file) continue;
        // Storage accepts PDF files up to 15 MB; the site already tells the student about the others.
        if (file.size > MAX_FILE_BYTES || file.type !== "application/pdf") continue;
        try {
          await uploadDocument(userId, id, file);
          stored.set(id, file);
        } catch {
          if (!refused.has(file)) toast.error("Un fichier PDF n’a pas pu être enregistré dans votre compte.");
          refused.add(file);
        }
      }
      for (const id of [...stored.keys()]) {
        if (id in current) continue;
        await removeDocument(userId, id);
        stored.delete(id);
      }
    };

    const save = async () => {
      if (!ready || saving) return;
      const snapshot = readSnapshot(frame.current);
      if (!snapshot) return;
      if (saved === null) saved = snapshot;
      saving = true;
      try {
        // The dossier first: a file whose upload is cut short is then simply uploaded again.
        if (snapshot !== saved) {
          await saveDossier(userId, snapshot);
          saved = snapshot;
        }
        await syncFiles(snapshot);
        warned = false;
      } catch {
        if (!warned) toast.error("Vos réponses n’ont pas pu être enregistrées. Vérifiez votre connexion.");
        warned = true;
      } finally {
        saving = false;
      }
    };

    void restore();
    const timer = window.setInterval(() => void save(), SAVE_EVERY_MS);
    const onHide = () => void save();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
      void save();
      stopped = true;
    };
  }, [html, userId]);

  if (!html) return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      {failed ? (
        <>
          <p role="status">Le site n’a pas pu être chargé. Vérifiez votre connexion.</p>
          <Button onClick={() => setAttempt((value) => value + 1)}>Réessayer</Button>
        </>
      ) : (
        <>
          <p role="status">
            {percent >= 99 ? "Préparation de votre espace…" : `Chargement de votre formulaire… ${percent} %`}
          </p>
          <div
            role="progressbar"
            aria-label="Chargement du formulaire"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${percent}%` }} />
          </div>
          <p className="max-w-xs text-sm text-muted-foreground">
            La première ouverture peut prendre jusqu’à une minute selon votre connexion. Les suivantes sont rapides.
          </p>
        </>
      )}
      <Link to="/" className="text-sm underline">Retour à l’accueil</Link>
    </main>
  );
  return (
    <>
      <iframe ref={frame} className="headawey-site" srcDoc={html} title="Headaway — Espace étudiant" />
      <AccountButton />
    </>
  );
}
