import { Link } from "@tanstack/react-router";
import { LogIn, LogOut, ShieldCheck, UserRound } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";

const pill =
  "inline-flex h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

// Floats above the preserved website so the sign-in control always follows the session.
export function AccountButton() {
  const { user, loading, isAdmin, signOut } = useAuth();
  if (loading) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50">
      {user ? (
        <DropdownMenu>
          <DropdownMenuTrigger className={pill} aria-label="Mon compte">
            <UserRound className="size-4" aria-hidden />
            Mon compte
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-60">
            <DropdownMenuLabel className="truncate font-normal text-muted-foreground">
              {user.email}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {isAdmin ? (
              <DropdownMenuItem asChild>
                <Link to="/admin">
                  <ShieldCheck className="size-4" aria-hidden />
                  Administration
                </Link>
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onSelect={() => void signOut()}>
              <LogOut className="size-4" aria-hidden />
              Se déconnecter
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Link to="/auth" className={pill}>
          <LogIn className="size-4" aria-hidden />
          Connexion
        </Link>
      )}
    </div>
  );
}
