import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, validatePassword } from "@/lib/auth-rules";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nouveau mot de passe — Headaway" },
      { name: "description", content: "Choisissez un nouveau mot de passe pour votre compte Headaway." },
      { property: "og:title", content: "Nouveau mot de passe — Headaway" },
      { property: "og:description", content: "Choisissez un nouveau mot de passe pour votre compte Headaway." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem =
      validatePassword(password) ??
      (password !== confirm ? "Les deux mots de passe ne correspondent pas." : null);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(authErrorMessage(updateError.message));
      return;
    }
    await navigate({ to: "/", replace: true });
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-sm">
        {loading ? (
          <p role="status" className="text-sm text-muted-foreground">Chargement…</p>
        ) : user ? (
          <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)} noValidate>
            <h1 className="text-2xl font-bold tracking-tight">Nouveau mot de passe</h1>
            <div className="space-y-2">
              <Label htmlFor="new-password">Nouveau mot de passe</Label>
              <Input id="new-password" type="password" autoComplete="new-password" maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirmer le mot de passe</Label>
              <Input id="confirm-password" type="password" autoComplete="new-password" maxLength={72} value={confirm} onChange={(event) => setConfirm(event.target.value)} />
            </div>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <Button type="submit" className="w-full" disabled={busy}>
              Enregistrer
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold tracking-tight">Lien invalide ou expiré</h1>
            <p className="text-sm text-muted-foreground">
              Demandez un nouveau lien depuis la page de connexion.
            </p>
            <Button asChild className="w-full">
              <Link to="/auth">Aller à la connexion</Link>
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
