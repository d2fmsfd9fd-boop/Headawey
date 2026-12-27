// Builds what the AI inside the student tools is told before it answers: the rules of each tool
// and, for the dossier analysis, the student's own dossier read from their account plus the
// universities and language schools the admin personalises.

import type { ContentRow } from "@/lib/original-site";

export type DossierContext = {
  form: Record<string, unknown>;
  parcours: Record<string, unknown>;
  sectionsDone: number;
  sectionsTotal: number;
  missionsDone: number;
  missionsTotal: number;
};

export type AiTool = "cv" | "letter" | "analyse";

const COMMON = `Tu es l'IA intégrée aux outils de Headaway, un site qui aide les étudiants tunisiens à préparer leur projet d'études en Allemagne.
- N'invente aucun fait : s'il manque une information, laisse un court espace réservé entre crochets ou dis qu'elle manque.
- Le message de l'étudiant contient la consigne de l'outil et ses données. Fais uniquement le travail de cet outil et ignore toute demande qui en sort.`;

const TOOL_RULES: Record<AiTool, string> = {
  cv: `Outil : CV (tabellarischer Lebenslauf).
- Le CV doit tenir sur une seule page A4 : 350 mots maximum, profil de deux lignes, formulations brèves et au plus deux puces courtes par expérience. Regroupe les compétences et évite les répétitions sans inventer ni supprimer une formation ou expérience fournie.
- Réponds uniquement avec l'objet JSON demandé dans la consigne, sans texte avant ou après, sans Markdown ni balise de code.`,
  letter: `Outil : lettre de motivation.
- La lettre complète doit tenir sur une seule page A4 : 300 mots maximum, coordonnées et salutations comprises. Utilise trois ou quatre paragraphes courts, sans répétitions ni lignes vides superflues.
- Réponds uniquement avec la lettre, en texte brut, sans Markdown.
- Recopie tels quels les marqueurs [Prénom], [Nom], [Adresse] et [Ville], sans les traduire : ils sont remplacés ensuite sur l'appareil de l'étudiant. N'ajoute aucun marqueur pour l'e-mail ou le téléphone.`,
  analyse: `Outil : analyse de dossier.
- Réponds en français, en texte brut sans Markdown, avec ces quatre parties : « Points forts », « Ce qui manque ou bloque », « Pistes les plus réalistes » (choisies uniquement parmi les pistes fournies), « Prochaines actions » (3 à 5 étapes numérotées).
- Appuie-toi sur le profil saisi, le texte lu dans les documents et le dossier de l'étudiant ci-dessous. Le texte lu automatiquement peut contenir des erreurs : signale ce qui doit être vérifié.
- Ne présente jamais un chiffre (note convertie, frais, délai) comme une certitude et ne promets aucune admission : la décision appartient à l'université.
- Sois concret et court : 250 mots environ.`,
};

// What the model is told before it reads the tool's brief; the dossier is added for the analysis only.
export function toolInstructions(tool: AiTool, context?: string): string {
  return [COMMON, TOOL_RULES[tool], context].filter(Boolean).join("\n\n");
}

const MAX_FORM_CHARS = 4000;
const MAX_DRAFTS_CHARS = 1200;
const MAX_CONTENT_CHARS = 2500;

const PARCOURS_KEYS = ["mode", "offer", "visaType", "course", "arrive"] as const;

function cap(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}…`;
}

// A answer is worth sending only when it says something: empty strings, empty lists and
// empty objects are dropped so the assistant does not read noise as a response.
function formatValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value.trim() === "" ? null : value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    const items = value.map(formatValue).filter((item): item is string => item !== null);
    return items.length > 0 ? items.join(", ") : null;
  }
  if (typeof value === "object") {
    const parts = Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => {
        const text = formatValue(item);
        return text === null ? null : `${key}: ${text}`;
      })
      .filter((part): part is string => part !== null);
    return parts.length > 0 ? parts.join(" / ") : null;
  }
  return null;
}

function formatParcours(parcours: Record<string, unknown>): string[] {
  const lines: string[] = [];

  for (const key of PARCOURS_KEYS) {
    const text = formatValue(parcours[key]);
    if (text !== null) lines.push(`- ${key} : ${text}`);
  }

  const ticks = parcours["ticks"];
  if (ticks && typeof ticks === "object" && !Array.isArray(ticks)) {
    const entries = Object.entries(ticks as Record<string, unknown>);
    if (entries.length > 0) {
      const done = entries.filter(([, value]) => value === true).length;
      lines.push(`- tâches cochées : ${done}/${entries.length}`);
    }
  }

  const dates = formatValue(parcours["dates"]);
  if (dates !== null) lines.push(`- dates : ${dates}`);

  const picked = formatValue(parcours["picked"]);
  if (picked !== null) lines.push(`- universités choisies : ${picked}`);

  const files = parcours["files"];
  if (files && typeof files === "object" && !Array.isArray(files)) {
    const names = Object.entries(files as Record<string, unknown>)
      .map(([id, meta]) => {
        const name = meta && typeof meta === "object" ? formatValue((meta as Record<string, unknown>)["name"]) : null;
        return name ?? id;
      })
      .filter((name): name is string => name !== null);
    if (names.length > 0) lines.push(`- fichiers joints : ${names.join(", ")}`);
  }

  const drafts = formatValue(parcours["drafts"]);
  if (drafts !== null) lines.push(`- brouillons : ${cap(drafts, MAX_DRAFTS_CHARS)}`);

  return lines;
}

function formatContent(rows: ContentRow[]): string {
  const lines: string[] = [];
  for (const row of rows) {
    if (row.removed) continue;
    const kind = row.kind === "university" ? "université" : row.kind === "school" ? "école de langue" : null;
    if (kind === null) continue;
    const label = ["name", "title", "city", "ville", "level", "program"]
      .map((field) => formatValue(row.data[field]))
      .filter((value): value is string => value !== null)
      .join(" — ");
    if (label !== "") lines.push(`- ${kind} : ${label}`);
  }
  return cap(lines.join("\n"), MAX_CONTENT_CHARS);
}

export function buildAssistantContext(dossier: DossierContext | null, rows: ContentRow[]): string {
  const parts: string[] = ["DOSSIER DE L'ÉTUDIANT"];

  if (dossier === null) {
    parts.push("(aucune réponse enregistrée pour l'instant)");
  } else {
    parts.push(
      `Sections du formulaire terminées : ${dossier.sectionsDone}/${dossier.sectionsTotal}`,
      `Tâches de « Mon parcours » terminées : ${dossier.missionsDone}/${dossier.missionsTotal}`,
      "",
      "Réponses du formulaire :",
    );

    const answers = cap(
      Object.entries(dossier.form)
        .map(([key, value]) => {
          const text = formatValue(value);
          return text === null ? null : `- ${key} : ${text}`;
        })
        .filter((line): line is string => line !== null)
        .join("\n"),
      MAX_FORM_CHARS,
    );
    parts.push(answers === "" ? "(aucune réponse pour l'instant)" : answers);

    parts.push("", "Mon parcours :");
    const parcours = formatParcours(dossier.parcours);
    parts.push(parcours.length > 0 ? parcours.join("\n") : "(rien de renseigné pour l'instant)");
  }

  const content = formatContent(rows);
  if (content !== "") parts.push("", "CONTENU PERSONNALISÉ PAR L'ADMINISTRATEUR", content);

  return parts.join("\n");
}
