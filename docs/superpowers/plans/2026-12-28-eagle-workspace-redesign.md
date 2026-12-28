# Eagle Workspace redesign: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move eagle from one 672px column with a header to the approved "Workspace" layout: a left rail on desktop, a bottom tab bar on phone, and two panes for Translate and the discussion summary. Every route stays the same.

**Architecture:** A new `AppShell` client component replaces `AppHeader`. Each page component keeps its own state and `SettingsSheet` and passes `current` and `onOpenSettings` to the shell. The shell is one DOM tree laid out by CSS grid: a rail at `md` (768px) and up, a top bar plus bottom tabs below `md`. Later steps add tokens and a section primitive, then rebuild each screen's body inside the shell.

**Tech Stack:** Next.js 15 static export (`output: "export"`), React 19, Tailwind 4, lucide-react, Vitest + Testing Library (jsdom), Playwright e2e against the Firebase emulators and `api/cmd/e2eserver` (stub AI).

**Spec:** the approved proposal "eagle: recommend the Workspace redesign" (https://claude.ai/artifact/X8vnFn5oyuFLX36Ztn2axp), approved 2026-12-28. The alternative "Notebook" was not chosen.

## Status and what is needed from the reviewer

| Step | PR | State |
|---|---|---|
| 1 App shell | #78 | merged (85a0b50) |
| 2 Tokens and sections | #79 | merged (5e101ec) |
| 3 Translate two-pane | #80 | merged (84a5eb7) |
| 4 Discussion summary and history detail | #81 | merged (9535aa8) |
| 5 Review lists | #82 | merged (9b14aef) |
| 6 Login, settings, loading | | in review |

One PR per step, each reverting cleanly. Nothing in the API, Firestore data, auth or routes changes.

## Deviations from the proposal page

The page was checked against origin/main `ffdccbd` (2026-12-27). This plan is checked against origin/main `2e1c109` (2026-12-28), which adds PRs #75, #76 and #77. Decisions those PRs made are kept.

| # | Page says | This plan does | Why |
|---|---|---|---|
| D1 | Rail shows counts for Mistakes, Phrases, History from the list endpoints | No counts | `AuthGate` is per page (`fe/src/app/*/page.tsx`), so the shell remounts on every navigation: counts would add 3 list requests (`/api/mistakes`, `/api/phrases`, `/api/discussion/sessions`) to every page view. The page allowed dropping them for this reason. Trade-off: the rail no longer hints how much is waiting. |
| D2 | e2e that look for the Eagle heading (`e2e/tests/helpers.ts:28`, `e2e/tests/mistakes.spec.ts:18`) must change | They stay unchanged | The wordmark stays an `h1` "Eagle" linking to `/`, in both the rail and the phone top bar (only one is visible per width). Pages already use `h2` headings under it. |
| D3 | Two panes from 1024px, one column for 701-1023px | Rail from 768px (Tailwind `md`); two panes from 1024px (`lg`) | Uses the existing Tailwind breakpoints rather than a custom 701px one. 701-767px gets the phone layout (top bar and tabs). |
| D4 | Current nav item in blue `#1d4ed8` | Step 1 marks it with the existing neutral `accent` token; blue arrives with the accent token in step 2 | Step 1 changes layout only; step 2 owns colour. |
| D5 | Mistakes heading "2 sentences you missed", insight label "Pattern across your mistakes" | Keep "N sentences to review" and "What to work on" | Chosen in #76 ("Headings that say what is there"). |
| D6 | Step 5: "empty states with an action" | Dropped | #75 already gives Mistakes, Phrases and History an `EmptyState` with an action (`fe/src/components/ui/empty-state.tsx`). Step 5 restyles them only. |
| D7 | Step 6: "loading skeletons match the new panes" | Kept, but starts from #75's static `LoadingCard` (`fe/src/components/ui/loading-card.tsx`) | #75 already removed the pulsing skeletons. |
| D8 | Translate eyebrow "Translate into English · Level 2 · page 12" | No "page 12" | There is no page number in the data; showing one would invent a number. The eyebrow uses `levelSummary(levels)`. |
| D9 | Phone top bar shows the wordmark without the logo | Same, and the rail drops the 28px logo too | Follows the approved mock. The logo stays on the login screen and as the favicon. |
| D10 | "History stays reachable from Discussion" on phone | Kept as it is on main: the "History" link in the Discussion page header (`fe/src/components/DiscussionSession.tsx:127-132`) and "View history" on the summary (`fe/src/components/SummaryView.tsx:46`) | Already there. On `/discussion/history` the phone tab bar highlights Discussion. |
| D11 | (not on the page) | The Discussion page's own "History" link (`fe/src/components/DiscussionSession.tsx:122-128`) is hidden at `md` and up | The rail already shows History there; two links to the same place side by side repeat a fact. Phone keeps it because the tabs have no History. |
| D12 | Rail shows the account email in full | Name, or email when there is none, truncated to the rail width | 224px fits about 18 characters; wrapping split the address mid-word. The account menu, one tap away, shows it in full. |

## Global constraints

- Routes stay exactly `/`, `/mistakes`, `/phrases`, `/discussion`, `/discussion/history`.
- No API, Firestore, auth or settings-storage change.
- Every feature keeps working: explain follow-up, save phrase, report, settings (levels, AI language), read aloud, discussion flow, history detail.
- No code comments, no lint suppression, no type escapes (`as unknown`, `as any`, `@ts-*`).
- Sentence case for every label; one radius token (`rounded-md`, from #77) plus `rounded-full` for avatars; one icon family (lucide); no gradients or glows; one filled primary button per view.
- Type scale after step 2: 14/16/20/28px only (`text-sm`, `text-base`, `text-xl`, `text-title`), as the page says. The 12px labels move to 14px. `fe/src/design-system.test.ts` fails on any other size.
- Accent after step 2: `#1d4ed8` as `--primary`, for the primary button and the current nav item only. `fe/src/design-system.test.ts` fails if a `*-primary` class appears outside `ui/button.tsx` and `AppShell.tsx`.
- Phone tab bar is 64px tall (`h-16`) and holds 4 tabs: Translate, Discussion, Mistakes, Phrases.
- Rail: groups "Practice" (Translate, Discussion) and "Review" (Mistakes, Phrases, History); account (avatar, name or email, Settings) at the bottom.
- Every PR carries as-is and to-be screenshots (desktop 1280×800 and phone 390×844) of each changed screen, side by side, from a local build, and lists its deviations from the page.
- Checks before every push: `fe`: `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run knip`, `npm run build`; `api`: `go vet ./...`, `go test ./...` with `FIRESTORE_EMULATOR_HOST` set (emulator tests in `api/internal/app/firestore_repo_test.go`); `e2e`: `npm run knip`, full Playwright suite.
- Local runs use scratch emulator ports so they don't collide with other apps: auth 9299, Firestore 8281 (websocket 9250), hub 4699, logging 4799, with `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=http://localhost:9299`. The repo's `firebase.json` (9099/8081) and CI are not changed. Stop every emulator and server you start when the run ends.

## Review Focus

Inputs no task's unit tests reach, most likely to bite first:

1. **Phone, Translate after checking:** the sticky "Next Sentence" bar must sit above the tab bar, not under it. Pinned by the e2e in Task 1.4.
2. **Desktop, account menu at the bottom of the rail:** the menu must open upward and stay inside the viewport. Pinned by the e2e in Task 1.4.
3. **768-1023px (tablet):** rail plus one column; content must not slide under the rail. Pinned by the e2e in Task 1.4 (820px viewport).
4. **Phone, `/discussion/history`:** History has no tab; Discussion must look current and the History link must not be reachable in the tab bar. Pinned by the e2e in Task 1.4 (History hidden at 390px); the Discussion highlight is checked on the screenshots.
5. **Long content on phone:** the last element of a long page (history detail, phrases) must scroll fully above the tab bar. Covered because the tab bar is a grid row outside the scrolling `main`, not an overlay; checked on the history-detail phone screenshot.

---

## Step 1: App shell (PR 1, includes this plan)

### File structure

| File | Change | Responsibility |
|---|---|---|
| `fe/src/components/AppShell.tsx` | create | Grid layout, wordmark, nav (rail and tabs from one list), account row |
| `fe/src/components/AppShell.test.tsx` | create | Shell behaviour in jsdom |
| `fe/src/components/AppHeader.tsx`, `AppHeader.test.tsx` | delete | Replaced by the shell |
| `fe/src/components/UserMenu.tsx` | modify | Menu opens upward at `md` and up |
| `fe/src/components/Translator.tsx:192-196,315-317` | modify | Wrap body in `AppShell current="translate"` |
| `fe/src/components/Mistakes.tsx:110-114,201-202` | modify | `current="mistakes"` |
| `fe/src/components/SavedPhrases.tsx:153-161,208-209` | modify | `current="phrases"` |
| `fe/src/components/DiscussionSession.tsx:118-126,192-193` | modify | `current="discussion"`; page History link `md:hidden` (D11) |
| `fe/src/components/SessionHistory.tsx:81-85,179-180` | modify | `current="history"` |
| `fe/src/components/Translator.test.tsx`, `SessionHistory.test.tsx:60` | modify | Current-item assertions |
| `fe/src/components/DiscussionSession.test.tsx`, `Mistakes.test.tsx` | modify | Scope the History link and insight list queries to `main`, now that the nav also has links and lists |
| `e2e/tests/shell.spec.ts` | create | Rail, tabs, account menu, tablet width |
| `e2e/tests/sticky-action.spec.ts` | modify | Next Sentence above the tab bar |

### Task 1.1: AppShell

**Interfaces:**
- Produces:
  ```ts
  export type ShellSection = 'translate' | 'discussion' | 'mistakes' | 'phrases' | 'history'
  export default function AppShell(props: {
    user: User
    current: ShellSection
    onOpenSettings: () => void
    children: React.ReactNode
  }): JSX.Element
  ```
- Layout: root `div` is a grid of height `100dvh`. Below `md`: columns `1fr auto`, rows `auto 1fr auto`: wordmark, account (Settings, avatar), `main` (scrolls), `nav` (tabs). At `md`: columns `14rem 1fr`, rows `auto 1fr auto`: wordmark, nav, account in column 1 with a right rule; `main` spans all rows of column 2. `main` is the only scroll container, so the pages' existing `sticky bottom-0` bars stick above the tabs.
- Nav: `<nav aria-label="Main">` with two lists labelled by visible group headings "Practice" and "Review" (headings hidden below `md`; lists become `display: contents` so the four tabs share one row). History is hidden below `md`. Icons: `Languages`, `MessagesSquare`, `CircleX`, `Bookmark`, `History`; Settings uses `SlidersHorizontal`.
- Current item: `aria-current="page"` on the link matching `current`. When `current` is `'history'`, the Discussion link gets the current styling below `md` only (no `aria-current`).

- [ ] **Step 1: Write the failing tests** in `fe/src/components/AppShell.test.tsx`, mocking `@/lib/firebase` and `firebase/auth` as `AppHeader.test.tsx` did:
  - `renders Eagle as a heading linking home`: `getByRole('heading', { name: 'Eagle' })`; `getByRole('link', { name: 'Eagle' })` has `href="/"`.
  - `lists the practice sections`: `within(getByRole('list', { name: 'Practice' })).getAllByRole('link')` names are `['Translate', 'Discussion']` with hrefs `['/', '/discussion']`.
  - `lists the review sections`: list "Review" names `['Mistakes', 'Phrases', 'History']`, hrefs `['/mistakes', '/phrases', '/discussion/history']`.
  - `marks only the current section as the current page`: `it.each` over all five sections; exactly one link in nav "Main" has `aria-current="page"` and it is the expected one.
  - `opens settings`: click `button 'Settings'` calls `onOpenSettings` once.
  - `renders the user menu`: `button 'Account menu'` has text `J` for `displayName: 'Jane'`.
  - `shows the account name in the rail`: text `Jane` is present (falls back to email when no name).
  - `renders the page inside the main landmark`: `within(getByRole('main')).getByText('page body')`.
- [ ] **Step 2: Run** `cd fe && npx vitest run src/components/AppShell.test.tsx`. Expected: FAIL, cannot resolve `./AppShell`.
- [ ] **Step 3: Implement `AppShell`** in `fe/src/components/AppShell.tsx` as specified above.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `Add the app shell: rail on desktop, tabs on phone`.

### Task 1.2: Pages use the shell; AppHeader goes

- [ ] **Step 1: Write the failing tests:**
  - `Translator.test.tsx`: `marks Translate as the current page`: after the sentence loads, `getByRole('link', { name: 'Translate' })` has `aria-current="page"`.
  - `SessionHistory.test.tsx:60`: change the expected current link from Discussion to History.
- [ ] **Step 2: Run** `cd fe && npx vitest run src/components/Translator.test.tsx src/components/SessionHistory.test.tsx`. Expected: FAIL (no Translate link; Discussion is current).
- [ ] **Step 3: Replace** `<div className="min-h-screen p-4"><div className="mx-auto max-w-2xl"><AppHeader …/>` with `<AppShell user={user} current="…" onOpenSettings={() => setSettingsOpen(true)}><div className="mx-auto max-w-2xl p-4 md:p-6">` in the five page components; keep each body and its `SettingsSheet` unchanged inside the shell. Delete `AppHeader.tsx` and `AppHeader.test.tsx`.
- [ ] **Step 4: Run** `cd fe && npm test && npx tsc --noEmit && npm run lint && npm run knip`. Expected: all pass, knip reports nothing.
- [ ] **Step 5: Commit** `Put every page inside the app shell`.

### Task 1.3: Account menu opens upward in the rail

- [ ] **Step 1: Write the failing e2e** in `e2e/tests/shell.spec.ts`: `the account menu opens inside the viewport on desktop`: sign in (1280×720 default), click `Account menu`, the `menu` bounding box has `y >= 0` and `y + height <= innerHeight`.
- [ ] **Step 2: Run** the e2e suite (see Global constraints). Expected: this test FAILS (menu opens below the rail's bottom row).
- [ ] **Step 3: Change** `UserMenu.tsx` menu placement: below and right-aligned under `md`; `md:bottom-full md:mb-2 md:left-0` and no top margin at `md`.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `Open the account menu upward from the rail`.

### Task 1.4: Shell behaviour at each width (e2e)

Tests written before Task 1.1's code lands fail on main; run them there first to see them fail.

- [ ] **Step 1: Write the failing e2e tests:**
  - `shell.spec.ts` › `the rail links to history on desktop`: click `link 'History'` in nav "Main"; `heading 'Discussion History'` visible; that link has `aria-current="page"`.
  - `shell.spec.ts` › `the phone tab bar shows four tabs` (390×844): in nav "Main", links `Translate`, `Discussion`, `Mistakes`, `Phrases` are visible and `History` is hidden.
  - `shell.spec.ts` › `content starts right of the rail at tablet width` (820×1000): `main` left edge ≥ nav right edge, and the Japanese sentence is visible.
  - `sticky-action.spec.ts` › `the action row sits above the tab bar`: after an incorrect check, `Next Sentence` bottom ≤ nav "Main" top.
  - `shell.spec.ts` › `the discussion page leaves the history link to the rail` (desktop): exactly one visible "History" link (D11).
  - `shell.spec.ts` › `the discussion page links to history` (phone): the page's History link opens "Discussion History".
- [ ] **Step 2: Run** the suite on the branch before Task 1.1 (or on main). Expected: the four tests FAIL.
- [ ] **Step 3:** No new code: Tasks 1.1-1.3 make them pass.
- [ ] **Step 4: Run** the full e2e suite. Expected: all PASS, including the unchanged `helpers.ts` and `mistakes.spec.ts` (D2).
- [ ] **Step 5: Commit** with the task that made each pass.

### Task 1.5: Verify and open the PR

- [ ] Run every check in Global constraints; run unslop-code's and unslop-ui's mechanical self-checks on `fe/src`.
- [ ] Capture to-be shots of every screen (translate, translate review, settings, mistakes, phrases, discussion, discussion summary, history, history detail, login) at desktop, tablet and phone from a local build; pair each with the as-is shot from `2e1c109`.
- [ ] Open the PR with the side-by-side shots, the deviations D1-D4 and D9-D12, and the checks run.

---

## Step 2: Tokens and sections (PR 2)

**Files:** `fe/src/app/globals.css`, `fe/src/components/ui/section.tsx` (+ test), `ui/button.tsx`, `ui/card.tsx` (deleted), `ui/loading-card.tsx` → `ui/loading-section.tsx`, `ui/empty-state.tsx`, `AppShell.tsx`, every component that imported `Card`, `fe/src/design-system.test.ts`, `e2e/tests/contrast.spec.ts`.

**Interfaces:** `Section({ title?: string, ...HTMLAttributes })` renders `<section>`; with a title it is a region named by an `h3`. A top rule and 20px padding appear only when the section directly follows another section (`[section+&]:border-t`), so there is no rule between a page heading and its first block. Tokens: `--primary: #1d4ed8`; `--text-title: 1.75rem` (line height 2.25rem).

| # | Plan said | Built | Why |
|---|---|---|---|
| S1 | New `--accent-brand` token, `bg-brand`/`text-brand` | `--primary` is the accent | One token for one colour. Chat bubbles and level pills, the only other `primary` users, move to `bg-foreground text-background`, so they look the same as before |
| S2 | `titleLevel?: 2 \| 3` | Always `h3` | Every call site wanted `h3` (pages own the `h2`) |
| S3 | Rule on every section | Rule only between adjacent sections | A rule under the page heading on empty, loading and error states separated nothing |
| S4 | (not planned) | Disabled default button: `bg-muted text-muted-foreground`, no fade | A blue button at 65% opacity gives 3.22:1. Main already failed here: disabled Check Translation measured 3.40:1, because the opacity fades the label too. Now 5.27:1 |
| S5 | (not planned) | Japanese sentence gets `lang="ja"`, `text-balance` and `word-break: auto-phrase` | At 28px on a phone the sentence left one character on its second line |

- [x] Failing tests: `section.test.tsx` (4), `design-system.test.ts` (type scale, accent files, no `ui/card` import), `QuestionCard.test.tsx` (`lang="ja"`), `e2e/tests/contrast.spec.ts` (Check Translation is `rgb(29, 78, 216)` at 4.5:1+; disabled Check Translation at 4.5:1+; current rail item and current phone tab in the accent at 4.5:1+).
- [x] Replace every `Card` with `Section`; delete `card.tsx`.
- [x] Contrast: white on `#1d4ed8` 6.70:1; `#1d4ed8` on its 10% tint 5.74:1; disabled `#666666` on `#f5f5f5` 5.27:1.
- [x] Screenshots of every screen, plus empty, loading and error states, before and after.
- Known gap until step 5: history rows lose their card box, so the row (a button that expands the session) has no visible affordance besides its bold title.

## Step 3: Translate two-pane (PR 3)

**Files:** `Translator.tsx`, `QuestionCard.tsx`, `ReviewPanel.tsx`, `SavePhraseForm.tsx`, `lib/useSettings.ts` (`levelSummary` deleted), their tests; e2e copy in 7 specs and `e2e/tests/translate-layout.spec.ts`.

**Layout:** from `lg` (1024px) the page is a two-column grid. Left: eyebrow `Translate into English · Level {sentence.level}`, the sentence, read aloud, `Correct n  Incorrect n`, the answer box, and Check translation. Right: before checking, a hint (lg only); after checking, the verdict, You wrote / Correct, Why, Your earlier attempts, Save a phrase from this sentence, then Next sentence + Report a problem. Below `lg` the same order in one column; each phase's action row is sticky.

| # | Plan or page said | Built | Why | Trade-off |
|---|---|---|---|---|
| T1 | Plan: eyebrow `Level {levelSummary}` | `Level {sentence.level}`, as the page shows; the `Level: All` filter summary is gone | The page's "Level 2" is the sentence's level, which the learner did not see before | The selected levels are now visible only in Settings |
| T2 | Page: verdict for a wrong answer only | `Correct` for a right one, with the answer and no second "Correct" label | The page has no correct state | — |
| T3 | Page: "Not quite: 2 words differ" | Count = the larger of the differing words on either side; plain "Not quite" when `diffWords` gives up (over 300 words) | A missing word only shows on the correct side, an extra word only on yours | — |
| T4 | Page: one-line ask box with Ask beside it | Textarea with Ask below; placeholder from the page | Keeps Ctrl+Enter and multi-line questions | Taller than the page |
| T5 | Page: grey question bubble | Stays dark | Discussion bubbles are dark too; step 4 restyles both together | Differs from the page until step 4 |
| T6 | Page (phone): "Report" | "Report a problem" everywhere | Names the action; fits at 390px | — |
| T7 | Page: hint beside the answer | Hint from `lg` only | In one column it would sit below Check translation and add nothing | — |
| T8 | Page: answer box stays after checking | Read-only, grey, no resize handle; Ctrl+Enter and capitalise-on-blur off once checked | Otherwise Ctrl+Enter checks again and blur rewrites "You wrote" | — |
| T9 | Page: wrong words struck through | Struck through and highlighted | The strike tells wrong from right without colour | — |
| T10 | Page: explanation already shown | Explain button kept | Main asks for the explanation on demand (one model call per press) | One extra tap |

- [x] Failing tests first: ReviewPanel verdict (1 word, 2 words, no count, Correct), section order and titles; QuestionCard eyebrow and counters; SavePhraseForm region name and button; Translator hint, placeholder, read-only answer, no second check on Ctrl+Enter, no rewrite on blur; `translate-layout.spec.ts` (beside at 1280px, Next sentence on screen at 1280×800, stacked at 820px; 2 of 3 failed on main).
- [x] Kept: explain, follow-up (5 turns of history), save phrase, report, read aloud, Ctrl+Enter, capitalise on blur.
- [x] Contrast: verdict 8.31:1 (wrong) and 7.13:1 (right) on white; struck word 5.74:1; correct word 5.88:1; read-only answer 16.44:1.
- [x] Shots: before checking, incorrect, explain with follow-up, saved phrase, correct, loading, error at 1280, 820 and 390px.

## Step 4: Discussion summary and history detail (PR 4)

**Files:** `SessionSummary.tsx` (shared by the summary screen and history detail, as #34 set up), `SummaryView.tsx`, `DiscussionSession.tsx`, `SessionHistory.tsx`, `Transcript.tsx`, `ReviewPanel.tsx` (question bubble), `Translator.tsx` and new `ui/action-bar.tsx` (the sticky action row, now shared), tests; `e2e/tests/discussion.spec.ts`.

**Layout:** `SessionSummary` is a container (`@container`): two columns once it is at least 42rem wide (`@2xl`), otherwise one. On the summary screen (widened to `max-w-6xl` from `lg`) that is two columns at 1024px and up. History keeps its `max-w-2xl` list, so detail stays one column there until step 5. Left: Your N answers, rewritten; What you could not yet say in English; Full conversation (closed `<details>`). Right: Why it sounded unnatural (why, then "Fix: …"); Useful phrases; actions.

| # | Plan or page said | Built | Why | Trade-off |
|---|---|---|---|---|
| U1 | Page: "What you wanted to say" | Keeps "What you could not yet say in English" | Chosen in #76; the rule is to keep #71-77 decisions | Differs from the page |
| U2 | Page: "2 phrases to keep" | Keeps "Useful phrases" | #76 reviewed it and left it, as it already says what follows | No count |
| U3 | Page: summary without the conversation | Full conversation behind a closed disclosure, on both screens | #34 added the conversation so the rewrite can be read against it; the answers list keeps that comparison, the disclosure keeps the coach's turns | One more control |
| U4 | Plan: transcript only on history detail | Same shape on both screens | #34/#36: one shape for a finished session | — |
| U5 | (not on page) | "Your answer, rewritten" for one answer; "Your N answers" with no rewrites (older sessions) | The heading must not claim rewrites that are not there | — |
| U6 | Page: rewrite in green only | Green plus a screen-reader-only "More natural:" prefix | The colour alone carries no meaning to a screen reader | — |
| U7 | Page (phone): "History" button | "View history" | Kept from main, where #77 made it an outline button; e2e uses the label | Wider than the page |
| U8 | (step 3 T5) | Your messages are grey pills on the right, the coach's turns plain text on the left, in Discussion and in Translate's follow-ups | The page's follow-up thread on Translate; one bubble design app-wide (#34) | — |
| U9 | Page: topic capitalised ("Environment") | Topic as stored ("environment") | History's meta line shows it the same way | Lower case |

- [x] Failing tests first: `SessionSummary.test.tsx` (heading level and once, eyebrow, answers with rewrites and no coach turns, already natural, singular, no rewrites, disclosure closed with coach turns, Fix line, order, actions, empty sections); `SummaryView.test.tsx` (eyebrow, h2, Fix); `SessionHistory.test.tsx` (heading order); `discussion.spec.ts` (Why to the right of the answers at 1280px; failed on main).
- [x] Shots: conversation in progress, summary, summary with the conversation open, history, history detail, Translate follow-up, at 1280 and 390px (820px for screens shoot.cjs covers).

## Step 5: Review lists (PR 5)

**Files:** `Mistakes.tsx`, `SavedPhrases.tsx`, `SessionHistory.tsx`, new `ui/row-list.tsx` (`RowList`, `Row`, `ROW_RULE`), their tests; `e2e/tests/mistakes.spec.ts`.

- Mistakes: "What to work on" in a grey block (the page's callout), then a table `Sentences to review` with columns Sentence, Correct, Your answers from `md`; below `md` the same table stacks (header hidden, cells as blocks). Heading stays "N sentences to review" (D5).
- Phrases and History: one `RowList` each (`Saved phrases`, `Past discussions`); rows separated by a rule, no cards.
- History rows: chevron plus `aria-expanded`, closing the step-2 gap (rows had no affordance besides bold text).
- All three pages widen to `max-w-6xl` from `lg`, as Translate and the summary do. History detail therefore gets step 4's two columns.

| # | Plan or page said | Built | Why | Trade-off |
|---|---|---|---|---|
| R1 | Page: "Pattern across your mistakes" | Keeps "What to work on" | D5 (#76) | — |
| R2 | Plan: stacked rows below `md` | One `<table>` restyled with `display: block` below `md`, not a second list | One DOM, one set of tests | Some screen readers drop table semantics when a table's display changes; the ✓ and ✗ marks are named images ("Correct answer", "Your answer") so each cell still says what it is |
| R3 | Plan: restyle empty states to match rows (D6) | Unchanged | They already have no box (step 2) and sit under the page heading | — |
| R4 | (not planned) | The rule above a phrase's "Examples" removed | Inside a row it read as a row separator | — |
| R5 | (not planned) | Lists at `max-w-6xl` from `lg` | Mistakes needs the width for three columns; history detail needs it for two; Phrases matches them | Phrase rows are wide on large screens |

- [x] Failing tests first: Mistakes table (column headers, cells, `lang="ja"`, one list item per wrong answer) and named marks; Phrases rows of one list; History rows of one list and `aria-expanded`; `mistakes.spec.ts` (one row at 1280px — failed on main; stacked at 390px).
- [x] Shots: mistakes, phrases, history, history detail, and their empty, loading and error states, at 1280, 820 and 390px.

## Step 6: Login, settings, loading (PR 6)

**Files:** `LoginScreen.tsx`, `SettingsSheet.tsx`, `ui/sheet.tsx`, new `ui/loading-rows.tsx`, `Mistakes.tsx`, `SavedPhrases.tsx`, `SessionHistory.tsx`, `Translator.tsx`, their tests; `e2e/tests/shell.spec.ts`.

- Settings: "Sentence levels" and "AI language" are `Section`s (regions named by an h3, rule between them) instead of small grey labels. From `md` the sheet is a centred dialog (`max-w-md`); on phone it stays a bottom sheet. Radius `rounded-md`, the app's one radius, instead of `rounded-t-2xl`.
- Loading: Mistakes, Phrases and History show `LoadingRows`, three ruled placeholder rows (three bars per row for the Mistakes table from `md`), under the page heading. Translate keeps its correction hint in the right pane at `lg` while the sentence loads, so the pane doesn't appear later. All static (D7).
- Login: the sign-in error is announced (`role="alert"`).

| # | Plan or page said | Built | Why | Trade-off |
|---|---|---|---|---|
| L1 | Plan: login uses step 2's tokens | Layout unchanged; only the error is announced | It already uses `text-title`, the primary `Button` and the logo (D9); the page shows nothing new for login | — |
| L2 | Plan: settings sheet restyled | Centred dialog from `md`, bottom sheet below | A full-width sheet docked to the bottom of a 1280px screen sat far from the rail's settings button and stretched short controls | The dialog covers the middle of the page on desktop |
| L3 | Plan: one placeholder per screen shaped like the final panes | Lists: `LoadingRows`; Translate: existing placeholder plus the hint pane; Discussion keeps `LoadingSection` | Discussion's question view is one column, so the current placeholder already matches it | — |

- [x] Failing tests first: `LoadingRows` (status label, three rows, one bar per column, shapes hidden); Mistakes loading has three columns; Translate shows the hint while loading; settings sections are regions; login error is an alert; `shell.spec.ts` settings dialog centred at 1280px (failed on main).
- [x] Shots: login, settings, each list's loading state and Translate loading, at 1280, 820 and 390px.

