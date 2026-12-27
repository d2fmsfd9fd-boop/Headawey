import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { downloadMissionPdf, missionDocumentsQuery, reviewMissionPdf, uploadMissionPdf } from "@/lib/mission-documents";

const STATUSES: Record<string, string> = { pending: "En attente de vérification", approved: "Accepté par l’administrateur", rejected: "À corriger" };

export function MissionDocuments({ userId, missionId, admin = false }: { userId: string; missionId: string; admin?: boolean }) {
  const [page, setPage] = useState(0);
  const queryClient = useQueryClient();
  const query = useQuery(missionDocumentsQuery(userId, missionId, page));
  const upload = useMutation({
    mutationFn: (file: File) => uploadMissionPdf(userId, missionId, file),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["mission-documents", userId, missionId] }); toast.success("PDF enregistré pour vérification."); },
    onError: (error) => toast.error(error.message || "Le PDF n’a pas pu être enregistré."),
  });
  const download = useMutation({ mutationFn: ({ id, name }: { id: string; name: string }) => downloadMissionPdf(userId, id, name), onError: () => toast.error("Ce PDF n’a pas pu être téléchargé.") });
  return <section aria-label="Documents de la mission" className="space-y-3 rounded-xl border border-border bg-card p-4">
    <h2 className="font-semibold">Documents de cette mission</h2>
    <p className="text-xs text-muted-foreground">PDF privés, 15 Mo maximum. La vérification par Headaway ne remplace pas l’acceptation de l’organisme officiel. L’IA lit les noms et le suivi, pas le contenu de ces PDF.</p>
    {!admin ? <div><Label htmlFor={`mission-pdf-${missionId}`}>Ajouter un justificatif PDF</Label><Input id={`mission-pdf-${missionId}`} className="mt-1" type="file" accept=".pdf,application/pdf" disabled={upload.isPending} onChange={(event) => { const file = event.target.files?.[0]; if (file) upload.mutate(file); event.target.value = ""; }} />{upload.isPending ? <p role="status" className="mt-2 text-sm">Enregistrement du PDF…</p> : null}</div> : null}
    {query.isPending ? <p role="status">Chargement des justificatifs…</p> : null}
    {query.isError ? <div><p role="alert">Impossible de charger les justificatifs.</p><Button variant="outline" onClick={() => void query.refetch()}>Réessayer</Button></div> : null}
    {query.data?.items.length === 0 ? <p className="text-sm text-muted-foreground">Aucun justificatif ajouté à cette mission.</p> : null}
    {query.data?.items.map((doc) => <div key={doc.id} className="rounded-lg border border-border p-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><div className="min-w-0"><p className="break-words text-sm font-medium">{doc.name}</p><p className="mt-1 text-xs text-muted-foreground">{STATUSES[doc.status]}</p>{doc.review_note ? <p className="mt-2 whitespace-pre-wrap break-words text-sm">{doc.review_note}</p> : null}</div><Button variant="outline" size="sm" disabled={download.isPending} onClick={() => download.mutate({ id: doc.id, name: doc.name })}>Télécharger</Button></div>
      {admin ? <ReviewDocument userId={userId} doc={doc} /> : null}
    </div>)}
    {(query.data?.total ?? 0) > 25 ? <div className="flex justify-between gap-2"><Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Précédent</Button><Button variant="outline" disabled={(page + 1) * 25 >= (query.data?.total ?? 0)} onClick={() => setPage(page + 1)}>Suivant</Button></div> : null}
  </section>;
}

function ReviewDocument({ userId, doc }: { userId: string; doc: { id: string; status: string; review_note: string } }) {
  const [note, setNote] = useState(doc.review_note);
  const queryClient = useQueryClient();
  const review = useMutation({
    mutationFn: (status: "approved" | "rejected") => reviewMissionPdf(userId, doc.id, status, note),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["mission-documents", userId] }); toast.success("Vérification enregistrée."); },
    onError: () => toast.error("La vérification n’a pas pu être enregistrée."),
  });
  return <div className="mt-3 space-y-2"><Label htmlFor={`review-${doc.id}`}>Note de vérification</Label><Textarea id={`review-${doc.id}`} value={note} onChange={(event) => setNote(event.target.value)} maxLength={4000} /><div className="flex flex-wrap gap-2"><Button size="sm" disabled={review.isPending} onClick={() => review.mutate("approved")}>Accepter le document</Button><Button size="sm" variant="outline" disabled={review.isPending || !note.trim()} onClick={() => review.mutate("rejected")}>Demander une correction</Button></div></div>;
}