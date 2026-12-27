import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import type { UIMessage } from "ai";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import brandLogo from "@/assets/headaway-circle-logo.png.asset.json";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputTextarea, PromptInputFooter, PromptInputSubmit } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { journeyQuery, missionHistoryQuery, requestJourney, setMissionTask } from "@/lib/journey-client";
import { savedTasksSchema } from "@/lib/journey-context";
import { MissionDocuments } from "@/components/mission-documents";

const missionQuery = (userId: string, missionId: string) => queryOptions({
  queryKey: ["mission", userId, missionId],
  queryFn: async () => {
    const { data, error } = await supabase.from("student_missions").select("*").eq("user_id", userId).eq("id", missionId).maybeSingle();
    if (error) throw error;
    if (!data) throw notFound();
    return { ...data, tasks: savedTasksSchema.parse(data.tasks) };
  },
});

export const Route = createFileRoute("/_authenticated/parcours/$missionId")({
  validateSearch: (search: Record<string, unknown>): { messagesPage?: number } => typeof search["messagesPage"] === "number" && Number.isFinite(search["messagesPage"]) ? { messagesPage: search["messagesPage"] } : {},
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(missionQuery(context.user.id, params.missionId)),
      context.queryClient.ensureQueryData(missionHistoryQuery(context.user.id, params.missionId)),
      context.queryClient.ensureQueryData(journeyQuery(context.user.id)),
    ]);
  },
  head: () => ({ meta: [
    { title: "Ma mission — Headaway" }, { name: "description", content: "Avancez dans votre mission avec les conseils personnalisés de Headaway." },
    { property: "og:title", content: "Ma mission — Headaway" }, { property: "og:description", content: "Votre checklist et votre conversation de mission." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  component: MissionPage,
  errorComponent: MissionError,
  notFoundComponent: () => <main className="mx-auto max-w-xl p-6"><p>Cette mission n’est pas disponible dans votre compte.</p><Link to="/formulaire" search={{ parcours: true }} className="mt-4 block underline">Retour à mon parcours</Link></main>,
});

function MissionError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return <main className="mx-auto max-w-xl p-6"><p role="alert">Impossible de charger la mission.</p><Button className="mt-4" onClick={() => void router.invalidate().then(reset)}>Réessayer</Button></main>;
}

function MissionPage() {
  const { missionId } = Route.useParams();
  const { user } = Route.useRouteContext();
  return <MissionWorkspace key={missionId} missionId={missionId} userId={user.id} />;
}

function MissionWorkspace({ missionId, userId }: { missionId: string; userId: string }) {
  const { data: mission } = useSuspenseQuery(missionQuery(userId, missionId));
  const { data: journey } = useSuspenseQuery(journeyQuery(userId));
  const { messagesPage } = Route.useSearch();
  const navigate = Route.useNavigate();
  const page = Math.max(0, Math.floor(messagesPage ?? 0));
  const setPage = (next: number) => void navigate({ to: ".", search: { messagesPage: next }, replace: true });
  const history = useQuery(missionHistoryQuery(userId, missionId, page));
  const [text, setText] = useState("");
  const [optimistic, setOptimistic] = useState<UIMessage | null>(null);
  const [progress, setProgress] = useState("");
  const textarea = useRef<HTMLTextAreaElement>(null);
  const queryClient = useQueryClient();
  useEffect(() => { textarea.current?.focus(); }, []);
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["mission", userId, missionId] }),
      queryClient.invalidateQueries({ queryKey: ["mission-history", userId, missionId] }),
      queryClient.invalidateQueries({ queryKey: ["journey", userId] }),
    ]);
  };
  const send = useMutation({
    mutationFn: async (message: string) => { await requestJourney("chat", { missionId, message, onText: setProgress }); },
    onMutate: (message) => { setPage(0); setProgress("Lecture de votre mission…"); setOptimistic({ id: "sending", role: "user", parts: [{ type: "text", text: message }] }); textarea.current?.focus(); },
    onSuccess: async () => { await refresh(); setOptimistic(null); setText(""); textarea.current?.focus(); },
    onError: async (error) => { await refresh(); setOptimistic(null); toast.error(error.message); textarea.current?.focus(); },
  });
  const toggle = useMutation({ mutationFn: ({ taskId, done }: { taskId: string; done: boolean }) => setMissionTask(missionId, taskId, done), onSuccess: refresh, onError: () => toast.error("La progression n’a pas pu être enregistrée.") });
  const blocked = send.isPending || !!mission.active_run || !!journey.journey?.generation_id || !mission.active;
  const messages = [...(history.data?.messages ?? []), ...(optimistic ? [optimistic] : [])];
  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <header className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <Link to="/formulaire" search={{ parcours: true }} className="min-w-0 text-sm font-medium text-muted-foreground hover:text-foreground">← Retour à mon parcours</Link>
          <img src={brandLogo.url} alt="Headaway" width={40} height={40} className="size-10 shrink-0" />
        </header>
        <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="space-y-4">
            <nav aria-label="Missions du parcours" className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-border bg-card p-3 lg:max-h-[70dvh]">
              {journey.missions.filter((item) => item.active).map((item) => <Link key={item.id} to="/parcours/$missionId" params={{ missionId: item.id }} aria-current={item.id === missionId ? "page" : undefined} className={`block rounded-lg px-3 py-2 text-sm ${item.id === missionId ? "bg-secondary font-semibold text-secondary-foreground" : "text-muted-foreground hover:bg-accent"}`}>{item.title}</Link>)}
            </nav>
            <div className="rounded-xl border border-border bg-card p-4 text-sm">
              <h2 className="font-semibold">Outils de préparation</h2>
              <div className="mt-3 grid gap-2">{[["anabin", "Vérification Anabin"], ["finder", "Recherche universitaire"], ["cv", "CV · Lebenslauf"], ["letter", "Lettre de motivation"]].map(([tool, label]) => <Link key={tool} to="/formulaire" search={{ tool: tool ?? "" }} className="underline underline-offset-4">{label}</Link>)}</div>
            </div>
          </aside>
          <div className="min-w-0 space-y-5">
            <section className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Mission personnalisée · Headaway</p>
              <h1 className="mt-2 text-2xl font-bold">{mission.title}</h1>
              <p className="mt-3 text-sm leading-relaxed">{mission.summary}</p>
              <p className="mt-3 text-sm text-muted-foreground"><strong>Pourquoi cette mission ?</strong> {mission.reason}</p>
              {mission.dependencies.length > 0 ? <p className="mt-2 text-sm text-muted-foreground">À coordonner avec : {mission.dependencies.map((id) => journey.missions.find((m) => m.id === id)?.title ?? id).join(" · ")}. Pas de blocage automatique.</p> : null}
              {!mission.active ? <p className="mt-3 text-sm text-muted-foreground">Cette mission ne fait plus partie du parcours actuel. Votre conversation est conservée.</p> : null}
              <fieldset disabled={blocked || toggle.isPending} className="mt-4 divide-y divide-border">
                <legend className="font-semibold">Ma checklist</legend>
                {mission.tasks.map((task) => <label key={task.id} className="flex items-start gap-3 py-3 text-sm"><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={task.done} onChange={(event) => toggle.mutate({ taskId: task.id, done: event.target.checked })} />{task.title}</label>)}
              </fieldset>
            </section>
            <MissionDocuments userId={userId} missionId={missionId} />
            <section aria-label="Conversation de la mission" className="rounded-xl border border-border bg-card">
              <div className="border-b border-border p-4"><h2 className="font-semibold">Votre conversation avec Headaway</h2><p className="mt-1 text-xs text-muted-foreground">L’IA utilise votre dossier et cette conversation. Les échanges sont enregistrés et visibles par l’administrateur. Les informations officielles restent à vérifier.</p></div>
              <Conversation className="h-[440px] min-h-72">
                <ConversationContent>
                  {(history.data?.total ?? 0) > 25 ? <div className="flex items-center justify-between gap-2"><Button size="sm" variant="outline" disabled={(page + 1) * 25 >= (history.data?.total ?? 0) || send.isPending} onClick={() => setPage(page + 1)}>Messages plus anciens</Button><Button size="sm" variant="outline" disabled={page === 0 || send.isPending} onClick={() => setPage(page - 1)}>Messages récents</Button></div> : null}
                  {history.isPending ? <p role="status">Chargement de la conversation…</p> : null}
                  {history.isError ? <div><p role="alert">Impossible de charger la conversation.</p><Button variant="outline" onClick={() => void history.refetch()}>Réessayer</Button></div> : null}
                  {messages.length === 0 && !history.isPending ? <p className="text-sm text-muted-foreground">Décrivez ce qui vous bloque, ou demandez par quoi commencer. Headaway reprend les informations déjà enregistrées et adapte les prochaines tâches.</p> : null}
                  {messages.map((message) => <Message key={message.id} from={message.role}><MessageContent className={message.role === "user" ? "bg-primary text-primary-foreground group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground" : "bg-transparent"}>{message.parts.map((part, index) => part.type === "text" ? <MessageResponse key={index}>{part.text}</MessageResponse> : null)}</MessageContent></Message>)}
                  {send.isPending ? <div role="status"><Shimmer>{progress || "Préparation de votre réponse…"}</Shimmer></div> : null}
                </ConversationContent>
                <ConversationScrollButton aria-label="Aller aux derniers messages" />
              </Conversation>
              <div className="border-t border-border p-4">
                {blocked && !send.isPending ? <p role="status" className="mb-3 text-sm">Une demande est en cours ou la mission a été archivée. Rechargez pour vérifier son résultat.</p> : null}
                {send.isError ? <p role="alert" className="mb-3 text-sm text-destructive">{send.error.message}</p> : null}
                <PromptInput onSubmit={async ({ text: message }) => { if (message.trim() && !blocked) await send.mutateAsync(message); }}>
                  <PromptInputTextarea ref={textarea} aria-label="Message pour cette mission" placeholder="Votre question ou votre réponse…" maxLength={6000} value={text} disabled={blocked} onChange={(event) => setText(event.target.value)} />
                  <PromptInputFooter className="justify-end"><PromptInputSubmit status={send.isPending ? "submitted" : send.isError ? "error" : "ready"} aria-label="Envoyer le message" disabled={blocked || !text.trim() || history.isError} /></PromptInputFooter>
                </PromptInput>
                <Button size="sm" variant="ghost" className="mt-2" onClick={() => void refresh()}>Recharger les échanges</Button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}