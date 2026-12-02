# Draw bag — plan (V2)

Branch: `feature/draw-bag` (off `v2`). Written 2026-12-02. Every decision below was made one at a time with Kingston. Local commits only; never push unless asked.

## Decisions (user-confirmed)

1. **Drawn and studied are separate.** Drawing a talk takes it out of the bag. Studying is still only "Mark as studied", after reading. Undoing a draw or resetting the bag never touches studied talks, streaks, Progress or the leaderboard.
2. **Undo = a "Drawn talks" list.** Every drawn talk, newest first, each with "Put back". Plus a quick Undo right after a draw (bar on the talk screen).
3. **A draw picks from talks that are in the bag AND match the Draw scope.** The existing "Unstudied" switch stays (default on when signed in), so by default you also won't draw talks studied some other way (Browse, Saved). Turn it off to allow studied talks that are still in the bag.
4. **Bag controls live on Home**: a "Your bag" card (talks left, last 3 draws with Put back, "See all drawn talks →"). The full list is a new `/drawn` screen with search, Put back per talk, and a "Put back…" menu: All talks / By speaker / By conference.
5. Defaults Kingston accepted: every bulk put-back asks first and shows the count; an empty bag (for the current scope) is explained on /draw with "Put these back in your bag" (never auto-refills); guests get a bag on the device that carries over when they sign up; signed-in bags sync across devices.

## Implementation calls (mine)

- Store **what was drawn**, not what's left (`drawn_talks`: user_id, talk_id, drawn_at). New conference talks are automatically in everyone's bag. (V1 stores `remaining_ids` and has exactly that bug.)
- `supabase/draw-bag.sql`: table + RLS (owner select/insert/delete). `on delete cascade` from auth.users, so `delete_own_account()` needs no change.
- Guest bag: AsyncStorage `gctp.drawBag.v1` ({ talkId: drawnAtISO }). On sign-in it's upserted into `drawn_talks` (existing rows win) and cleared locally.
- `src/hooks/use-draw-bag.tsx` (`DrawBagProvider`, between SocialProvider and DrawScopeProvider). `talksInScope` always excludes drawn talks.

## Added 2026-12-02 (Kingston's request)

- **Studied talks list:** new `/studied` screen (newest first, "Studied <date>", search, read-only: un-marking stays on the talk page). Opened from the "Talks studied" tile on Progress and "All studied →".
- **Recent activity on Progress:** latest draws and studies mixed, newest first, tagged Drawn (lavender) / Studied (sage) with the date; links to All studied / All drawn. Not affected by the Progress scope filters.
- Shared row: `src/components/talk-list-row.tsx` (replaces `bag/drawn-talk-row.tsx`).
