import { describe, expect, it } from "vitest";

import { buildRecord } from "@/components/admin/records-panel";
import { formProblem } from "@/components/admin/form-panel";
import { percent } from "@/components/admin/students-panel";
import { currentGroups, currentMissions, mergeItems, type ContentRow, type FormGroup } from "@/lib/original-site";

const row = (kind: string, item_key: string, data: Record<string, unknown>, removed = false): ContentRow => ({ kind, item_key, data, removed });
const group = (fields: FormGroup["fields"]): FormGroup => ({ title: "Profil", short: "P", icon: "user", heading: "H", desc: "D", tip: "T", fields });

describe("admin content edits", () => {
  const base = [{ uni: "A", prog: "Informatik" }, { uni: "B", prog: "Physik" }];

  it("keeps untouched entries, applies edits, hides removed ones and appends additions", () => {
    const merged = mergeItems(base, [
      row("university", "0", { prog: "Informatik (B.Sc.)" }),
      row("university", "1", {}, true),
      row("university", "n-1", { uni: "C", prog: "Chemie" }),
      row("school", "0", { city: "Berlin" }),
    ], "university");
    expect(merged.map((entry) => [entry.key, entry.state, entry.item.prog])).toEqual([
      ["0", "edited", "Informatik (B.Sc.)"],
      ["1", "removed", "Physik"],
      ["n-1", "added", "Chemie"],
    ]);
    expect(merged[0]?.item.uni).toBe("A");
  });

  it("uses the admin's form only when it covers every original section", () => {
    const original = [group([["last", "Nom", "text", 1, ""]])];
    const edited = [{ title: "Identité", fields: [["last", "Nom de famille", "text", 0, ""]] }];
    expect(currentGroups(original, [row("form", "groups", { groups: edited })])[0]?.title).toBe("Identité");
    expect(currentGroups(original, [row("form", "groups", { groups: [] })])).toBe(original);
  });

  it("edits a mission's texts without changing which mission it is", () => {
    const missions = [{ id: "auth", title: "Authentification", time: "3 jours", desc: "", tasks: ["a"] }];
    const [mission] = currentMissions(missions, [row("mission", "auth", { id: "other", title: "Légalisation", tasks: ["a", "b"] })]);
    expect(mission).toMatchObject({ id: "auth", title: "Légalisation", time: "3 jours", tasks: ["a", "b"] });
  });

  it("stores prices as numbers and keeps fields the editor does not show", () => {
    const fields = [{ key: "city", label: "Ville" }, { key: "price", label: "Prix", type: "number" as const }];
    expect(buildRecord({ city: "Bonn", kind: "visa", _k: "3" }, fields, { city: " Köln ", price: "510,5" })).toEqual({ city: "Köln", kind: "visa", price: 510.5 });
    expect(buildRecord({}, fields, { city: "Köln", price: "" })["price"]).toBeNull();
  });

  it("refuses a form field without a label or a choice list without choices", () => {
    expect(formProblem([group([["c_1", " ", "text", 0, ""]])])).toMatch(/libellé/);
    expect(formProblem([group([["c_1", "Bourse", "select", 0, []]])])).toMatch(/au moins un choix/);
    expect(formProblem([group([["c_1", "Bourse", "select", 0, ["Oui"]]])])).toBeNull();
  });

  it("shows dossier progress as a whole percentage", () => {
    expect(percent(2, 6)).toBe(33);
    expect(percent(0, 0)).toBe(0);
  });
});

describe("AI inside the tools", () => {
  it("never carries text that would end the page's script early", async () => {
    const { TOOL_AI_SCRIPT } = await import("@/lib/tool-ai-script");
    expect(TOOL_AI_SCRIPT).not.toMatch(/<\/script/i);
    expect(TOOL_AI_SCRIPT).not.toContain("`");
  });
});
