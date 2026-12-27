import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, validateEmail, validateName, validatePassword } from "@/lib/auth-rules";
import { SIGNED_IN_HOME } from "@/lib/navigation";
import { originalHtmlQuery } from "@/lib/site-content";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Connexion — Headaway" },
      { name: "description", content: "Connectez-vous ou créez votre compte Headaway." },
      { property: "og:title", content: "Connexion — Headaway" },
      { property: "og:description", content: "Connectez-vous ou créez votre compte Headaway." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

const titles: Record<Mode, string> = {
  signin: "Connexion",
  signup: "Créer un compte",
  forgot: "Mot de passe oublié",
};

function AuthPage() {
  const { user, loading, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // The form is a large download: it starts for a visitor who already has a session, so it is
  // ready when they open the workspace. The sign-in page itself never hands the file out.
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) void queryClient.prefetchQuery(originalHtmlQuery);
    });
    return () => {
      active = false;
    };
  }, [queryClient]);
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const cleanEmail = email.trim();
    const problem =
      validateEmail(cleanEmail) ??
      (mode === "signup" ? validateName(name) : null) ??
      (mode === "signup" ? validatePassword(password) : null) ??
      (mode === "signin" && !password ? "Entrez votre mot de passe." : null);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInError) {
          if (signInError.message.toLowerCase().includes("email not confirmed"))
            setPendingEmail(cleanEmail);
          setError(authErrorMessage(signInError.message));
          return;
        }
        await navigate({ to: SIGNED_IN_HOME });
      } else if (mode === "signup") {
        const { error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name.trim() },
          },
        });
        if (signUpError) {
          setError(authErrorMessage(signUpError.message));
          return;
        }
        setPendingEmail(cleanEmail);
        setPassword("");
      } else {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetError) {
          setError(authErrorMessage(resetError.message));
          return;
        }
        setNotice("Si un compte existe avec cet e-mail, un lien de réinitialisation vient d’être envoyé.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (!pendingEmail) return;
    setBusy(true);
    setError(null);
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: pendingEmail,
      options: { emailRedirectTo: window.location.origin },
    });
    setBusy(false);
    if (resendError) setError(authErrorMessage(resendError.message));
    else setNotice("E-mail de confirmation renvoyé.");
  }

  let body;
  if (loading) {
    body = <p role="status" className="text-sm text-muted-foreground">Chargement…</p>;
  } else if (user) {
    body = (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Vous êtes connecté</h1>
        <p className="truncate text-sm text-muted-foreground">{user.email}</p>
        <div className="flex flex-col gap-2">
          <Button asChild>
            <Link to={SIGNED_IN_HOME}>Accéder à mon formulaire</Link>
          </Button>
          {isAdmin ? (
            <Button asChild variant="secondary">
              <Link to="/admin">Administration</Link>
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => void signOut()}>
            Se déconnecter
          </Button>
        </div>
      </div>
    );
  } else if (pendingEmail && mode !== "forgot" && !error?.includes("incorrect")) {
    body = (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Vérifiez votre e-mail</h1>
        <p className="text-sm text-muted-foreground">
          Un lien de confirmation a été envoyé à{" "}
          <span className="font-semibold break-all text-foreground">{pendingEmail}</span>. Ouvrez-le
          pour activer votre compte, puis connectez-vous.
        </p>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {notice ? <p role="status" className="text-sm text-primary">{notice}</p> : null}
        <div className="flex flex-col gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => void resendConfirmation()}>
            Renvoyer l’e-mail
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setPendingEmail(null);
              switchMode("signin");
            }}
          >
            Retour à la connexion
          </Button>
        </div>
      </div>
    );
  } else {
    body = (
      <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <h1 className="text-2xl font-bold tracking-tight">{titles[mode]}</h1>
        {mode === "signup" ? (
          <div className="space-y-2">
            <Label htmlFor="name">Nom</Label>
            <Input
              id="name"
              autoComplete="name"
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            maxLength={255}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        {mode !== "forgot" ? (
          <div className="space-y-2">
            <Label htmlFor="password">Mot de passe</Label>
            <Input
              id="password"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              maxLength={72}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
        ) : null}
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {notice ? <p role="status" className="text-sm text-primary">{notice}</p> : null}
        <Button type="submit" className="w-full" disabled={busy}>
          {mode === "signin" ? "Se connecter" : mode === "signup" ? "Créer mon compte" : "Envoyer le lien"}
        </Button>
        <div className="flex flex-col items-start gap-2 text-sm">
          {mode === "signin" ? (
            <>
              <button type="button" className="font-medium text-primary underline-offset-4 hover:underline" onClick={() => switchMode("signup")}>
                Pas encore de compte ? Créer un compte
              </button>
              <button type="button" className="text-muted-foreground underline-offset-4 hover:underline" onClick={() => switchMode("forgot")}>
                Mot de passe oublié ?
              </button>
            </>
          ) : (
            <button type="button" className="font-medium text-primary underline-offset-4 hover:underline" onClick={() => switchMode("signin")}>
              Déjà un compte ? Se connecter
            </button>
          )}
        </div>
      </form>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-6 inline-block text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Retour à Headaway
        </Link>
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">{body}</div>
      </div>
    </main>
  );
}
