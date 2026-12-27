import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { FormPanel } from "@/components/admin/form-panel";
import { ExamplesPanel } from "@/components/admin/examples-panel";
import { MissionsPanel } from "@/components/admin/missions-panel";
import { MissionTemplatesPanel } from "@/components/admin/mission-templates-panel";
import { RecordsPanel, type RecordField } from "@/components/admin/records-panel";
import { StudentsPanel } from "@/components/admin/students-panel";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  currentGroups,
  currentMissions,
  mergeItems,
  prepareOriginalSite,
  readSiteBase,
  type CatalogRecord,
  type SiteBase,
} from "@/lib/original-site";
import { contentQuery, originalHtmlQuery } from "@/lib/site-content";

const TABS = ["etudiants", "exemples", "formulaire", "parcours", "universites", "ecoles"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab; templatesPage?: number } => {
    const tab = search["tab"];
    return {
      ...(TABS.includes(tab as Tab) ? { tab: tab as Tab } : {}),
      ...(typeof search["templatesPage"] === "number" && Number.isFinite(search["templatesPage"]) ? { templatesPage: search["templatesPage"] } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Administration — Headaway" },
      { name: "description", content: "Espace réservé à l’administrateur de Headaway." },
      { property: "og:title", content: "Administration — Headaway" },
      { property: "og:description", content: "Espace réservé à l’administrateur de Headaway." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  // Page gate only: the database rules decide what an account can actually read or change.
  beforeLoad: async ({ context }) => {
    const { data, error } = await supabase.rpc("has_role", {
      _user_id: context.user.id,
      _role: "admin",
    });
    if (error || data !== true) throw redirect({ to: "/" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(contentQuery),
  component: AdminPage,
  errorComponent: AdminError,
  notFoundComponent: () => <p className="p-6">Page introuvable.</p>,
});

function AdminError({ reset }: ErrorComponentProps) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p role="alert">Impossible de charger l’administration.</p>
      <Button className="mt-4" onClick={reset}>
        Réessayer
      </Button>
    </main>
  );
}

const UNIVERSITY_FIELDS: RecordField[] = [
  { key: "prog", label: "Formation" },
  { key: "uni", label: "Université" },
  { key: "city", label: "Ville" },
  { key: "state", label: "Région (Land)" },
  { key: "ty", label: "Niveau (Bachelor / Master)" },
  { key: "cat", label: "Catégorie" },
  { key: "lang", label: "Langue d’enseignement" },
  { key: "lvl", label: "Niveau de langue requis" },
  { key: "adm", label: "Admission" },
  { key: "fee", label: "Frais" },
  { key: "rent", label: "Rentrée", type: "long" },
  { key: "mode", label: "Candidature", type: "long" },
  { key: "open", label: "Ouverture des candidatures", type: "long" },
  { key: "dl", label: "Date limite", type: "long" },
  { key: "url", label: "Lien officiel", type: "long" },
];
const SCHOOL_FIELDS: RecordField[] = [
  { key: "city", label: "Ville" },
  { key: "name", label: "Nom de l’école" },
  { key: "state", label: "Région (Land)" },
  { key: "price", label: "Prix par mois (€)", type: "number" },
  { key: "level", label: "Niveaux proposés" },
  { key: "hours", label: "Heures par semaine", type: "number" },
  { key: "time", label: "Horaires" },
  { key: "address", label: "Adresse", type: "long" },
  { key: "url", label: "Site web", type: "long" },
  { key: "pres", label: "Locaux annoncés sur place", type: "bool" },
];
const text = (value: unknown) => (value == null ? "" : String(value));
const programTitle = (item: CatalogRecord) => text(item["prog"]);
const programSubtitle = (item: CatalogRecord) => `${text(item["uni"])} · ${text(item["city"])} · ${text(item["ty"])}`;
const schoolTitle = (item: CatalogRecord) => text(item["name"]) || `Sprachschule Aktiv ${text(item["city"])}`;
const schoolSubtitle = (item: CatalogRecord) => `${text(item["city"])} · ${text(item["state"])} · ${text(item["price"])} €`;

function AdminPage() {
  const { user, signOut } = useAuth();
  const { user: sessionUser } = Route.useRouteContext();
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: rows } = useSuspenseQuery(contentQuery);
  const [base, setBase] = useState<SiteBase | null>(null);

  const groups = useMemo(() => (base ? currentGroups(base.groups, rows) : null), [base, rows]);
  const missions = useMemo(() => (base ? currentMissions(base.missions, rows) : null), [base, rows]);
  const programs = useMemo(() => (base ? mergeItems(base.catalog, rows, "university") : null), [base, rows]);
  const schools = useMemo(() => (base ? mergeItems(base.schools, rows, "school") : null), [base, rows]);
  const editedMissions = useMemo(
    () => new Set(rows.filter((row) => row.kind === "mission" && !row.removed).map((row) => row.item_key)),
    [rows],
  );
  const formRow = rows.find((row) => row.kind === "form" && row.item_key === "groups");
  const waiting = <p role="status" className="p-6 text-center text-sm text-muted-foreground">Chargement du contenu du site…</p>;

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-3xl px-4 py-8">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <Link to="/" className="text-sm font-medium text-muted-foreground hover:text-foreground">
              ← Retour à Headaway
            </Link>
            <h1 className="mt-2 truncate text-3xl font-bold tracking-tight">Administration</h1>
            <p className="mt-1 truncate text-sm text-muted-foreground">{user?.email}</p>
          </div>
          <Button variant="outline" className="shrink-0" onClick={() => void signOut()}>
            Se déconnecter
          </Button>
        </header>

        <Tabs
          className="mt-8"
          value={tab ?? "etudiants"}
          onValueChange={(next) => void navigate({ to: ".", search: { tab: next as Tab }, replace: true })}
        >
          <div className="-mx-4 overflow-x-auto px-4">
            <TabsList>
              <TabsTrigger value="etudiants">Étudiants</TabsTrigger>
              <TabsTrigger value="exemples">Exemples</TabsTrigger>
              <TabsTrigger value="formulaire">Formulaire</TabsTrigger>
              <TabsTrigger value="parcours">Mon parcours</TabsTrigger>
              <TabsTrigger value="universites">Universités</TabsTrigger>
              <TabsTrigger value="ecoles">Écoles de langue</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="etudiants" className="mt-5">
            <StudentsPanel adminId={sessionUser.id} groups={groups} missions={missions} programs={programs} />
          </TabsContent>
          <TabsContent value="exemples" className="mt-5">
            <ExamplesPanel />
          </TabsContent>
          <TabsContent value="formulaire" className="mt-5">
            {groups ? <FormPanel key={formRow ? JSON.stringify(formRow.data) : "original"} groups={groups} edited={Boolean(formRow)} /> : waiting}
          </TabsContent>
          <TabsContent value="parcours" className="mt-5">
            <MissionTemplatesPanel />
            <details className="mt-8 rounded-xl border border-border p-4">
              <summary className="cursor-pointer font-medium">Missions du parcours d’origine</summary>
              <div className="mt-4">{missions ? <MissionsPanel missions={missions} editedIds={editedMissions} /> : waiting}</div>
            </details>
          </TabsContent>
          <TabsContent value="universites" className="mt-5">
            {programs ? (
              <RecordsPanel kind="university" items={programs} fields={UNIVERSITY_FIELDS} addLabel="Ajouter une formation" titleOf={programTitle} subtitleOf={programSubtitle} />
            ) : waiting}
          </TabsContent>
          <TabsContent value="ecoles" className="mt-5">
            {schools ? (
              <RecordsPanel kind="school" items={schools} fields={SCHOOL_FIELDS} addLabel="Ajouter une école" titleOf={schoolTitle} subtitleOf={schoolSubtitle} />
            ) : waiting}
          </TabsContent>
        </Tabs>
      </div>
      {base ? null : <SiteBaseLoader onBase={setBase} />}
    </main>
  );
}

// The original website is the single source of its own content: it is opened once, out of sight,
// to read the unedited form, missions, universities and schools.
function SiteBaseLoader({ onBase }: { onBase: (base: SiteBase) => void }) {
  const { data: source } = useQuery(originalHtmlQuery);
  const html = useMemo(
    () => (source ? prepareOriginalSite(source, { content: [], dossier: null, wantBase: true }) : null),
    [source],
  );
  if (!html) return null;
  return (
    <iframe
      className="hidden"
      aria-hidden
      tabIndex={-1}
      title="Contenu d’origine"
      srcDoc={html}
      onLoad={(event) => {
        const base = readSiteBase(event.currentTarget);
        if (base) onBase(base);
      }}
    />
  );
}
