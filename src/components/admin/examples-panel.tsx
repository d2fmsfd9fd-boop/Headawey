import { documentPreview } from "@/lib/tool-documents";

const pageStyle = `<style>
*{box-sizing:border-box}body{margin:0;color:#454545;font-family:Arial,sans-serif}
.page{width:100%;aspect-ratio:210/297;background:white;font-size:min(1.8vw,14px);line-height:1.4}
.identity{position:relative;background:#064f7e;color:white;padding:8% 4% 4%}.identity h1{margin:0 0 3%;font-size:2em;color:white}.europass{position:absolute;right:4%;top:3%;font-size:1.65em}.contact{border-top:1px solid #539ec3;padding-top:2%;font-size:.9em}
.content{padding:1% 5% 5% 7%}section{position:relative;margin-top:4%}section:before{content:"";position:absolute;left:-4%;top:.6em;width:.55em;height:.55em;border-radius:50%;background:#529fc4}h2{font-size:1.1em;color:#111;margin:0 0 2%;padding-bottom:1%;border-bottom:1px solid #529fc4}p{margin:1% 0 2%}ul{padding-left:1.2em;margin:1% 0 2%}.period{font-size:.9em;color:#666}.letter{padding:8%;color:#222}.letter header{margin-bottom:7%}.letter h1{font-size:1.05em;margin:7% 0 5%}.letter p{margin:0 0 4%}.notice{font-size:.8em;color:#777;margin-top:5%}
@media print{@page{size:A4;margin:0}.page{width:210mm;height:297mm;font-size:14px;break-after:avoid}}
</style>`;

const cvHtml = pageStyle + `<article class="page" aria-label="Exemple de CV Europass">
<header class="identity"><div class="europass">europass</div><h1>Ahmed Ben Salah</h1><div class="contact"><b>Adresse :</b> Sfax, Tunisie · <b>E-mail :</b> ahmed.demo@example.com<br><b>Nationalité :</b> tunisienne · <b>Date de naissance :</b> 14.03.2005</div></header>
<div class="content">
<section><h2>ÜBER MICH</h2><p>Motivierter Schulabsolvent mit Interesse an Informatik und Softwareentwicklung. Ich möchte meine mathematischen Kenntnisse in einem Informatikstudium vertiefen und praktische Projekte im Team umsetzen.</p></section>
<section><h2>BERUFSERFAHRUNG UND PROJEKTE</h2><p><b>Schulprojekt: Website für eine Schülergruppe</b><br><span class="period">Sfax, Tunesien · 02/2025 – 05/2025</span></p><ul><li>Eine einfache Website mit HTML und CSS gestaltet.</li><li>Aufgaben im Team verteilt und die Ergebnisse präsentiert.</li></ul></section>
<section><h2>ALLGEMEINE UND BERUFLICHE BILDUNG</h2><p><b>Baccalauréat – Mathematik</b><br>Lycée de Sfax, Tunesien · <span class="period">09/2021 – 06/2025</span></p><p>Schwerpunkte: Mathematik, Informatik und Physik. Abschlussnote: 15/20.</p><p><b>Deutschkurs – Niveau B2</b><br>Sprachkurs in Sfax · <span class="period">09/2025 – 12/2026</span></p></section>
<section><h2>SPRACHKENNTNISSE</h2><p><b>Arabisch:</b> Muttersprache<br><b>Französisch:</b> B2 · <b>Deutsch:</b> B2 · <b>Englisch:</b> B1</p></section>
<section><h2>DIGITALE KOMPETENZEN</h2><p>HTML und CSS · Python-Grundlagen · Textverarbeitung und Tabellenkalkulation · Präsentationen · Zusammenarbeit im Team</p></section>
<section><h2>INTERESSEN</h2><p>Programmierung, Mathematik, Lesen und Fußball.</p></section>
<p class="notice">Exemple fictif Headaway — ne pas envoyer comme candidature réelle.</p>
</div></article>`;

const letterHtml = pageStyle + `<article class="page letter" aria-label="Exemple de lettre de motivation">
<header><b>Ahmed Ben Salah</b><br>Sfax, Tunesien<br>ahmed.demo@example.com</header>
<p>Universität Augsburg<br>Zulassungsstelle<br>Augsburg, Deutschland</p>
<p style="text-align:right">Sfax, 26. Dezember 2026</p>
<h1>Bewerbung um einen Studienplatz im Bachelorstudiengang Informatik</h1>
<p>Sehr geehrte Damen und Herren,</p>
<p>hiermit bewerbe ich mich um einen Studienplatz im Bachelorstudiengang Informatik an der Universität Augsburg. Ich möchte lernen, wie Software systematisch entwickelt wird, und meine Kenntnisse in Mathematik und Programmierung weiter ausbauen.</p>
<p>Im Juni 2025 habe ich in Sfax das tunesische Baccalauréat mit Schwerpunkt Mathematik und der Abschlussnote 15 von 20 erworben. Besonders interessiert haben mich mathematische Problemlösungen und der Informatikunterricht. Diese Fächer haben meinen Wunsch bestärkt, Informatik zu studieren.</p>
<p>In einem Schulprojekt habe ich gemeinsam mit Mitschülern eine einfache Website mit HTML und CSS erstellt. Dabei habe ich gelernt, Aufgaben zu strukturieren, Fehler schrittweise zu beheben und Ergebnisse verständlich zu präsentieren. Zusätzlich beschäftige ich mich selbstständig mit den Grundlagen von Python.</p>
<p>Ein Studium in Deutschland bietet mir die Möglichkeit, mich fachlich und persönlich weiterzuentwickeln. Ich bereite mich durch einen Deutschkurs auf diesen Schritt vor und arbeite derzeit auf Niveau B2. Vor der Bewerbung werde ich prüfen, welcher Sprachnachweis für den gewählten Studiengang erforderlich ist.</p>
<p>Ich bringe Lernbereitschaft, Ausdauer und Freude an der Zusammenarbeit mit. Mein Ziel ist es, fundierte Kenntnisse der Informatik zu erwerben und später an nützlichen digitalen Anwendungen mitzuwirken. Über die Möglichkeit, mein Studium an Ihrer Universität aufzunehmen, würde ich mich sehr freuen.</p>
<p>Mit freundlichen Grüßen<br><br>Ahmed Ben Salah</p>
<p class="notice">Exemple fictif Headaway — programme et conditions d’admission à vérifier avant toute candidature.</p>
</article>`;

export const documentExamples = [
  { kind: "cv", title: "CV · Europass", frameTitle: "Exemple de CV", html: cvHtml },
  { kind: "letter", title: "Lettre de motivation", frameTitle: "Exemple de lettre", html: letterHtml },
] as const;

export function ExamplesPanel() {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Exemples de documents</h2>
        <p className="mt-2 text-sm text-muted-foreground">Profil fictif : Ahmed Ben Salah, candidat en informatique. Chaque document est présenté sur une page A4. Ces exemples restent ici et ne comptent pas comme étudiants inscrits.</p>
      </div>
      {documentExamples.map((doc) => (
        <article key={doc.kind} className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="border-b border-border p-4">
            <h3 className="font-semibold">{doc.title}</h3>
            <p className="text-sm text-muted-foreground">Exemple fictif · Deutsch · 1 page</p>
          </div>
          <iframe title={doc.frameTitle} sandbox="" srcDoc={documentPreview(doc.html)} className="block aspect-[210/297] w-full border-0 bg-white" />
        </article>
      ))}
    </section>
  );
}