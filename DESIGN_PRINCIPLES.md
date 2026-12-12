# App Design Principles

Reference for all UI work in this project.

## Button design

1. **Spinner → check** — async buttons morph: spinner while loading, checkmark on success, then back to label
2. **Hold to fill** — destructive/confirm actions fill as you hold; release early cancels
3. **Slide to confirm** — drag a pill across to confirm (used for irreversible actions)
4. **Shake on error** — button shakes horizontally when the action fails
5. **Heart pop** — tap a favorite/like → spring scale pop on the icon
6. **Grows to screen** — tapping a primary CTA expands it to fill the screen into the next view
7. **"Copied"** — copy buttons swap label to "Copied" for ~1.5s, then revert
8. **Says why, gray** — disabled buttons explain why in a subtitle, not just a gray state
9. **Plus menu** — a `+` button opens a radial/sheet of actions instead of one fixed action
10. **Bouncy switch** — toggles spring into place (stiffness 400, damping 28)
11. **Liquid glass** — translucent blur material for floating controls

## Spacing

1. **One scale** — pick 8 / 16 / 24 and stick to it
2. **Group things** — 8px inside a group, 24px between groups
3. **One margin** — everything starts on the same left edge (no staggered insets)
4. **Equal padding** — same padding on every side of a card
5. **Room for thumbs** — buttons 48px tall, 8px between them

## Navigation

1. **Tab bar shrinks on scroll** — collapses to a slim bar when scrolling down
2. **Floating pill tab bar** — centered floating pill, not edge-to-edge
3. **Bottom bar grows up** — pulls up into a full menu sheet
4. **Swipe sideways between tabs** — horizontal pager between tab destinations
5. **Tab icon animates in** — the active tab icon morphs on tap
6. **Search at the bottom** — thumb-reachable search, not top-right
7. **Side drawer pushes** — opening the drawer slides the screen over (not overlays)
8. **Hold for shortcuts** — long-press a nav item for quick actions
9. **Title shrinks to top bar** — large page title collapses into the nav bar on scroll
10. **Swipe back anywhere** — edge-swipe to go back, not just a back button

## Motion & interaction

1. **Closure** — let the next card peek (0% vs 32% visible) to hint there's more
2. **Figure-ground** — dim what's behind focus (17.4:1 → 2.5:1 contrast drop)
3. **Banner blindness** — don't make important things look like ads
4. **Parkinson's law** — fill in what you already know (30 keys → 7)
5. **Connectedness** — connect the steps of a flow visually
6. **Choice overload** — show fewer options up front (3% vs 30% bought)
7. **Morph the send button** — send → spinner → checkmark → label
8. **Shared element transition** — tapped card's image grows into the detail page header
9. **Spring for drags/toggles** — stiffness 400, damping 28 so they settle naturally
10. **Morph the play button** — shrink to spinner → checkmark → label
11. **Stagger list items** — 40ms cascade instead of popping all at once
12. **Layout animation on remove** — slide remaining items into place, don't jump
13. **Rolling numbers** — each digit rolls to its new value (balance, counters)
14. **Modal exit** — fade + scale out in ~150ms
15. **Respect reduced motion** — swap slides/zooms for a simple fade
16. **Skeleton screen** — gray placeholders shaped like the content, not spinners
17. **Optimistic UI** — update immediately, reconcile in the background
18. **Background uploads** — uploads continue while the user does other things
19. **Prefetching** — prefetch the next likely screen's data
20. **Descriptive loading** — "Loading sales for December…" not just "Loading…"
21. **Instant search** — debounce ~150ms, show results as you type
22. **Fast transitions** — 150–250ms for UI, never slower
23. **Progress easing** — ease progress bars; never linear
24. **Exaggerate feedback** — amplify the moment (haptic + scale + sound together)

## Dropdowns

1. **Flip on edge** — if near the bottom, open upward
2. **Keyboard always** — arrow keys, enter, esc
3. **10+ items = search** — add a search field inside the dropdown
4. **150ms hit delay** — hover intent before opening

## Password fields

1. **Reward early, punish late** — progress shows the second you type; errors wait until blur/submit
2. **Inline validation** — checks as you type (catches `Password1!` immediately)
3. **Chunking** — suggested password in small groups (like phone number dashes)
4. **Closure** — outline closes into one full shape once strong; no "weak/strong" label needed
5. **Continuity** — monospace characters so each dot morphs into its letter
6. **Redundancy gain** — sound + visual together (key press sound + dot appears)
7. **Materiality** — privacy glass texture over the field because a texture should have a reason
8. **Anthropomorphism** — a little character looks away when you reveal the password

## Forms

1. **Field grouping & ordering** — logical flow (name → contact → payment), not database column order
2. **Labels** — placeholder-only for short forms (login); floating labels for long forms (settings)
3. **Validation timing** — inline for format (email pattern), blur for required, submit for cross-field (password match)
4. **Error placement** — inline below the field, red text + icon; never a toast for field errors
5. **Smart defaults** — pre-fill what you know (today's date, the user's name, last-used value)
6. **Field dependencies** — show field B only after field A is filled (court appears after club is chosen)
7. **One column on mobile** — never side-by-side fields below `sm:`
8. **Autocomplete attributes** — every field gets the right `autocomplete` value
9. **Input modes** — `inputMode="numeric"` for phone/pin, `inputMode="decimal"` for money
10. **Submit on enter** — the last field's enter key submits the form

## States

1. **Empty states** — illustration + one-line explanation + CTA ("No sales yet — record your first sale")
2. **Error states** — network error, 404, 500 each get a dedicated screen with a retry button
3. **Loading** — skeleton screen (noted); progressive image loading (blur-up); stale-while-revalidate for lists
4. **Partial states** — show what loaded, skeleton what's pending; never block the whole page on one slow query
5. **Offline state** — banner at the top ("You're offline — changes will sync when reconnected")
6. **Stale state** — show the cached data with a subtle "updated 2h ago" timestamp + refresh button

## Feedback & confirmation

1. **Undo toast** — prefer undo over confirm dialogs ("Sale deleted — Undo" for 5s)
2. **Confirmation hierarchy** — undo toast for reversible, confirm dialog for semi-destructive, slide-to-confirm for irreversible
3. **Haptics** — light impact on tap, medium on toggle, heavy on delete, success notification on completion; skip on passive views
4. **Sound** — respect silent mode; only when it adds value (send, delete, success); never on hover
5. **Optimistic UI** — update the UI immediately, show undo, reconcile in the background; roll back on error

## Accessibility

1. **Hit targets** — minimum 44pt (Apple) / 48dp (Material); 8px gap between adjacent targets
2. **Contrast** — 4.5:1 for body text, 3:1 for large text and UI elements
3. **VoiceOver** — every interactive element has `aria-label`; logical reading order top-to-bottom
4. **Dynamic type** — respect system font scaling; layout must not break at largest size
5. **Focus rings** — visible focus outline for keyboard nav; never `outline: none` without a replacement
6. **Color is not the only signal** — always pair color with an icon, text, or shape (red + icon for errors)
7. **Reduced motion** — honor `prefers-reduced-motion`; swap slides/zooms for fades
8. **Keyboard nav** — every action reachable via tab/enter/esc; visible focus order

## Mobile patterns

1. **Pull to refresh** — haptic on release; spinner morphs from arrow to spinner to check
2. **Infinite scroll vs pagination** — infinite for feeds, pagination for tables, "load more" for hybrid
3. **Long-press menus** — context actions on cards/rows (edit, duplicate, delete)
4. **Swipe actions on rows** — swipe left to reveal delete/archive; swipe right for secondary action
5. **Pinch to zoom** — on images, maps, and any detail view where zoom adds value
6. **Edge swipe back** — full-edge swipe, not just a small zone; respect `prefers-reduced-motion`
7. **Sticky headers** — section headers stick to the top while scrolling through their section

## Data & lists

1. **Filtering** — chip filters for one dimension, facet sidebar for multiple; always show active filter count
2. **Sorting** — sort menu with current sort visible; default to most-recent for time-series
3. **Batch selection** — long-press to enter select mode; action bar slides in from bottom; select-all in the bar
4. **Data density** — cards on mobile, table on desktop; compact/comfortable toggle for power users
5. **Grouping** — group by date/status/category; collapsible groups with counts; sticky group headers
6. **Virtualization** — for lists >100 items, virtualize to keep scroll smooth

## Search

1. **Recent searches** — show last 5 searches when the field is focused and empty
2. **Search history** — persist in `localStorage`; clearable from settings
3. **No-results state** — "No sales match 'ridwan'" + suggestions (remove filters, check spelling)
4. **Search scope** — make it clear what's being searched ("Searching 1,240 sales…")
5. **Highlight matched text** — bold the matched substring in each result
6. **Instant search** — debounce 150ms; show results as you type; clear button to reset

## Onboarding & teaching

1. **First-run coach marks** — max 3, dismissable, never block the UI; "Skip" always visible
2. **Progressive disclosure** — reveal advanced features as the user needs them, not all at once
3. **Empty-state teaching** — first visit to a page → "Create your first sale" CTA in the empty state
4. **Tooltip on first hover** — one-time tooltip on new features; "Got it" dismisses permanently
5. **Checklist onboarding** — for complex flows, a 3-step checklist that completes as the user does each step

## Typography & color

1. **Type scale** — caption 11px, body 15px, title 17px, large title 28px+; never more than 3 sizes on one screen
2. **Line height** — 1.4 for body, 1.2 for headings, 1.5 for long-form
3. **Truncation** — 1 line for titles, 2 lines for descriptions, "Show more" for anything longer
4. **Semantic colors** — success (green), danger (red), warning (yellow), info (blue); never use brand colors for status
5. **Dark mode** — if planned: invert surfaces, not just colors; reduce contrast on backgrounds, keep it on text
6. **Font weights** — regular for body, medium for labels, semibold for buttons/titles, bold for numbers

## Microcopy

1. **Button labels** — verb + noun ("Create sale" not "Submit"; "Delete event" not "Remove")
2. **Error messages** — what happened + how to fix ("Email is already in use — try signing in instead")
3. **Empty states** — why it's empty + what to do ("No events this week — tap + to schedule one")
4. **Tone** — direct, human, not robotic ("Sale recorded" not "Operation completed successfully")
5. **Confirmation** — specific, not generic ("Delete 'PA · 12Dec · MVP'? This can't be undone")
6. **Loading** — descriptive, not generic ("Loading December sales…" not "Loading…")

## Performance

1. **Image optimization** — `next/image` with `loading="lazy"` and `blurDataURL`; never raw `<img>`
2. **Route prefetch** — prefetch on hover/focus for likely-next destinations; let Next handle `<Link>` prefetch
3. **Bundle splitting** — per-route chunks; dynamic `import()` for heavy components (charts, editors)
4. **Debounce/throttle** — search 150ms, scroll 16ms, resize 100ms; never run heavy work on every frame
5. **Cache** — stale-while-revalidate for lists; aggressive cache for reference data (clubs, courts, people)
6. **Code splitting** — below the fold lazy-loads; above the fold loads immediately

## Offline

1. **Offline indicator** — banner at the top when offline; auto-dismiss on reconnect
2. **Queue mutations** — writes go to a local queue; replay on reconnect in order
3. **Cache reads** — serve cached data immediately; show "stale" badge if older than threshold
4. **Conflict resolution** — last-write-wins for simple fields; prompt for conflicts on edits
5. **Background sync** — register a sync event; retry failed mutations with exponential backoff
