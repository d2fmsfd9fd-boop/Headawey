import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, FileText, GraduationCap, Languages, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { SIGNED_IN_HOME } from "@/lib/navigation";
import brandLogo from "@/assets/headaway-circle-logo.png.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Headaway — Votre projet d’études en Allemagne" },
      { name: "description", content: "Préparez votre projet d’études en Allemagne : profil, parcours, universités, écoles de langue et outils étudiants." },
      { property: "og:title", content: "Headaway — Espace étudiant" },
      { property: "og:description", content: "Votre parcours étudiant de la Tunisie vers l’Allemagne." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, loading, signOut } = useAuth();
  const destination = user ? SIGNED_IN_HOME : "/auth";
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-6 sm:px-10">
        <Link to="/" className="inline-flex shrink-0 items-center gap-2 text-xl font-bold tracking-tight text-primary sm:text-2xl">
          <img src={brandLogo.url} alt="Headaway" width={44} height={44} fetchPriority="high" className="size-11 shrink-0 rounded-xl object-contain" />
          <span>Headaway<span className="text-muted-foreground">.</span></span>
        </Link>
        <div className="flex items-center gap-3">
          {user ? <button className="text-xs text-muted-foreground underline-offset-4 hover:underline sm:text-sm" onClick={() => void signOut()}>Se déconnecter</button> : null}
          <Button asChild variant="outline" disabled={loading}>
            <Link to={destination}>{user ? "Mon espace" : "Connexion"}</Link>
          </Button>
        </div>
      </header>
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-16 pt-12 sm:px-10 sm:pt-20 lg:grid-cols-[1.2fr_1fr] lg:gap-16 lg:pb-24">
          <div>
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium tracking-wide text-primary"><span className="size-2 rounded-full bg-primary" />DE LA TUNISIE À L’ALLEMAGNE</p>
            <h1 className="max-w-2xl text-5xl font-semibold leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl">Votre avenir en Allemagne commence <span className="text-primary">ici.</span></h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-muted-foreground sm:text-lg">Un projet d’études, beaucoup de questions. Headaway vous aide à organiser votre profil, explorer les formations et préparer votre dossier, étape par étape.</p>
            <Button asChild size="lg" className="mt-8 h-12 rounded-full px-7">
              <Link to={destination}>{user ? "Accéder à mon formulaire" : "Commencer mon projet"}<ArrowRight className="size-4" /></Link>
            </Button>
            <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 shrink-0" />Un compte personnel, un e-mail vérifié, votre espace étudiant.</p>
          </div>
          <div className="relative rounded-[2rem] border border-border bg-secondary/40 p-5 sm:p-8">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
              <div className="mb-7 flex items-start justify-between gap-3"><div><p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Votre prochaine étape</p><h2 className="mt-2 text-2xl font-semibold tracking-tight">Un projet bien préparé.</h2></div><GraduationCap className="size-8 shrink-0 text-primary" /></div>
              <div className="space-y-3">
                {["Compléter mon profil", "Explorer les universités", "Trouver une école de langue", "Préparer mes documents"].map((label, index) => <div key={label} className="flex items-center gap-3 rounded-xl bg-background p-4"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">0{index + 1}</span><span className="text-sm font-medium">{label}</span></div>)}
              </div>
              <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><Check className="size-4 text-primary" />Tout commence par votre formulaire.</p>
            </div>
          </div>
        </section>
        <section className="border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-6 py-14 sm:px-10">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Un espace, plusieurs possibilités</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">Les outils pour avancer.</h2>
            <div className="mt-8 grid gap-8 sm:grid-cols-3">
              {[{ icon: GraduationCap, title: "Universités & formations", text: "Explorez les Bachelors et Masters et trouvez des pistes adaptées à votre parcours." }, { icon: Languages, title: "Écoles de langue", text: "Découvrez les écoles de langue pour préparer votre apprentissage de l’allemand." }, { icon: FileText, title: "Profil & documents", text: "Complétez votre formulaire et retrouvez les outils CV, lettre de motivation et dossier." }].map(({ icon: Icon, title, text }) => <article key={title}><Icon className="mb-4 size-6 text-primary" /><h3 className="text-lg font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p></article>)}
            </div>
          </div>
        </section>
        <section className="mx-auto max-w-6xl px-6 py-14 sm:px-10">
          <div className="flex flex-col justify-between gap-6 rounded-2xl bg-primary p-8 text-primary-foreground sm:flex-row sm:items-center"><div><h2 className="text-2xl font-semibold tracking-tight">Prêt à faire le premier pas ?</h2><p className="mt-2 text-sm text-primary-foreground/80">Connectez-vous, puis complétez votre formulaire.</p></div><Button asChild variant="secondary" className="shrink-0 rounded-full"><Link to={destination}>{user ? "Ouvrir mon formulaire" : "Se connecter"}<ArrowRight className="size-4" /></Link></Button></div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-col justify-between gap-2 px-6 pb-8 text-xs text-muted-foreground sm:flex-row sm:px-10"><span>Headaway — Votre parcours étudiant.</span><span>Un outil de préparation, pas un service officiel de visa.</span></footer>
    </div>
  );
}
