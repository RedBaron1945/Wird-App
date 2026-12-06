# Wird (ورد) — Project Guide

A walkthrough of how the app works, written to help you explain it in your graduation discussion.
Read it top to bottom once; after that, use the **"How does X work?"** sections as a reference.

---

## 1. What the app does (one paragraph)

Wird is an Arabic (RTL) web app for tracking daily Quran work in a memorization circle (حلقة).
A **student** records, every day, what they did in four categories — **Hifz** (new memorization), **Dabt**
(consolidation), **Major review** and **Minor review** — by picking a start and end verse directly on a
Mushaf page. The app converts that range into **pages** automatically. A **supervisor** sees all students:
a ranking, who hasn't recorded today, each student's day-by-day table, and can set each student's daily goal.
It works offline and can be installed on a phone like a native app (PWA).

## 2. Tech stack, and why each piece

| Technology | Role | Why |
| --- | --- | --- |
| **React 19 + TypeScript** | UI | Component-based UI; TypeScript catches mistakes at compile time (`npm run lint`). |
| **Vite** | Dev server & build | Very fast; plugin system for PWA and Tailwind. |
| **Tailwind CSS 4** | Styling | Styles are written as classes in the JSX, so each component is self-contained. |
| **Firebase Authentication** | Login | Secure email/password login without writing a backend. |
| **Cloud Firestore** | Database | NoSQL, **real-time** (`onSnapshot`), works offline, secured by rules. |
| **Quran.com API v4** | Quran text | Gives the exact words *and line numbers* of each Mushaf page — needed to count lines. |
| **vite-plugin-pwa** | PWA | Generates the manifest + Service Worker → installable & offline. |

There is **no custom backend server**: the browser talks to Firebase directly, and security is enforced by
`firestore.rules` on Google's side.

## 3. Architecture at a glance

```
main.tsx ──► App.tsx
               │
               ▼
        <WirdProvider>   (context/WirdContext.tsx)  ← the single source of data for all screens
          ├── useAuthSession()    who is logged in? student or supervisor?
          └── useFirestoreSync()  students + entries, live from Firestore, cached in localStorage
               │
               ▼
     App picks a screen:  Loading │ LoginView │ StudentDashboard │ SupervisorDashboard
                                                      │                    │
                                        components/student/*     components/supervisor/*
                                                      │
                                         useMushafRange() ─► services/quranApi.ts ─► api.quran.com
```

**Layers (and the rule that keeps them clean):**

| Layer | Folder | Knows about React? | Knows about Firebase? |
| --- | --- | --- | --- |
| Types & constants | `types/` | no | no |
| Pure logic | `utils/` | no | no |
| External services | `services/` | no | no (Quran.com / localStorage only) |
| State & data | `hooks/`, `context/` | yes | yes (only these two) |
| Screens | `components/` | yes | **no** — they only call `useWird()` |

So if asked *"where is the business logic?"* → `utils/wirdStats.ts` (calculations) and
`hooks/useFirestoreSync.ts` (saving/syncing). Components only display.

## 4. File map

### Core
| File | What it does |
| --- | --- |
| `main.tsx` | Registers the Service Worker, renders `<App/>`. |
| `App.tsx` | Chooses the screen based on the logged-in user's role. |
| `firebase.ts` | Initializes Firebase; exports `auth` and `db`. |
| `types/index.ts` | All data types + `WIRD_CATEGORIES` (the 4 categories, defined **once**). |
| `data/linkedAccounts.ts` | Built-in supervisor and demo student (UIDs + default profiles). |
| `context/WirdContext.tsx` | Combines the two main hooks and shares them via `useWird()`. |

### Hooks (`hooks/`)
| File | What it does |
| --- | --- |
| `useAuthSession.ts` | Login/logout; figures out if the user is a student or supervisor. |
| `useFirestoreSync.ts` | Real-time subscriptions, saving entries/targets, offline pending queue. |
| `useMushafRange.ts` | All logic of the Mushaf verse picker (page loading, start/end selection, recalculation). |
| `useToast.ts` | Shows a confirmation message that auto-hides after 4.5 s. |
| `usePWAInstall.ts` | "Install app" button logic (Android prompt / iOS instructions). |

### Services & utils
| File | What it does |
| --- | --- |
| `services/quranApi.ts` | Fetches chapters/pages/verses from Quran.com (cached) and **calculates pages from lines**. |
| `services/localCache.ts` | Reads/writes students, entries and the "pending upload" list in `localStorage`. |
| `utils/wirdStats.ts` | Pure calculations: pages per entry, goal %, streak, weekly summary, calendar grid. |
| `utils/wirdFormat.ts` | Arabic dates, number rounding, verse-range text. |
| `utils/wirdNormalizers.ts` | Converts raw Firestore documents into safe, fully-filled app objects. |

### Screens (`components/`)
| Folder | Main component | Children |
| --- | --- | --- |
| `auth/` | `LoginView` | `LoginBrandAside` (decorative side panel) |
| `student/` | `StudentDashboard` | `StudentHomeStats`, `StudentRecentDaysCard`, `StudentHistoryTab` (+ `StudentWeekNavigator`), `StudentCalendarModal`, `WirdRecordModal` (+ `WirdDateStrip`, `WirdCategoryGrid`, `MushafRangePicker` → `MushafPageView`, `MushafRangeSummaryBar`), `StudentMobileNav` |
| `supervisor/` | `SupervisorDashboard` | `SupervisorKpiStrip`, `SupervisorRankingTab` (+ `SupervisorRankingMobileList`), `SupervisorMissingTab`, `SupervisorInquiryTab` (+ `SupervisorStudentSchedule`), `SupervisorTargetsTab`, `TargetModal`, `SupervisorMobileNav`, `supervisorShared.ts` |
| `common/` | shared | `DashboardHeader`, `ToastBanner`, `FirestoreRulesBanner`, `ProgressIndicators`, `WirdCategoryCell`, `PWAInstallButton` |

**Pattern used everywhere:** each dashboard is a *coordinator* — it holds the screen state (which tab, which
day) and computes derived data; its children are mostly *presentational* (receive props, render, call back).
Each table has a desktop `<table>` and a mobile card list (`hidden md:block` / `md:hidden`).

## 5. Data model (Firestore)

```
students/{uid}        { name, email, currentSurah, target: { totalHifzPages, totalReviewPages } }
supervisors/{uid}     { name, email, title }
users/{uid}           { role: 'student' | 'supervisor', ... }   ← optional role lookup
wird_entries/{studentId}_{YYYY-MM-DD}
    { studentId, date, submittedAt,
      hifz:        { completed, pages, linesCount, startVerse, endVerse, note },
      dabt:        { ... },  majorReview: { ... },  minorReview: { ... } }
```

Design decisions worth explaining:
- **One document per student per day**, with ID `studentId_date`. Saving the same day again simply
  *overwrites* it — no duplicates possible, and no query needed to find "today's entry".
- **Deleting a day** = saving it with all four categories empty (0 pages). Entries with 0 pages are hidden
  everywhere (`getEntryTotalPages(entry) > 0`).
- **Review pages** = Dabt + Major review + Minor review. **Total** = Hifz + Review.
- `target.totalHifzPages` / `totalReviewPages` are **daily** goals (the names say "total" for historical
  reasons — they're stored that way in Firestore, so they were kept).
- Dates are stored as `"YYYY-MM-DD"` strings in **local** time, which compare correctly as strings.

## 6. How does X work? (the main flows)

### 6.1 Login and role detection — `useAuthSession.ts`
1. `LoginView` validates the email format, then calls `login()`.
2. `signInWithEmailAndPassword` (Firebase Auth) checks the password and returns a `uid`.
3. `resolveAuthUser(uid)` finds the role, in this order:
   linked accounts (`data/linkedAccounts.ts`) → `users/{uid}.role` → `supervisors/{uid}` → `students/{uid}`
   → otherwise treated as a new student.
4. `currentUser` changes → `App.tsx` re-renders and shows the right dashboard. No router needed.
5. `onAuthStateChanged` restores the session on page reload (that's what `authLoading` waits for).

### 6.2 Recording the daily wird — `WirdRecordModal` → `useFirestoreSync.submitWirdEntry`
1. Student opens the modal, picks a day (today or the previous 6 days) and taps a category card.
2. `MushafRangePicker` shows the real Mushaf page; the student taps a **start** verse then an **end** verse
   (or "select whole page", or jumps via the surah/ayah dropdowns).
3. Every change triggers `calculateMushafRange()` → number of **lines** → **pages** (see 6.3).
4. "Confirm" stores the result in a local **draft**. Nothing is saved yet.
5. "Send" calls `submitWirdEntry()` which does an **optimistic update**:
   - updates the screen **immediately** (`setEntries`),
   - then writes to Firestore with `setDoc` (full replace, so cleared categories disappear),
   - also updates the student's `currentSurah`.
6. If the write fails (offline / permissions) the entry ID goes into a **pending list** in `localStorage`
   and is re-uploaded automatically the next time Firestore sends any update (`flushPendingEntries`).

### 6.3 Page calculation — `services/quranApi.ts → calculateMushafRange`
The Madinah Mushaf has **15 lines per page** (pages 1 and 2 are shorter: 7 and 6 lines).
Quran.com tells us, for every word, which **line** it is on. So:
- **Same page:** count the lines that contain at least one word from the selected verses.
- **Different pages:** lines on the start page (from the start verse on) + 15 for each full page in
  between + lines on the end page (up to the end verse).
- **pages = lines ÷ 15**, rounded to 2 decimals (e.g. 5 lines = 0.33 page).

Requests are **cached** (the `cached()` helper stores the Promise), so each page is downloaded at most once
per session, even if requested twice at the same moment.

### 6.4 Real-time sync — `useFirestoreSync.ts`
- After login, the hook opens `onSnapshot` subscriptions:
  - **student:** their own `students/{uid}` doc + `wird_entries where studentId == uid`;
  - **supervisor:** the whole `students` and `wird_entries` collections.
- Firestore pushes every change instantly — when a student records, the supervisor's screen updates by
  itself, with no refresh.
- `mergeSyncedEntries` merges server data with local data, keeping not-yet-uploaded (pending) entries.
- Every change of `students`/`entries` is also saved to `localStorage`, so the app opens instantly with the
  last known data, even offline.
- Subscriptions are cancelled on logout (the cleanup function of `useEffect`).

### 6.5 Statistics — `utils/wirdStats.ts → computeStudentStats`
For one student and one **reference day**:
- cumulative totals over all days (hifz, review, total, days logged, last logged date);
- that day's pages, and **goal %** = day pages ÷ daily goal, capped at 100;
- **streak** = consecutive logged days going back from today (starts from yesterday if today isn't logged
  yet, so the streak doesn't "break" in the morning).

`buildWeekGroupByOffset` builds the "My days" weekly view (weeks start on **Sunday**; offset 0 = this week).
`getMonthCalendarCells` builds the 7-column calendar grid.

### 6.6 Supervisor dashboard — `SupervisorDashboard.tsx`
Computes one **row per student** = profile + stats + entry for the chosen reference day, then derives:
- **Ranking:** rows sorted by total / hifz / review / goal % (`getSortValue`).
- **Missing:** students with no entry that day, longest-absent first.
- **Inquiry:** search by name/email/surah; selected student's last 7 or 14 days, per category.
- **Targets:** each student's daily goal; `TargetModal` edits it (`updateStudentTarget`).

### 6.7 Offline & installable (PWA)
- `vite-plugin-pwa` generates a Service Worker that caches the app files and fonts → app opens offline.
- `localCache.ts` keeps the data; the pending queue uploads entries when the connection is back.
- `usePWAInstall` shows an "Install" button (native prompt on Android; manual steps on iOS).

## 7. Security — `firestore.rules`
- Must be **signed in** to read anything.
- A student can write **only their own** student document and **only entries whose `studentId` is their
  own uid** (`request.resource.data.studentId == request.auth.uid`).
- The **supervisor** (identified by a fixed UID) can write everything and delete entries.
- The Firebase `apiKey` in `firebase.ts` is **public by design**; the rules are the real protection.
- If the rules block access, the app shows `FirestoreRulesBanner` (with the correct rules to copy) and keeps
  working locally.

## 8. Questions a committee may ask — with short answers

- **Why Firebase instead of your own backend?** Built-in auth, real-time updates and offline support with no
  server to host; security handled declaratively by rules.
- **Why NoSQL? How do you avoid duplicate entries?** The document ID is `studentId_date`, so one day = one
  document; re-saving overwrites.
- **How do you compute pages?** By counting Mushaf *lines* (15/page) using Quran.com word line numbers (§6.3).
- **What happens offline?** Data shown from `localStorage`; new entries saved locally and queued; uploaded
  automatically later (§6.2 step 6).
- **How does the supervisor see updates live?** Firestore `onSnapshot` listeners (§6.4).
- **What is Context / why use it?** One shared store so any component can call `useWird()` instead of passing
  props through many levels.
- **Why custom hooks?** To separate logic from UI: e.g. `useMushafRange` holds all picker logic,
  `MushafRangePicker` only draws it.
- **What is an optimistic update?** Updating the UI before the server confirms, for instant feedback;
  rolled into a retry queue if the server write fails.
- **How is it secured?** `firestore.rules` (§7).
- **What would you improve next?** See §9.

## 9. Known limitations (be honest about these if asked)
- The supervisor is a **single hard-coded UID** (in `linkedAccounts.ts` and `firestore.rules`); multiple
  supervisors/circles would need a role field checked in the rules.
- New student accounts are created in the Firebase console (there is no sign-up screen).
- The supervisor downloads **all** entries; fine for one circle, but a large deployment would need
  date-range queries / pagination.
- No automated test suite yet (the logic in `utils/` is pure and would be easy to unit-test).
- The production bundle is ~920 KB (mostly the Firebase SDK); could be code-split.

## 10. What was cleaned up in this refactor
Behavior and visuals are unchanged (verified by comparing screenshots of every tab and modal and running
the old and new calculation code side by side on the same randomized data).
- **Removed dead code:** unused Firebase error-logging scaffolding (`OperationType`, `FirestoreErrorInfo`,
  `handleFirestoreError`), never-displayed fields (`circle`, `dailyPagesGoal`, `studentId` in stats,
  `lastLine`, `endPage`, …), unused CSS variables and theme colors, unused tsconfig options, AI-Studio
  leftovers, and a duplicated account-seeding call that ran twice on every login.
- **Removed duplication:** the four category names were hard-coded in ~6 places → now `WIRD_CATEGORIES`;
  page sums → `getCategoryPages` / `getEntryTotalPages`; two verse-range formatters → `formatVerseRange`;
  rank badge colors, sort logic, toast timers (`useToast`), and the Firestore rules text (the banner now
  imports `firestore.rules` itself instead of a hand-copied duplicate).
- **Simplified:** the calendar manages its own month; the Quran API caches use one small `cached()` helper;
  the sync hook has one error handler; stat cards share one component.
- **Fixed two small bugs:** (1) a background Firestore update while the record modal was open could wipe
  the student's unsaved draft; (2) showing a second toast quickly could make it disappear early.
- **Organized:** every file starts with a comment explaining its role; build tools moved to
  `devDependencies`; Prettier added (`npm run format`) for consistent formatting.
