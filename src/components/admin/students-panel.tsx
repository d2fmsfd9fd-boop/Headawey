import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import type { CatalogRecord, FileMeta, FormGroup, MergedItem, Mission } from "@/lib/original-site";
import { downloadDocument } from "@/lib/site-content";
import { documentPreview, fetchToolDocuments } from "@/lib/tool-documents";
import { StudentJourneyPanel } from "@/components/admin/student-journey-panel";

const PAGE_SIZE = 25;

type Dossier = {
  form_data: unknown;
  parcours: unknown;
  sections_done: number;
  sections_total: number;
  missions_done: number;
  missions_total: number;
  updated_at: string;
};
type Student = {
  id: string;
  display_name: string;
  email: string;
  created_at: string;
  dossier: Dossier | null;
  journeyProgress: { done: number; total: number } | null;
};

async function fetchStudents(adminId: string, search: string, page: number) {
  const term = search.replace(/[,()%*"\\]/g, " ").trim();
  let query = supabase
    .from("profiles")
    .select(
      "id, display_name, email, created_at, student_dossiers(form_data, parcours, sections_done, sections_total, missions_done, missions_total, updated_at)",
      { count: "exact" },
    )
    .neq("id", adminId)
    .order("created_at", { ascending: false })
    .order("id")
    .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
  if (term) query = query.or(`display_name.ilike.%${term}%,email.ilike.%${term}%`);
  const { data, count, error } = await query;
  if (error) throw error;
  const progress = new Map<string, { done: number; total: number }>();
  if (data.length > 0) {
    let offset = 0;
    for (;;) {
      const result = await supabase.from("student_journey_progress").select("user_id,missions_done,missions_total").in("user_id", data.map((student) => student.id)).order("user_id").range(offset, offset + PAGE_SIZE - 1);
      if (result.error) throw result.error;
      for (const item of result.data) if (item.user_id) progress.set(item.user_id, { done: item.missions_done ?? 0, total: item.missions_total ?? 0 });
      if (result.data.length === 0) break;
      offset += result.data.length;
    }
  }
  const students: Student[] = data.map((row) => {
    const linked = row.student_dossiers as Dossier | Dossier[] | null;
    return {
      id: row.id,
      display_name: row.display_name,
      email: row.email,
      created_at: row.created_at,
      dossier: Array.isArray(linked) ? (linked[0] ?? null) : linked,
      journeyProgress: progress.get(row.id) ?? null,
    };
  });
  return { students, total: count ?? students.length };
}

async function fetchCounts(adminId: string) {
  const [all, started] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).neq("id", adminId),
    supabase.from("student_dossiers").select("user_id", { count: "exact", head: true }).neq("user_id", adminId),
  ]);
  if (all.error) throw all.error;
  if (started.error) throw started.error;
  return { all: all.count ?? 0, started: started.count ?? 0 };
}

export const percent = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : 0);
const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const day = (iso: string) => new Date(iso).toLocaleDateString("fr-FR");

type Props = {
  adminId: string;
  groups: FormGroup[] | null;
  missions: Mission[] | null;
  programs: MergedItem<CatalogRecord>[] | null;
};

export function StudentsPanel({ adminId, groups, missions, programs }: Props) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Student | null>(null);
  const counts = useQuery({ queryKey: ["admin", "student-counts", adminId], queryFn: () => fetchCounts(adminId) });
  const list = useQuery({
    queryKey: ["admin", "students", adminId, search, page],
    queryFn: () => fetchStudents(adminId, search, page),
    placeholderData: keepPreviousData,
  });
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Étudiants inscrits" value={counts.data?.all} />
        <Stat label="Dossiers commencés" value={counts.data?.started} />
      </div>
      <Input
        type="search"
        value={search}
        placeholder="Rechercher un nom ou un e-mail…"
        aria-label="Rechercher un étudiant"
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(0);
        }}
      />
      {list.isError ? <p role="alert">Impossible de charger les étudiants.</p> : null}
      {list.data && list.data.students.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          {search ? "Aucun étudiant ne correspond à cette recherche." : "Aucun étudiant inscrit pour le moment."}
        </p>
      ) : null}
      <ul className="space-y-3">
        {list.data?.students.map((student) => (
          <li key={student.id}>
            <button
              type="button"
              onClick={() => setOpen(student)}
              className="w-full rounded-xl border border-border bg-card p-4 text-left shadow-xs transition-colors hover:bg-accent/40"
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{student.display_name || "Sans nom"}</p>
                  <p className="truncate text-sm text-muted-foreground">{student.email}</p>
                </div>
                <time className="shrink-0 text-xs text-muted-foreground" dateTime={student.created_at}>
                  {day(student.created_at)}
                </time>
              </div>
              {student.dossier ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Bar label="Formulaire" done={student.dossier.sections_done} total={student.dossier.sections_total} unit="sections" />
                  {student.journeyProgress ? <Bar label="Parcours IA" done={student.journeyProgress.done} total={student.journeyProgress.total} unit="missions" /> : <Bar label="Parcours d’origine" done={student.dossier.missions_done} total={student.dossier.missions_total} unit="missions" />}
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">Dossier pas encore commencé</p>
              )}
            </button>
          </li>
        ))}
      </ul>
      {total > PAGE_SIZE ? (
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Précédent</Button>
          <span className="text-sm text-muted-foreground">Page {page + 1} / {pages}</span>
          <Button variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Suivant</Button>
        </div>
      ) : null}
      <Dialog open={open !== null} onOpenChange={(next) => (next ? null : setOpen(null))}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          {open ? <StudentDetail student={open} groups={groups} missions={missions} programs={programs} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-3xl font-bold tabular-nums">{value ?? "…"}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

function Bar({ label, done, total, unit }: { label: string; done: number; total: number; unit: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">{done}/{total} {unit} · {percent(done, total)}%</span>
      </div>
      <Progress value={percent(done, total)} className="mt-1 h-2" />
    </div>
  );
}

const MODES: Record<string, string> = { sponsor: "Prise en charge", blocked: "Compte bloqué" };
const VISAS: Record<string, string> = { prep: "Préparation aux études", study: "Études universitaires" };

function StudentDetail({ student, groups, missions, programs }: Omit<Props, "adminId"> & { student: Student }) {
  const toolDocs = useQuery({ queryKey: ["admin", "tool-documents", student.id], queryFn: () => fetchToolDocuments(student.id) });
  const form = asRecord(student.dossier?.form_data);
  const parcours = asRecord(student.dossier?.parcours);
  const ticks = asRecord(parcours["ticks"]);
  const files = asRecord(parcours["files"]) as Record<string, FileMeta>;
  const picked = Array.isArray(parcours["picked"]) ? (parcours["picked"] as string[]) : [];
  const text = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : "");

  const download = async (docId: string, meta: FileMeta) => {
    try {
      const blob = await downloadDocument(student.id, docId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = meta.name ?? `${docId}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      toast.error("Ce fichier n’a pas pu être téléchargé.");
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{student.display_name || "Sans nom"}</DialogTitle>
        <DialogDescription>
          {student.email} · inscrit le {day(student.created_at)}
          {student.dossier ? ` · dossier mis à jour le ${day(student.dossier.updated_at)}` : ""}
        </DialogDescription>
      </DialogHeader>
      <section className="space-y-3">
        <h3 className="font-semibold">CV et lettres de motivation</h3>
        {toolDocs.isPending ? <p role="status">Chargement des documents rédigés…</p> : null}
        {toolDocs.isError ? <div><p role="alert">Impossible de charger ces documents.</p><Button variant="outline" onClick={() => void toolDocs.refetch()}>Réessayer</Button></div> : null}
        {toolDocs.data?.length === 0 ? <p className="text-sm text-muted-foreground">Aucun CV ni lettre enregistré.</p> : null}
        {toolDocs.data?.map((doc) => (
          <details key={doc.kind} className="rounded-lg border border-border p-3">
            <summary className="cursor-pointer font-medium">{doc.kind === "cv" ? "CV · Lebenslauf" : "Lettre de motivation"} · {day(doc.updated_at)}</summary>
            <p className="my-2 text-xs text-muted-foreground">Dernière version enregistrée par l’étudiant · à relire avant envoi.</p>
            <iframe title={doc.kind === "cv" ? "CV de l’étudiant" : "Lettre de l’étudiant"} sandbox="" srcDoc={documentPreview(doc.html)} className="h-[600px] w-full rounded border border-border bg-white" />
            <details className="mt-2 text-sm"><summary className="cursor-pointer">Lire le texte</summary><p className="mt-2 whitespace-pre-wrap break-words">{doc.body_text}</p></details>
          </details>
        ))}
      </section>
      <StudentJourneyPanel userId={student.id} />
      {!student.dossier ? (
        <p className="text-sm text-muted-foreground">Cet étudiant n’a pas encore commencé son dossier.</p>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <Bar label="Formulaire" done={student.dossier.sections_done} total={student.dossier.sections_total} unit="sections" />
            <Bar label="Mon parcours" done={student.dossier.missions_done} total={student.dossier.missions_total} unit="missions" />
          </div>
          <section>
            <h3 className="font-semibold">Formulaire</h3>
            {groups ? (
              groups.map((group) => {
                const filled = group.fields.filter((field) => field[2] !== "file" && text(form[field[0]]));
                return (
                  <div key={group.title} className="mt-3">
                    <h4 className="text-sm font-semibold text-muted-foreground">{group.title}</h4>
                    {filled.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Rien de renseigné.</p>
                    ) : (
                      <dl className="mt-1 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                        {filled.map((field) => (
                          <div key={field[0]} className="min-w-0">
                            <dt className="text-muted-foreground">{field[1]}</dt>
                            <dd className="break-words font-medium">{text(form[field[0]])}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-muted-foreground">Chargement des libellés du formulaire…</p>
            )}
          </section>
          <section>
            <h3 className="font-semibold">Mon parcours</h3>
            <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
              <div><dt className="text-muted-foreground">Financement</dt><dd className="font-medium">{MODES[text(parcours["mode"])] ?? "Non choisi"}</dd></div>
              <div><dt className="text-muted-foreground">Type de visa</dt><dd className="font-medium">{VISAS[text(parcours["visaType"])] ?? "Non choisi"}</dd></div>
              {text(parcours["course"]) ? <div><dt className="text-muted-foreground">Début du cours</dt><dd className="font-medium">{text(parcours["course"])}</dd></div> : null}
              {text(parcours["arrive"]) ? <div><dt className="text-muted-foreground">Arrivée prévue</dt><dd className="font-medium">{text(parcours["arrive"])}</dd></div> : null}
            </dl>
            {missions ? (
              <ul className="mt-3 space-y-1 text-sm">
                {missions.map((mission) => {
                  const checked = mission.tasks.filter((_, index) => ticks[`${mission.id}:${index}`]).length;
                  return (
                    <li key={mission.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                      <span className="truncate">{mission.title}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{checked}/{mission.tasks.length} tâches</span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
          {picked.length > 0 ? (
            <section>
              <h3 className="font-semibold">Choix universitaires</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {picked.map((key) => {
                  const program = programs?.find((entry) => entry.key === key)?.item;
                  return <li key={key}>{program ? `${text(program["prog"])} — ${text(program["uni"])}` : "Formation retirée du catalogue"}</li>;
                })}
              </ul>
            </section>
          ) : null}
          <section>
            <h3 className="font-semibold">Documents</h3>
            {Object.keys(files).length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">Aucun document ajouté.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {Object.entries(files).map(([docId, meta]) => (
                  <li key={docId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border p-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{meta.title ?? docId}</p>
                      <p className="truncate text-muted-foreground">
                        {meta.name} · {meta.valid ? "type de document reconnu" : "à vérifier"}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" className="shrink-0" onClick={() => void download(docId, meta)}>
                      <Download className="size-4" aria-hidden />
                      Télécharger
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
