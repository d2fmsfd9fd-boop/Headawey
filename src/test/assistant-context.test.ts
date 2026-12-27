import { describe, expect, it } from "vitest";

import { buildAssistantContext, toolInstructions } from "@/lib/assistant-context";
import type { ContentRow } from "@/lib/original-site";

const dossier = {
  form: { last: "BEN ALI", first: "Nour", birth: "2003-04-12", address: "", phone: null },
  parcours: {
    course: "Informatique",
    visaType: "prep",
    ticks: { a: true, b: false, c: true },
    picked: ["0", "3"],
    files: { f1: { name: "passeport.pdf" } },
    drafts: {},
  },
  sectionsDone: 2,
  sectionsTotal: 6,
  missionsDone: 1,
  missionsTotal: 12,
};

describe("assistant context", () => {
  it("requires a single A4 page for both student documents", () => {
    expect(toolInstructions("cv")).toContain("une seule page A4");
    expect(toolInstructions("cv")).toContain("350 mots maximum");
    expect(toolInstructions("letter")).toContain("une seule page A4");
    expect(toolInstructions("letter")).toContain("300 mots maximum");
  });
  it("gives each tool its own job and output", () => {
    expect(toolInstructions("cv")).toContain("uniquement avec l'objet JSON");
    expect(toolInstructions("letter")).toContain("[Prénom], [Nom], [Adresse]");
    expect(toolInstructions("analyse")).toContain("Points forts");
    expect(toolInstructions("analyse")).toContain("Prochaines actions");
  });

  it("adds the dossier only when it is given", () => {
    expect(toolInstructions("analyse", "DOSSIER DE L'ÉTUDIANT")).toContain("DOSSIER DE L'ÉTUDIANT");
    expect(toolInstructions("letter")).not.toContain("DOSSIER DE L'ÉTUDIANT");
  });

  it("sends the student's own answers and progress to the model", () => {
    const context = buildAssistantContext(dossier, []);
    expect(context).toContain("BEN ALI");
    expect(context).toContain("Nour");
    expect(context).toContain("Informatique");
    expect(context).toContain("Sections du formulaire terminées : 2/6");
    expect(context).toContain("Tâches de « Mon parcours » terminées : 1/12");
    expect(context).toContain("tâches cochées : 2/3");
    expect(context).toContain("passeport.pdf");
    expect(context).toContain("universités choisies : 0, 3");
  });

  it("drops empty answers instead of sending them as responses", () => {
    const context = buildAssistantContext(dossier, []);
    expect(context).not.toContain("- address :");
    expect(context).not.toContain("- phone :");
    expect(context).not.toContain("- drafts :");
  });

  it("says so when nothing has been saved yet", () => {
    expect(buildAssistantContext(null, [])).toContain("aucune réponse enregistrée");
  });

  it("includes the universities and schools the admin personalises", () => {
    const rows: ContentRow[] = [
      { kind: "university", item_key: "0", removed: false, data: { name: "TH Augsburg", city: "Augsburg" } },
      { kind: "school", item_key: "1", removed: true, data: { name: "Supprimée" } },
      { kind: "form", item_key: "groups", removed: false, data: { name: "Pas une université" } },
    ];
    const context = buildAssistantContext(null, rows);
    expect(context).toContain("université : TH Augsburg — Augsburg");
    expect(context).not.toContain("Supprimée");
    expect(context).not.toContain("Pas une université");
  });
});
