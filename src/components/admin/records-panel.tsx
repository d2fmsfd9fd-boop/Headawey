import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { CatalogRecord, ContentKind, MergedItem } from "@/lib/original-site";
import { deleteContentItem, saveContentItem } from "@/lib/site-content";

export type RecordField = { key: string; label: string; type?: "text" | "long" | "number" | "bool" };

type Props = {
  kind: ContentKind;
  items: MergedItem<CatalogRecord>[];
  fields: RecordField[];
  addLabel: string;
  titleOf: (item: CatalogRecord) => string;
  subtitleOf: (item: CatalogRecord) => string;
};

const PAGE_SIZE = 20;
const STATE_LABEL = { original: "", edited: "Modifié", added: "Ajouté", removed: "Supprimé" } as const;
type Draft = { key: string | null; state: MergedItem<CatalogRecord>["state"]; values: Record<string, string | boolean> };

// Keeps what the admin typed, with numbers stored as numbers; every other field of the record is kept.
export function buildRecord(base: CatalogRecord, fields: RecordField[], values: Record<string, string | boolean>): CatalogRecord {
  const record: CatalogRecord = { ...base };
  delete record["_k"];
  for (const field of fields) {
    const value = values[field.key];
    if (field.type === "bool") record[field.key] = value === true;
    else if (field.type === "number") {
      const parsed = Number(String(value ?? "").replace(",", "."));
      record[field.key] = String(value ?? "").trim() !== "" && Number.isFinite(parsed) ? parsed : null;
    } else record[field.key] = String(value ?? "").trim();
  }
  return record;
}

export function RecordsPanel({ kind, items, fields, addLabel, titleOf, subtitleOf }: Props) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);

  const found = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter(({ item }) => `${titleOf(item)} ${subtitleOf(item)}`.toLowerCase().includes(term));
  }, [items, search, titleOf, subtitleOf]);
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const shown = found.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const active = items.filter((entry) => entry.state !== "removed").length;

  const edit = (entry: MergedItem<CatalogRecord> | null) => {
    const values: Draft["values"] = {};
    for (const field of fields) {
      const value = entry?.item[field.key];
      values[field.key] = field.type === "bool" ? value === true : value == null ? "" : String(value);
    }
    setDraft({ key: entry?.key ?? null, state: entry?.state ?? "added", values });
  };

  const done = (message: string) => {
    toast.success(message);
    setDraft(null);
    return queryClient.invalidateQueries({ queryKey: ["content"] });
  };
  const failed = () => toast.error("La modification n’a pas pu être enregistrée.");

  const save = useMutation({
    mutationFn: async (current: Draft) => {
      const key = current.key ?? `n-${crypto.randomUUID()}`;
      const base = items.find((entry) => entry.key === key)?.item ?? {};
      await saveContentItem(kind, key, buildRecord(base, fields, current.values));
    },
    onSuccess: () => done("Enregistré."),
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: (current: Draft) =>
      current.state === "added" ? deleteContentItem(kind, current.key ?? "") : saveContentItem(kind, current.key ?? "", {}, true),
    onSuccess: () => done("Supprimé du site."),
    onError: failed,
  });
  const restore = useMutation({
    mutationFn: (current: Draft) => deleteContentItem(kind, current.key ?? ""),
    onSuccess: () => done("Version d’origine rétablie."),
    onError: failed,
  });
  const busy = save.isPending || remove.isPending || restore.isPending;
  const firstField = fields[0]?.key ?? "";
  const canSave = draft !== null && String(draft.values[firstField] ?? "").trim() !== "";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="min-w-0 text-sm text-muted-foreground">{active} éléments affichés sur le site</p>
        <Button className="shrink-0" onClick={() => edit(null)}>
          <Plus className="size-4" aria-hidden />
          {addLabel}
        </Button>
      </div>
      <Input
        type="search"
        value={search}
        placeholder="Rechercher…"
        aria-label="Rechercher"
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(0);
        }}
      />
      {shown.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">Aucun résultat.</p> : null}
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {shown.map((entry) => (
          <li key={entry.key}>
            <button
              type="button"
              onClick={() => edit(entry)}
              className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 text-left hover:bg-accent/40"
            >
              <span className={`min-w-0 ${entry.state === "removed" ? "opacity-50" : ""}`}>
                <span className="block truncate font-medium">{titleOf(entry.item) || "Sans titre"}</span>
                <span className="block truncate text-sm text-muted-foreground">{subtitleOf(entry.item)}</span>
              </span>
              {STATE_LABEL[entry.state] ? <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">{STATE_LABEL[entry.state]}</span> : null}
            </button>
          </li>
        ))}
      </ul>
      {found.length > PAGE_SIZE ? (
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Précédent</Button>
          <span className="text-sm text-muted-foreground">Page {page + 1} / {pages}</span>
          <Button variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Suivant</Button>
        </div>
      ) : null}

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
                <DialogTitle>{draft.key ? "Modifier" : addLabel}</DialogTitle>
                <DialogDescription>
                  {draft.state === "removed"
                    ? "Cet élément est masqué sur le site. Rétablissez-le pour l’afficher de nouveau."
                    : "Les étudiants voient la modification à leur prochaine ouverture du formulaire."}
                </DialogDescription>
              </DialogHeader>
              <div className="my-4 grid gap-3 sm:grid-cols-2">
                {fields.map((field) => {
                  const id = `record-${field.key}`;
                  const value = draft.values[field.key];
                  const set = (next: string | boolean) => setDraft({ ...draft, values: { ...draft.values, [field.key]: next } });
                  if (field.type === "bool")
                    return (
                      <div key={field.key} className="flex items-center gap-3 sm:col-span-2">
                        <Switch id={id} checked={value === true} onCheckedChange={set} />
                        <Label htmlFor={id}>{field.label}</Label>
                      </div>
                    );
                  return (
                    <div key={field.key} className={field.type === "long" ? "sm:col-span-2" : ""}>
                      <Label htmlFor={id}>{field.label}</Label>
                      {field.type === "long" ? (
                        <Textarea id={id} className="mt-1" rows={3} value={String(value ?? "")} onChange={(event) => set(event.target.value)} />
                      ) : (
                        <Input
                          id={id}
                          className="mt-1"
                          inputMode={field.type === "number" ? "decimal" : undefined}
                          value={String(value ?? "")}
                          onChange={(event) => set(event.target.value)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
              <DialogFooter className="gap-2">
                {draft.key && draft.state !== "removed" ? (
                  <Button type="button" variant="destructive" disabled={busy} onClick={() => remove.mutate(draft)}>Supprimer</Button>
                ) : null}
                {draft.state === "edited" || draft.state === "removed" ? (
                  <Button type="button" variant="outline" disabled={busy} onClick={() => restore.mutate(draft)}>Rétablir l’original</Button>
                ) : null}
                {draft.state !== "removed" ? <Button type="submit" disabled={busy || !canSave}>Enregistrer</Button> : null}
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
