import { describe, expect, it } from "vitest";
import { documentPreview, toolDocumentSchema } from "@/lib/tool-documents";
import { TOOL_AI_SCRIPT } from "@/lib/tool-ai-script";

describe("documents sent to the admin", () => {
  it.each(["cv", "letter"])("exports a long %s on one page without dropping its ending", (kind) => {
    const output: { pages: number; texts: { text: string; y: number }[] }[] = [];
    class Doc {
      pages = 1;
      texts: { text: string; y: number }[] = [];
      add() { this.pages++; }
      width(text: string) { return text.length; }
      wrap(text: string) { return [text]; }
      text(_x: number, y: number, text: string) { this.texts.push({ text, y }); }
      line() {}
      image() {}
      blob() { const result = { pages: this.pages, texts: this.texts }; output.push(result); return result; }
    }
    document.body.innerHTML = '<input id="' + (kind === "cv" ? "cvlang" : "llang") + '"><textarea id="out"></textarea><details class="hw-note"><summary>AI</summary><p>Help</p><p id="aidStatus"></p></details>' +
      '<div id="sheet"><div class="cv-h"><h1>Ahmed</h1><div class="cv-contact">Contact</div></div><div class="cv-s"><h2>Experience</h2><div class="cv-r"><div>2026</div><div><b>Engineer</b><ul>' +
      Array.from({ length: 100 }, (_, i) => '<li>Detail ' + i + '</li>').join('') + '<li>Ending preserved</li></ul></div></div></div></div>';
    // jsdom has no layout-backed innerText; supply the browser's text for this fixture.
    document.querySelectorAll("#sheet, #sheet *").forEach((node) => {
      Object.defineProperty(node, "innerText", { get: () => node.textContent ?? "" });
    });
    const engine = { Doc };
    const runtime = new Function("parent", "document", "displayDraft", "render", "MiniPDF", "cvPDF", "letterPDF", TOOL_AI_SCRIPT + '\nreturn ' + (kind === "cv" ? "cvPDF" : "letterPDF") + ';');
    const originalLetter = () => {
      const d = new engine.Doc();
      for (let i = 0; i < 100; i++) { d.text(25, 24 + i * 5, "Detail " + i); }
      d.add(); d.text(25, 24, "Ending preserved"); return d.blob();
    };
    const exportDocument = runtime({ __hwAi: () => Promise.resolve("") }, document, () => {}, () => {}, engine, () => {}, originalLetter) as () => void;
    exportDocument();
    const result = output.at(-1);
    expect(result?.pages).toBe(1);
    expect(result?.texts.some((item) => item.text.includes("Ending preserved"))).toBe(true);
    expect(Math.max(...(result?.texts.map((item) => item.y) ?? []))).toBeLessThanOrEqual(281);
    expect(engine.Doc).toBe(Doc);
    document.body.innerHTML = "";
  });
  it("accepts CVs and letters but not dossier analysis as a document", () => {
    const document = { html: "<p>Ahmed</p>", body_text: "Ahmed" };
    expect(toolDocumentSchema.safeParse({ ...document, kind: "cv" }).success).toBe(true);
    expect(toolDocumentSchema.safeParse({ ...document, kind: "letter" }).success).toBe(true);
    expect(toolDocumentSchema.safeParse({ ...document, kind: "analyse" }).success).toBe(false);
  });
  it("does not save an empty document", () => {
    expect(toolDocumentSchema.safeParse({ kind: "cv", html: "<p></p>", body_text: "  " }).success).toBe(false);
  });
  it("blocks remote resources and scripts in stored previews", () => {
    const html = documentPreview('<script>alert(1)</script><p>CV</p>');
    expect(html.indexOf('default-src')).toBeLessThan(html.indexOf('<script>'));
    expect(html).toContain("default-src 'none'; style-src 'unsafe-inline'");
  });
  it("sends a rendered letter automatically and sends subsequent edits on save", async () => {
    const saved: unknown[] = [];
    document.body.innerHTML = '<input id="llang"><textarea id="out"></textarea><details class="hw-note"><summary>AI</summary><p>Help</p><p id="aidStatus"></p></details>';
    const host = { __hwAi: () => Promise.resolve(""), __hwSaveDocument: (input: unknown) => { saved.push(input); return Promise.resolve(); } };
    const runtime = new Function("parent", "document", "displayDraft", TOOL_AI_SCRIPT + '\nreturn displayDraft;');
    const display = runtime(host, document, (text: string) => { (document.getElementById("out") as HTMLTextAreaElement).value = text; }) as (text: string) => void;
    display("Ahmed · première lettre");
    await Promise.resolve();
    expect(saved[0]).toMatchObject({ kind: "letter", body_text: "Ahmed · première lettre" });
    const out = document.getElementById("out") as HTMLTextAreaElement;
    out.value = "Ahmed · lettre corrigée";
    out.dispatchEvent(new Event("input"));
    expect(document.getElementById("hwSaveStatus")?.textContent).toContain("Modifications non enregistrées");
    await Promise.resolve();
    await Promise.resolve();
    const save = Array.from(document.querySelectorAll("button")).find((button) => button.textContent === "Enregistrer pour l’administrateur");
    expect(save?.disabled).toBe(false);
    save?.click();
    await Promise.resolve();
    expect(saved[1]).toMatchObject({ kind: "letter", body_text: "Ahmed · lettre corrigée" });
    document.body.innerHTML = "";
  });
});