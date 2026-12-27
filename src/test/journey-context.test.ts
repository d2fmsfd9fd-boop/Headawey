import { describe, expect, it } from "vitest";
import { buildJourneyInstructions, mergeTaskProgress, validateJourneyPlan } from "@/lib/journey-context";
import { validateMissionPdf } from "@/lib/mission-documents";

const mission = { id: "m01", templateIds: ["m01"], title: "Analyse du profil", summary: "Compléter les informations nécessaires", reason: "Projet à préciser", dependencies: [], tasks: [{ id: "degree", title: "Préciser le diplôme visé" }] };
describe("personalized mission rules", () => {
  it("allows skipping, combining and adding reference missions without requiring all 16", () => {
    expect(validateJourneyPlan({ introduction: "Bonjour", missions: [{ ...mission, templateIds: ["m01", "m07"] }, { ...mission, id: "housing-extra", templateIds: [] }] }, ["m01", "m07", "m02"]).missions).toHaveLength(2);
  });
  it("rejects invalid dependencies and cyclic sequences", () => {
    expect(() => validateJourneyPlan({ introduction: "Bonjour", missions: [{ ...mission, dependencies: ["missing"] }] }, ["m01"])).toThrow("Unknown dependency");
    expect(() => validateJourneyPlan({ introduction: "Bonjour", missions: [{ ...mission, dependencies: ["m01"] }] }, ["m01"])).toThrow("Cyclic dependencies");
  });
  it("preserves checked tasks but never transfers completion to a changed task", () => {
    expect(mergeTaskProgress([{ id: "one", title: "Traduire le bac" }, { id: "two", title: "Nouvelle exigence" }], [{ id: "one", title: "Traduire le bac", done: true }, { id: "two", title: "Ancienne exigence", done: true }])).toEqual([{ id: "one", title: "Traduire le bac", done: true }, { id: "two", title: "Nouvelle exigence", done: false }]);
  });
  it("uses existing student information before questions and avoids irrelevant language and financing requirements", () => {
    const prompt = buildJourneyInstructions([], "Nour · Master en anglais · garant accepté", [], mission);
    expect(prompt).toContain("Nour · Master en anglais · garant accepté");
    expect(prompt).toContain("Ne repose pas une question déjà résolue");
    expect(prompt).toContain("Ne demande pas d'allemand pour un cursus qui n'en exige pas");
    expect(prompt).toContain("Ne demande pas de compte bloqué si un financement alternatif suffisant est officiellement accepté");
    expect(prompt).toContain("sans source officielle actuelle");
    expect(prompt).toContain("Les partenaires commerciaux ne passent jamais avant les besoins");
    expect(prompt).toContain("Ne demande jamais mots de passe");
  });
  it("does not treat a missing Anabin entry as a refusal", () => {
    expect(buildJourneyInstructions([], "", [])).toContain("Une absence dans Anabin n'est pas un refus");
  });
  it("accepts only nonempty PDFs within the private storage size limit", () => {
    expect(() => validateMissionPdf({ size: 100, type: "application/pdf", name: "bac.pdf" }, "%PDF-")).not.toThrow();
    expect(() => validateMissionPdf({ size: 16 * 1024 * 1024, type: "application/pdf", name: "bac.pdf" }, "%PDF-")).toThrow("15 Mo");
    expect(() => validateMissionPdf({ size: 100, type: "application/pdf", name: "fake.pdf" }, "hello")).toThrow("PDF valide");
  });
});