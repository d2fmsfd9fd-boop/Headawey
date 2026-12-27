import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Mission } from "@/lib/original-site";
import { deleteContentItem, saveContentItem } from "@/lib/site-content";

type Draft = { id: string; title: string; time: string; desc: string; tasks: string };

export const linesOf = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);

export function MissionsPanel({ missions, editedIds }: { missions: Mission[]; editedIds: Set<string> }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const done = (message: string) => {
    toast.success(message);
    setDraft(null);
    return queryClient.invalidateQueries({ queryKey: ["content"] });
  };
  const failed = () => toast.error("La modification n’a pas pu être enregistrée.");
  const save = useMutation({
    mutationFn: (current: Draft) =>
      saveContentItem("mission", current.id, {
        title: current.title.trim(),
        time: current.time.trim(),
        desc: current.desc.trim(),
        tasks: linesOf(current.tasks),
      }),
    onSuccess: () => done("Mission enregistrée."),
    onError: failed,
  });
  const restore = useMutation({
    mutationFn: (current: Draft) => deleteContentItem("mission", current.id),
    onSuccess: () => done("Version d’origine rétablie."),
    onError: failed,
  });
  const busy = save.isPending || restore.isPending;
  const canSave = draft !== null && draft.title.trim() !== "" && linesOf(draft.tasks).length > 0;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Modifiez le titre, la durée, l’explication et la checklist de chaque mission de « Mon parcours ».
      </p>
      <ol className="divide-y divide-border rounded-xl border border-border bg-card">
        {missions.map((mission, index) => (
          <li key={mission.id}>
            <button
              type="button"
              className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 text-left hover:bg-accent/40"
              onClick={() => setDraft({ id: mission.id, title: mission.title, time: mission.time, desc: mission.desc, tasks: mission.tasks.join("\n") })}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{index + 1}. {mission.title}</span>
                <span className="block truncate text-sm text-muted-foreground">{mission.time} · {mission.tasks.length} tâches</span>
              </span>
              {editedIds.has(mission.id) ? <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">Modifié</span> : null}
            </button>
          </li>
        ))}
      </ol>
      <Dialog open={draft !== null} onOpenChange={(next) => (next ? null : setDraft(null))}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          {draft ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (canSave) save.mutate(draft);
              }}
            >
              <DialogHeader>
                <DialogTitle>Modifier la mission</DialogTitle>
                <DialogDescription>Une tâche par ligne dans la checklist.</DialogDescription>
              </DialogHeader>
              <div className="my-4 space-y-3">
                <div>
                  <Label htmlFor="mission-title">Titre</Label>
                  <Input id="mission-title" className="mt-1" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
                </div>
                <div>
                  <Label htmlFor="mission-time">Durée et coût indicatifs</Label>
                  <Input id="mission-time" className="mt-1" value={draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.value })} />
                </div>
                <div>
                  <Label htmlFor="mission-desc">Explication</Label>
                  <Textarea id="mission-desc" className="mt-1" rows={4} value={draft.desc} onChange={(event) => setDraft({ ...draft, desc: event.target.value })} />
                </div>
                <div>
                  <Label htmlFor="mission-tasks">Checklist</Label>
                  <Textarea id="mission-tasks" className="mt-1" rows={7} value={draft.tasks} onChange={(event) => setDraft({ ...draft, tasks: event.target.value })} />
                </div>
              </div>
              <DialogFooter className="gap-2">
                {editedIds.has(draft.id) ? (
                  <Button type="button" variant="outline" disabled={busy} onClick={() => restore.mutate(draft)}>Rétablir l’original</Button>
                ) : null}
                <Button type="submit" disabled={busy || !canSave}>Enregistrer</Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
