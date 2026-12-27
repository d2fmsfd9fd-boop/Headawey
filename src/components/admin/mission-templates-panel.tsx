import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { missionTemplatesQuery, saveMissionTemplate, templateDraftSchema, type TemplateDraft } from "@/lib/mission-templates";

export function MissionTemplatesPanel() {
  const route = getRouteApi("/_authenticated/admin");
  const { templatesPage } = route.useSearch();
  const navigate = route.useNavigate();
  const page = Math.max(0, Math.floor(templatesPage ?? 0));
  const setPage = (next: number) => void navigate({ to: ".", search: (previous) => ({ ...previous, templatesPage: next }) });
  const [draft, setDraft] = useState<TemplateDraft | null>(null);
  const queryClient = useQueryClient();
  const query = useQuery(missionTemplatesQuery(page));
  const save = useMutation({
    mutationFn: saveMissionTemplate,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["mission-templates"] });
      setDraft(null);
      toast.success("Modèle de mission enregistré. Les prochains parcours utiliseront ces instructions.");
    },
    onError: () => toast.error("Le modèle n’a pas pu être enregistré. Vérifiez les champs et votre connexion."),
  });
  const valid = draft !== null && templateDraftSchema.safeParse(draft).success && !draft.dependencies.includes(draft.id);
  return (
    <section className="space-y-4" aria-label="Modèles de missions IA">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold">Modèles de missions IA</h2>
          <p className="mt-1 text-sm text-muted-foreground">Ces références guident l’IA, sans imposer un ordre. Elle adapte, regroupe ou écarte les missions selon chaque étudiant.</p>
        </div>
        <Button onClick={() => setDraft({ id: `m-${crypto.randomUUID()}`, title: "", objective: "", guidance: "", dependencies: [], active: true, sort_order: (query.data?.total ?? 0) + 1 })}>Ajouter un modèle</Button>
      </div>
      <p className="rounded-lg border border-border p-3 text-sm text-muted-foreground">Informations de référence fournies par Headaway : les tarifs, délais et exigences officielles doivent être vérifiés avant utilisation. Désactiver un modèle n’efface pas les parcours déjà enregistrés.</p>
      {query.isPending ? <p role="status">Chargement des modèles…</p> : null}
      {query.isError ? <div><p role="alert">Impossible de charger les modèles.</p><Button variant="outline" onClick={() => void query.refetch()}>Réessayer</Button></div> : null}
      <ol className="divide-y divide-border rounded-xl border border-border bg-card">
        {query.data?.items.map((item) => (
          <li key={item.id}>
            <button type="button" className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-left hover:bg-accent/40" onClick={() => setDraft(item)}>
              <span className="min-w-0"><span className="block font-medium">{item.sort_order}. {item.title}</span><span className="mt-1 block text-sm text-muted-foreground">{item.objective}</span></span>
              <span className="shrink-0 text-xs font-semibold">{item.active ? "Actif" : "Désactivé"}</span>
            </button>
          </li>
        ))}
      </ol>
      {(query.data?.total ?? 0) > 25 ? <div className="flex items-center justify-between gap-2"><Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Précédent</Button><span>Page {page + 1}</span><Button variant="outline" disabled={(page + 1) * 25 >= (query.data?.total ?? 0)} onClick={() => setPage(page + 1)}>Suivant</Button></div> : null}
      <Dialog open={draft !== null} onOpenChange={(open) => { if (!open && !save.isPending) setDraft(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          {draft ? <form onSubmit={(event) => { event.preventDefault(); if (valid) save.mutate(draft); }}>
            <DialogHeader><DialogTitle>Modifier le modèle de mission</DialogTitle><DialogDescription>Objectif, conditions d’application, questions utiles et étapes de référence pour l’IA.</DialogDescription></DialogHeader>
            <fieldset disabled={save.isPending} className="my-4 space-y-4">
              <div><Label htmlFor="template-title">Titre du modèle</Label><Input id="template-title" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></div>
              <div><Label htmlFor="template-objective">Objectif</Label><Textarea id="template-objective" value={draft.objective} onChange={(event) => setDraft({ ...draft, objective: event.target.value })} /></div>
              <div><Label htmlFor="template-guidance">Instructions de référence</Label><Textarea id="template-guidance" rows={14} value={draft.guidance} onChange={(event) => setDraft({ ...draft, guidance: event.target.value })} /></div>
              <div><Label htmlFor="template-dependencies">Références liées (identifiants séparés par une virgule)</Label><Input id="template-dependencies" value={draft.dependencies.join(", ")} onChange={(event) => setDraft({ ...draft, dependencies: event.target.value.split(",").map((id) => id.trim()).filter(Boolean) })} /><p className="mt-1 text-xs text-muted-foreground">Identifiant de ce modèle : {draft.id}. Liens indicatifs, pas de blocage automatique.</p></div>
              <div><Label htmlFor="template-order">Ordre de présentation des modèles</Label><Input id="template-order" type="number" value={draft.sort_order} onChange={(event) => setDraft({ ...draft, sort_order: Number(event.target.value) })} /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.active} onChange={(event) => setDraft({ ...draft, active: event.target.checked })} />Utiliser ce modèle pour les nouveaux parcours</label>
            </fieldset>
            <DialogFooter><Button type="submit" disabled={!valid || save.isPending}>{save.isPending ? "Enregistrement…" : "Enregistrer le modèle"}</Button></DialogFooter>
          </form> : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}