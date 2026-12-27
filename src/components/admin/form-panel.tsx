import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { FormField, FormGroup } from "@/lib/original-site";
import { deleteContentItem, saveContentItem } from "@/lib/site-content";

const TYPES: Record<string, string> = {
  text: "Texte",
  textarea: "Texte long",
  date: "Date",
  select: "Liste de choix",
  email: "E-mail",
  tel: "Téléphone",
  file: "Fichier",
};
const NEW_TYPES = ["text", "textarea", "date", "select"];
const GROUP_TEXTS = [
  ["title", "Titre dans le menu"],
  ["short", "Titre court (étapes)"],
  ["heading", "Grand titre"],
  ["desc", "Description"],
  ["tip", "Conseil de l’assistant"],
] as const;

// Fields the admin added carry this prefix; only those can change type or be removed.
export const isCustomField = (field: FormField) => field[0].startsWith("c_");

// A field needs a label, and a list of choices needs at least one choice.
export function formProblem(groups: FormGroup[]): string | null {
  for (const group of groups) {
    if (!group.title.trim()) return "Chaque section doit avoir un titre.";
    for (const field of group.fields) {
      if (!field[1].trim()) return `Un champ de « ${group.title} » n’a pas de libellé.`;
      if (field[2] === "select" && (!Array.isArray(field[4]) || field[4].length === 0))
        return `La liste « ${field[1]} » doit proposer au moins un choix.`;
    }
  }
  return null;
}

export function FormPanel({ groups, edited }: { groups: FormGroup[]; edited: boolean }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(groups);
  const problem = formProblem(draft);

  const setGroup = (index: number, patch: Partial<FormGroup>) =>
    setDraft(draft.map((group, at) => (at === index ? { ...group, ...patch } : group)));
  const setField = (groupIndex: number, fieldIndex: number, next: FormField) =>
    setGroup(groupIndex, {
      fields: (draft[groupIndex]?.fields ?? []).map((field, at) => (at === fieldIndex ? next : field)),
    });

  const done = (message: string) => {
    toast.success(message);
    return queryClient.invalidateQueries({ queryKey: ["content"] });
  };
  const failed = () => toast.error("La modification n’a pas pu être enregistrée.");
  const save = useMutation({
    mutationFn: () => saveContentItem("form", "groups", { groups: draft }),
    onSuccess: () => done("Formulaire enregistré."),
    onError: failed,
  });
  const restore = useMutation({
    mutationFn: () => deleteContentItem("form", "groups"),
    onSuccess: () => done("Formulaire d’origine rétabli."),
    onError: failed,
  });
  const busy = save.isPending || restore.isPending;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Modifiez les textes de chaque section, rendez un champ obligatoire ou non, changez les choix proposés et ajoutez vos propres champs.
      </p>
      <Accordion type="single" collapsible className="rounded-xl border border-border bg-card px-4">
        {draft.map((group, groupIndex) => (
          <AccordionItem key={groupIndex} value={String(groupIndex)}>
            <AccordionTrigger>{groupIndex + 1}. {group.title || "Sans titre"}</AccordionTrigger>
            <AccordionContent className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                {GROUP_TEXTS.map(([key, label]) => (
                  <div key={key} className={key === "desc" || key === "tip" ? "sm:col-span-2" : ""}>
                    <Label htmlFor={`group-${groupIndex}-${key}`}>{label}</Label>
                    <Input
                      id={`group-${groupIndex}-${key}`}
                      className="mt-1"
                      value={group[key]}
                      onChange={(event) => setGroup(groupIndex, { [key]: event.target.value })}
                    />
                  </div>
                ))}
              </div>
              <div className="space-y-3">
                <h3 className="font-semibold">Champs</h3>
                {group.fields.map((field, fieldIndex) => {
                  const [key, label, type, required, extra, width] = field;
                  const id = `field-${groupIndex}-${fieldIndex}`;
                  const update = (patch: { label?: string; type?: string; required?: number; extra?: string | string[] }) =>
                    setField(groupIndex, fieldIndex, [
                      key,
                      patch.label ?? label,
                      patch.type ?? type,
                      patch.required ?? required,
                      patch.extra ?? extra ?? "",
                      width ?? "",
                    ]);
                  return (
                    <div key={key} className="space-y-3 rounded-lg border border-border p-3">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
                        <div className="min-w-0">
                          <Label htmlFor={`${id}-label`}>Libellé</Label>
                          <Input id={`${id}-label`} className="mt-1" value={label} onChange={(event) => update({ label: event.target.value })} />
                        </div>
                        {isCustomField(field) ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label={`Supprimer le champ ${label}`}
                            onClick={() => setGroup(groupIndex, { fields: group.fields.filter((_, at) => at !== fieldIndex) })}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        ) : (
                          <span className="pb-2 text-sm text-muted-foreground">{TYPES[type] ?? type}</span>
                        )}
                      </div>
                      {isCustomField(field) ? (
                        <div>
                          <Label htmlFor={`${id}-type`}>Type de champ</Label>
                          <Select
                            value={type}
                            onValueChange={(next) => update({ type: next, extra: next === "select" ? ["Oui", "Non"] : "" })}
                          >
                            <SelectTrigger id={`${id}-type`} className="mt-1 w-full"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {NEW_TYPES.map((value) => <SelectItem key={value} value={value}>{TYPES[value]}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      ) : null}
                      {type === "select" ? (
                        <div>
                          <Label htmlFor={`${id}-options`}>Choix proposés (un par ligne)</Label>
                          <Textarea
                            id={`${id}-options`}
                            className="mt-1"
                            rows={4}
                            value={Array.isArray(extra) ? extra.join("\n") : ""}
                            onChange={(event) => update({ extra: event.target.value.split("\n") })}
                            onBlur={(event) => update({ extra: event.target.value.split("\n").map((line) => line.trim()).filter(Boolean) })}
                          />
                        </div>
                      ) : type === "text" || type === "textarea" || type === "email" ? (
                        <div>
                          <Label htmlFor={`${id}-hint`}>Exemple affiché dans le champ</Label>
                          <Input id={`${id}-hint`} className="mt-1" value={typeof extra === "string" ? extra : ""} onChange={(event) => update({ extra: event.target.value })} />
                        </div>
                      ) : null}
                      {type !== "file" ? (
                        <div className="flex items-center gap-3">
                          <Switch id={`${id}-required`} checked={required === 1} onCheckedChange={(checked) => update({ required: checked ? 1 : 0 })} />
                          <Label htmlFor={`${id}-required`}>Obligatoire</Label>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setGroup(groupIndex, {
                      fields: [...group.fields, [`c_${crypto.randomUUID().slice(0, 8)}`, "Nouveau champ", "text", 0, "", ""]],
                    })
                  }
                >
                  <Plus className="size-4" aria-hidden />
                  Ajouter un champ
                </Button>
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
      <div className="flex flex-wrap justify-end gap-2">
        {edited ? <Button variant="outline" disabled={busy} onClick={() => restore.mutate()}>Rétablir l’original</Button> : null}
        <Button disabled={busy || problem !== null} onClick={() => save.mutate()}>Enregistrer le formulaire</Button>
      </div>
    </div>
  );
}
