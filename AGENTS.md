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

## Project architecture
- Keep Nitro's host auto-detection and use `vercel.json` for Vercel build settings; this preserves Lovable hosting while external privileged credentials remain a separate migration requirement.
- Use TanStack Start with the root dashboard route and reusable trading UI under `src/components/trading`; this keeps market presentation separate from routing.
- Keep only asset metadata in `src/lib/markets.ts`; obtain quotes and OHLC from Kraken through server functions, never invent fallback prices. Practice orders fetch their own current quote server-side and fail closed when unavailable.
- Member accounts hold real money in private Cloud tables (`practice_*` names are historical) reached only through server functions that require a signed-in member; every balance change goes through a transactional SQL function, never a direct update, so funds cannot be credited or spent twice.
- Card funding credits a balance only in the signature-verified payments webhook, and only when the paid session matches the stored funding request exactly; the server, not the browser, picks the payments environment (`fundingEnvironment`), so test payments stop counting once live payments exist.
- P2P funding and withdrawals are requests an approver resolves on `/admin`; approver rights live in `user_roles` and are checked with the caller's own session (`has_role`) before any admin-client work.
- Public marketing pages are top-level routes wrapped in `SiteShell` (`src/components/site`); members-only pages live under `src/routes/_authenticated/`, whose layout owns the sign-in gate.
- Session state for UI comes from `useAuthUser`/`useMember` in `src/hooks/use-auth.ts`, fed by the single auth listener in `__root.tsx`; no other auth subscribers, so header and gate never disagree.

- Serialize the request-scoped QueryClient through the router’s dehydrate/hydrate hooks; real-time server data must reach the first browser render unchanged to avoid hydration mismatches.
- Admin balance adjustments use `adjust_member_balance` with account locking and an idempotency reference, and record actor, reason and before/after balances; never use direct balance updates or treat adjustments as external payments.
- High/Low trades live in the private `direction_trades` table and move through SQL functions only (request, decline, admin-declared result); each trade shows a member-chosen length, and the owner chose that an admin declares each trade won or lost at any moment, so no code settles trades from prices, and member-facing copy must say results are declared by Fintotac.
- Vendor chat tables and the `chat-pictures` bucket are private; members and admins reach them only through `src/lib/chat.functions.ts`, messages are saved by the idempotent `send_vendor_chat_message` SQL function, and open chats poll rather than subscribe, because no member-readable policy exists for Realtime.
