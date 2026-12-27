import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { MissionDocuments } from "@/components/mission-documents";
import { journeyQuery, missionHistoryQuery } from "@/lib/journey-client";

export function StudentJourneyPanel({ userId }: { userId: string }) {
  const query = useQuery(journeyQuery(userId));
  const [open, setOpen] = useState<string | null>(null);
  const active = query.data?.missions.filter((mission) => mission.active) ?? [];
  const done = active.filter((mission) => mission.tasks.length > 0 && mission.tasks.every((task) => task.done)).length;
  return <section className="space-y-3" aria-label="Parcours IA de l’étudiant">
    <h3 className="font-semibold">Parcours personnalisé et conversations IA</h3>
    {query.isPending ? <p role="status">Chargement du parcours personnalisé…</p> : null}
    {query.isError ? <div><p role="alert">Impossible de charger ce parcours.</p><Button variant="outline" onClick={() => void query.refetch()}>Réessayer</Button></div> : null}
    {query.data && !query.data.journey ? <p className="text-sm text-muted-foreground">Aucun parcours IA créé.</p> : null}
    {query.data?.journey ? <><p className="whitespace-pre-wrap text-sm">{query.data.journey.introduction}</p><p className="text-sm text-muted-foreground">{done}/{active.length} missions terminées{query.data.journey.generation_id ? " · Réorganisation en cours" : ""}</p></> : null}
    {active.map((mission) => <details key={mission.id} className="rounded-lg border border-border p-3" open={open === mission.id} onToggle={(event) => { if (event.currentTarget.open) setOpen(mission.id); else if (open === mission.id) setOpen(null); }}>
      <summary className="cursor-pointer text-sm font-medium">{mission.title} · {mission.tasks.filter((task) => task.done).length}/{mission.tasks.length} tâches</summary>
      {open === mission.id ? <div className="mt-3 space-y-4"><p className="text-sm">{mission.summary}</p><p className="text-xs text-muted-foreground">{mission.reason}</p><ul className="space-y-1 text-sm">{mission.tasks.map((task) => <li key={task.id}>{task.done ? "✓" : "○"} {task.title}</li>)}</ul><StudentMissionHistory userId={userId} missionId={mission.id} /><MissionDocuments userId={userId} missionId={mission.id} admin /></div> : null}
    </details>)}
  </section>;
}

function StudentMissionHistory({ userId, missionId }: { userId: string; missionId: string }) {
  const [page, setPage] = useState(0);
  const query = useQuery(missionHistoryQuery(userId, missionId, page));
  return <div className="space-y-2"><h4 className="text-sm font-semibold">Conversation de cette mission</h4>
    {query.isPending ? <p role="status">Chargement des échanges…</p> : null}
    {query.isError ? <div><p role="alert">Impossible de charger les échanges.</p><Button variant="outline" onClick={() => void query.refetch()}>Réessayer</Button></div> : null}
    {query.data?.messages.length === 0 ? <p className="text-sm text-muted-foreground">Aucun échange enregistré.</p> : null}
    {query.data?.messages.map((message) => <div key={message.id} className="rounded-lg bg-muted p-3 text-sm"><p className="font-semibold">{message.role === "user" ? "Étudiant" : "Headaway"}</p>{message.parts.map((part, index) => part.type === "text" ? <p key={index} className="mt-1 whitespace-pre-wrap break-words">{part.text}</p> : null)}</div>)}
    {(query.data?.total ?? 0) > 25 ? <div className="flex justify-between"><Button size="sm" variant="outline" disabled={(page + 1) * 25 >= (query.data?.total ?? 0)} onClick={() => setPage(page + 1)}>Plus anciens</Button><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Plus récents</Button></div> : null}
  </div>;
}