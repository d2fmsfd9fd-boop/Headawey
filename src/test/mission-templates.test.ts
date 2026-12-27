import { describe, expect, it } from "vitest";
import { templateDraftSchema } from "@/lib/mission-templates";

describe("editable mission templates", () => {
  const draft = { id: "m01", title: "Analyse du profil", objective: "Comprendre le projet", guidance: "Utiliser les réponses existantes", dependencies: [], sort_order: 1, active: true };
  it("keeps disabled templates editable rather than losing their content", () => {
    expect(templateDraftSchema.parse({ ...draft, active: false }).guidance).toBe(draft.guidance);
  });
  it("requires the mission's objective and reference guidance", () => {
    expect(templateDraftSchema.safeParse({ ...draft, objective: " " }).success).toBe(false);
    expect(templateDraftSchema.safeParse({ ...draft, guidance: " " }).success).toBe(false);
  });
});