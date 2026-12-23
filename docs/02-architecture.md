# Architecture

## The big picture

```mermaid
flowchart TB
    subgraph Browser
        UI["features/ and components/<br/>React screens"]
        API["api/<br/>RTK Query: requests, cache, optimistic updates"]
        Domain["domain/<br/>money, policy, workflow, tree<br/>plain TypeScript"]
        Mock["mocks/<br/>demo REST API, in-memory data"]
    end
    UI -->|hooks| API
    UI -->|"warn and preview"| Domain
    API -->|"HTTP + JSON"| Mock
    Mock -->|"check and decide"| Domain
```

There are four layers and one rule: **arrows point down.** `domain/` knows nothing about React, the API or the screens, and a lint rule in `.oxlintrc.json` fails the build if that changes.

The demo API answers real HTTP requests. The app knows only URLs and JSON, so a real server could replace `mocks/` without a change to any screen.

## Folders

```
src/
  app/          Start-up: routes, page layout, store, error page
  domain/       Business rules. No React
  api/          The API client, error types, who is signed in
  features/     One folder per job: overview, claims, review, claim-form, workspace, demo
  components/ui Shared building blocks: Button, Field, Dialog, TreeSelect, Toaster...
  hooks/        Small shared hooks
  mocks/        The demo API: seeded data, request handlers, failure scenarios
  storage.ts    localStorage that cannot crash the app
  test/         Test set-up, data builders, renderApp()
e2e/            Playwright: features, steps, page objects, specs
```

**Why folders by feature and not by type.** To change how reviewing works, you open `features/review/` and find everything. With folders called `components/`, `hooks/` and `utils/`, one change touches five places.

## Component hierarchy

```
Layout
├─ WorkspaceProvider          loads people, cost centres and rates once
├─ Header
│  ├─ QueueCount              the number beside "Review"
│  ├─ PersonSwitcher
│  ├─ DemoControls            "Break it"
│  └─ ThemeToggle
├─ (current page)
│  ├─ OverviewPage            BudgetLedger, MonthlyChart, WaitingClaim
│  ├─ ReviewPage              QueueList, ReviewPane
│  │  └─ ReviewPane           ClaimSheet, BudgetImpactPanel, ReasonDialog
│  ├─ ClaimsPage              ClaimFilterBar (TreeSelect), ClaimsTable (ClaimRow)
│  ├─ ClaimPage               ClaimSheet
│  └─ NewClaimPage, EditClaimPage
│     └─ ClaimForm            LineFields (ReceiptInput), ClaimPreview
└─ Toaster
```

`ClaimSheet` and `ClaimForm` are each used by two pages. They take data and callbacks as props and do not know which page they are on.

## Where state lives

The first question for any piece of state is who else needs it.

| State                                        | Where           | Why                                                                    |
| -------------------------------------------- | --------------- | ---------------------------------------------------------------------- |
| Claims, budgets, the review queue            | RTK Query cache | The server owns it. We hold a copy that can go stale                   |
| Filters, sort order, selected claim, quarter | URL             | Can be shared, bookmarked, and survives a refresh                      |
| Current person, messages                     | Redux slices    | Needed by code outside React's tree: request headers and API callbacks |
| People, cost centres, rates                  | React Context   | Read by many screens, almost never changes                             |
| Form values                                  | React Hook Form | Changes on every keystroke, used by one form                           |
| Is this dialog open?                         | `useState`      | Nobody else cares                                                      |

The Redux store holds very little by hand. Most of what older apps put in Redux is a server cache, and RTK Query manages that.

## Data flow: approving a claim

```mermaid
sequenceDiagram
    actor V as Vikram
    participant P as ReviewPane
    participant C as RTK Query cache
    participant S as API
    V->>P: presses A
    P->>C: decideClaim(id, version 1)
    C-->>P: queue without the claim (at once)
    P->>V: next claim
    C->>S: POST /claims/id/decisions
    alt accepted
        S-->>C: 200, updated claim
        C->>S: refetch lists and budgets
        P->>V: "CLM-15003 approved"
    else someone acted first
        S-->>C: 409, changed by Meera Iyer
        C-->>P: claim goes back into the queue
        C->>S: refetch, so the queue shows the truth
        P->>V: "Meera Iyer acted on it first"
    end
```

## API design

| Request                                                                                 | Purpose                                         |
| --------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `GET /api/reference`                                                                    | People, cost centres, exchange rates            |
| `GET /api/overview?period=`                                                             | Budgets, monthly totals, longest-waiting claims |
| `GET /api/review-queue`                                                                 | What the caller can decide now, oldest first    |
| `GET /api/claims?search=&statuses=&costCentreIds=&flaggedOnly=&month=&sort=&direction=` | Filtered list of summaries                      |
| `GET /api/claims/:id`                                                                   | One full claim                                  |
| `GET /api/budgets/:costCentreId`                                                        | This quarter's budget for one cost centre       |
| `POST /api/claims`                                                                      | New claim                                       |
| `PUT /api/claims/:id` with `If-Match: <version>`                                        | Correct and resubmit                            |
| `POST /api/claims/:id/decisions`                                                        | Approve, reject, request changes, withdraw      |

Three choices matter:

- **Decisions are a resource, not a status change.** `POST .../decisions` with an action keeps the rules on the server. `PATCH { status: "approved" }` would let the browser choose the outcome.
- **Every error has a `code`.** `VERSION_CONFLICT`, `INVALID_FIELDS`, `NOT_ALLOWED`, `NOT_FOUND`, `SERVER_ERROR`. The screens switch on the code, never on the text.
- **Lists send summaries.** Expense lines and history are left out, so a 5,005-row answer stays small.

Every response is checked against a Zod schema when it arrives. If a server ever sends the wrong shape, the screen shows an error instead of `NaN`.

## Routing

[`src/app/routes.tsx`](../src/app/routes.tsx) lists every page. The overview, review and form pages load on demand, because the chart library (109 kB compressed) and the form library (22 kB) are not needed to open a claim.

The error boundary sits on a route without a path, inside the layout. If a page crashes, its content is replaced and the header keeps working.

## TypeScript

- **Types come from schemas.** `type Claim = z.infer<typeof claimSchema>`, so the type and the runtime check cannot disagree.
- **Unions model choices.** `LineItem` is a discriminated union on `category`. Inside `case 'lodging'` the compiler knows `nights` exists, and inside `case 'meals'` it knows `attendees` does.
- **The compiler checks completeness.** `Record<ClaimStatus, string>` fails to compile if a new status has no label. `assertNever` does the same for a `switch`.
- **No `any`, no `!`.** Both are lint errors. `noUncheckedIndexedAccess` makes `list[0]` possibly `undefined`, which it is.

## Forms

React Hook Form keeps values outside React state, so typing in one field does not re-render the others. Zod turns text into numbers and reports errors in the same step: `ClaimFormValues` (all text) goes in and `ClaimPayload` (numbers, only the relevant fields) comes out.

## Styling

Tailwind utilities on top of a small set of named colours in [`src/index.css`](../src/index.css). Components say `bg-sheet` or `text-pink-ink`, never a raw colour, so dark mode redefines one block of variables. The look comes from carbonless expense forms: carbon-blue ink, a white top sheet, canary for the claim in front of you, pink for a problem.

## Security

- A strict Content-Security-Policy with no inline scripts. `vite preview` sends the same headers as production, so the Playwright tests run under them.
- Permissions and totals are worked out again by the API. Hiding a button is a convenience, not protection.
- A hidden claim and a missing claim give the same `404`, so nobody can probe which claims exist.
- React escapes all text. There is no `dangerouslySetInnerHTML`.
- No secrets. Everything in a `VITE_` variable is public by design.

In the demo, the caller is identified by a plain header. A real API would use a signed session cookie.

## Decisions and alternatives

| Decision                               | Alternative                   | Why                                                                                                                         |
| -------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **RTK Query**                          | TanStack Query                | Both would work. The app also needs a little global state outside React's tree, and Redux Toolkit covers both with one tool |
| **Hand-written optimistic update**     | `patch.undo()`                | `undo()` restores the whole earlier list. With two decisions in flight, undoing one brings back the other                   |
| **Never retry a write**                | Retry everything              | After a dropped connection we cannot know whether the approval went through. The version check makes a manual retry safe    |
| **URL for filters**                    | `useState` or Redux           | A filtered list is something people send to each other                                                                      |
| **Virtualised table over all matches** | Pages of 50                   | Approvers scan and sort a whole period. For a much longer list, the next step is to fetch in chunks and keep the same table |
| **Own tree component**                 | A library                     | It is the hardest control here, and the logic is about 100 lines of testable functions                                      |
| **Native `<dialog>`**                  | A dialog library              | The browser already provides the focus trap, Escape, and an inert background                                                |
| **Whole paise**                        | Decimal numbers               | `1.15 * 100` is `114.99999999999999` in JavaScript                                                                          |
| **Mock Service Worker**                | JSON files, or a small server | Requests are real HTTP and show in the Network tab, and the same handlers run in the tests                                  |
| **Tailwind with own components**       | A component library           | Full control of markup and accessibility, and a smaller bundle                                                              |
| **Oxlint**                             | ESLint                        | `typescript-eslint` does not support TypeScript 7 yet                                                                       |
| **No React Compiler**                  | Compiler on                   | `memo` and `useMemo` are written by hand where they help, each with a reason                                                |

## Known limits

- No real server, sign-in or file upload. A receipt records its name and size only.
- The browser's own "find in page" cannot see rows that are not drawn. The search box is the replacement.
- Exchange rates are fixed samples.
- Tested in Chromium only. Safari and Firefox have not been tested.
- The demo API adds 164 kB (compressed) to the first load. A build with `VITE_API_MODE=live` leaves it out.
