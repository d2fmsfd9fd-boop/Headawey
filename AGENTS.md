<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Original website
- Keep the supplied self-contained Headawey website in Lovable Assets, referenced by `src/assets/headawey-original.html.asset.json` and displayed by the signed-in workspace in a full-viewport iframe, to preserve its styles, scripts and nested tools without React lifecycle interference.
- Never edit the stored asset: every change to what the site shows or keeps goes through the runtime hooks in `src/lib/original-site.ts`, inserted into the fetched HTML before it reaches the iframe, so the original stays the single source of its own content.
- Admin edits are stored as per-item overrides in `public.content_items` (originals keyed by position, additions by `n-…`) and student state in `public.student_dossiers` plus the private `dossier-documents` bucket; the admin page reads the unedited content from a hidden copy of the site rather than from extracted data files.

## Accounts
- Sign-in runs on Lovable Cloud email/password; `src/hooks/use-auth.tsx` holds the app's only auth-state subscriber in a page-wide store (no React context), so `useAuth()` works even when the preview serves an older root shell; `AuthProvider` only wires cache invalidation.
- Admin rights live in `public.user_roles` and are never granted automatically: the owner's row exists and any further admin is added by a migration, because a sign-up-time grant lets a stranger claim admin. Never grant or check admin in browser code alone.

## AI in the tools
- The tool AI stays inside the original site's tools through `src/lib/tool-ai-script.ts`; `/api/assistant` verifies the bearer token and reads the student's dossier under RLS. Keep the browser free of model keys and do not restore a floating assistant.
- Keep the prompt and dossier rendering in `src/lib/assistant-context.ts` as a pure function so the context sent to the model stays testable without a network call.

## Personalized journeys
- Keep editable mission references in `mission_templates`, personalized state in `student_journeys` and `student_missions`, and per-mission history in `mission_messages`; these have different ownership and editing rules.
- Replace only the original roadmap's fixed-list view through `journey-site-script.ts` inserted by `original-site.ts`; preserve its document and tool views. Mission conversations use `/parcours/$missionId` and AI Elements because each needs a stable reloadable URL.
- `/api/journey` authenticates the bearer, consumes Gateway streams to confirmed completion, and commits through owner-scoped atomic RPCs. Keep generation and mission-chat claims mutually exclusive to preserve task progress and conversation isolation.
- Keep journey validation and prompts pure in `journey-context.ts`, and preserve completed tasks only when both their ID and title remain unchanged; model-generated completion is never trusted.
