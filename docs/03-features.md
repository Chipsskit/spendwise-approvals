# Features in detail

Each section says what the feature does, why it exists, how it works, which files hold it, what can go wrong, and how it is tested.

1. [Reviewing claims](#1-reviewing-claims)
2. [Optimistic decisions and conflicts](#2-optimistic-decisions-and-conflicts)
3. [Policy and workflow rules](#3-policy-and-workflow-rules)
4. [The claims list](#4-the-claims-list)
5. [The cost-centre tree](#5-the-cost-centre-tree)
6. [The claim form](#6-the-claim-form)
7. [Money](#7-money)
8. [Overview and charts](#8-overview-and-charts)
9. [Switching person](#9-switching-person)
10. [Breaking it on purpose](#10-breaking-it-on-purpose)

---

## 1. Reviewing claims

**What it does.** Shows the queue beside one open claim. The reviewer approves, rejects or asks for changes, and the next claim opens by itself.

**Why.** Someone with 40 claims should not have to return to a list 40 times.

**Files.** `features/review/ReviewPage.tsx`, `ReviewPane.tsx`, `BudgetImpactPanel.tsx`, `ReasonDialog.tsx`, `ShortcutHelp.tsx`, `hooks/useHotkeys.ts`

**How it works.**

- The selected claim is in the URL: `/review/CLM-15001`. Refreshing or sharing the link opens the same claim.
- `SelectedClaim` is rendered with `key={claimId}`. A new key tells React to build a new pane instead of updating the old one, so an open dialog or half-typed reason can never carry over to the next claim.
- When a pane appears, focus moves to the claim's title so a screen reader announces it, and the next claim is fetched in advance (`usePrefetch`).
- `useHotkeys` adds one `keydown` listener for the page. It does nothing while someone is typing, holding Ctrl or Cmd, or answering a dialog.

```ts
useHotkeys(
  { a: approve, c: () => setReasonFor('request_changes'), r: () => setReasonFor('reject') },
  areShortcutsOn && permission.allowed,
)
```

**React concepts.** `key` as a reset button, custom hooks, `useEffectEvent`, refs for focus.

**Edge cases.** The last claim in the queue (falls back to the previous one). An open claim that is no longer in the queue. A budget that fails to load (the reviewer can still decide). Single-key shortcuts can be switched off, which WCAG 2.1.4 requires.

**Tests.** `ReviewPage.test.tsx`, `budgetImpact.test.ts`, `approve-claims.feature`.

---

## 2. Optimistic decisions and conflicts

**What it does.** The claim leaves the queue the moment you decide. If the server refuses, it comes back with the reason.

**Why.** Waiting even half a second per claim, 40 times, feels slow. But pretending success is dangerous, so the way back matters more than the way forward.

**Files.** `api/api.ts` (`decideClaim`), `features/review/useDecision.ts`, `api/problem.ts`, `mocks/handlers.ts` (`findClaimForChange`)

**How it works.**

1. `onQueryStarted` runs before the request is sent. It remembers the claim and removes it from the cached queue.
2. If the request succeeds, the updated claim is put in the cache.
3. If it fails, the claim is put back **by id**, sorted into place.
4. Either way, the lists and budgets are marked stale and fetched again.

**The subtle part.** RTK Query offers `patch.undo()` for step 3. It restores the whole list as it was before the change. Picture a queue of A, B, C:

| Moment                          | Correct queue | With `undo()`                                                   |
| ------------------------------- | ------------- | --------------------------------------------------------------- |
| Approve A                       | B, C          | B, C                                                            |
| Approve B, both still in flight | C             | C                                                               |
| A is refused                    | A, C          | **A, B, C**: B is back, though its approval is still on its way |

The test "leaves other decisions alone when one of two overlapping requests fails" was run against both versions. It fails with `undo()` and passes with the code here.

RTK Query also helps: it waits until every running request has finished before it refetches, so a refetch cannot bring back a claim whose decision is still travelling.

**Conflicts.** Each claim has a `version` that goes up by one on every change. A decision sends the version the reviewer saw. If the server's version is different, it answers `409 VERSION_CONFLICT` with the name of the person who acted. This is called optimistic concurrency control: no locks, just a check at the end.

**TypeScript.** `ApiProblem` is a discriminated union. Only a `VERSION_CONFLICT` has `changedBy`, and the compiler makes you check the code before you can read it. `toApiProblem(error: unknown)` turns HTTP errors, dropped connections, timeouts and malformed responses into that one type.

**Tests.** `api.test.ts` (overlapping requests, retries), `ReviewPage.test.tsx` (failure, conflict), `bad-days.spec.ts` (slow network, refused approval).

---

## 3. Policy and workflow rules

**What it does.** Finds problems in a claim, decides who must approve it, and decides who may do what.

**Files.** `domain/policy.ts`, `domain/workflow.ts`

**How the policy works.** Each rule is a function from a claim to a list of findings. All rules sit in one array:

```ts
const RULES: PolicyRule[] = [missingReceipt, possibleDuplicate, tooOld, mealOverCap, lodgingOverCap]

export const checkPolicy = (input: PolicyInput): Finding[] => RULES.flatMap((rule) => rule(input))
```

To add a rule, write one function and add it to the array. The form, the API and the screens pick it up.

The duplicate rule uses a `Map` keyed by date, category and amount. That is one pass, O(n), instead of comparing each line with every other, O(n²).

**How the workflow works.** It is a state machine: a table of which action is allowed in which status, and where it leads.

```ts
pending_manager: {
  approve: (claim) => (needsFinanceApproval(claim) ? 'pending_finance' : 'approved'),
  reject: 'rejected',
  ...
```

A pair missing from the table is an illegal move. `checkPermission` adds who is asking: their role, their cost centres, and whether the claim is their own.

**Why both sides run it.** The form runs the policy to warn early, and the screens run the permissions to hide buttons. The API runs both again, because anything in a browser can be changed by its user. The API also knows more: it can compare a claim with the person's earlier claims.

**Edge cases.** Exactly ₹500 needs a receipt and ₹499.99 does not. Exactly 60 days is fine and 61 is not. Exactly ₹50,000 goes to finance.

**Tests.** `policy.test.ts`, `workflow.test.ts`, `handlers.test.ts`.

---

## 4. The claims list

**What it does.** Searches, filters and sorts 5,005 claims.

**Files.** `features/claims/ClaimsPage.tsx`, `ClaimFilterBar.tsx`, `ClaimsTable.tsx`, `claimFilters.ts`, `useClaimFilters.ts`

**Filters in the URL.** `parseFilters` reads the address and `toSearchParams` writes it. The address is the only copy, so the screen and the URL cannot disagree. Anyone can type anything into a URL, so each value has a fallback through Zod's `.catch()`: `?month=2026-13` shows every month instead of crashing.

**Search without a request per letter.** The box shows each letter at once from its own state. `useDebouncedValue` waits for a 250 ms pause and then updates the URL.

**Virtualisation.** Drawing 5,005 rows creates 65,979 page elements. The table draws the rows near the screen plus a few either side, about 300 elements in all. Two empty rows above and below take up the height of everything else, so the scrollbar is right.

It stays a real `<table>` with `aria-rowcount` and `aria-rowindex`, so a screen reader still says "row 340 of 5,006".

**`memo` on the row.** Scrolling re-renders the table many times a second. `ClaimRow` is wrapped in `memo`, so a row already on screen is skipped. That only works because its props stay the same between renders.

**No flicker.** `data` in RTK Query keeps the last result while new filters load, so the old rows stay, slightly faded, until the new ones arrive.

**Edge cases.** No matches (offers to clear the filters). An employee with no claims at all (a different message). Loading fails (offers another try). Going back from a claim returns to the same scroll position.

**Tests.** `claimFilters.test.ts`, `ClaimsPage.test.tsx`, `claims-list.spec.ts`.

---

## 5. The cost-centre tree

**What it does.** Chooses teams at any level. Ticking "Engineering" ticks everything below it. A partly ticked parent shows a dash.

**Files.** `domain/tree.ts` (logic), `components/ui/TreeSelect.tsx` (control)

**The key decision: store only the leaves.** The obvious design stores a ticked flag on every node and keeps parents and children in step. That is where bugs come from. Here only the lowest-level ids are stored, and a parent's state is **worked out**: no leaves ticked is unchecked, all is checked, some is mixed. A parent and its children can never disagree, because the parent has no state of its own.

**A short URL.** `compressSelection` turns "every leaf under Engineering" into `centre=eng`. `expandSelection` does the reverse and ignores ids that no longer exist.

**Keyboard.** It follows the ARIA tree pattern. Tab reaches the tree once (this is called a roving tabindex: one item has `tabIndex=0`, the rest `-1`).

| Key          | Does                                   |
| ------------ | -------------------------------------- |
| Down, Up     | Next or previous visible item          |
| Right        | Opens a branch, then steps into it     |
| Left         | Closes a branch, or goes to the parent |
| Home, End    | First or last item                     |
| Space, Enter | Ticks or unticks                       |
| Escape       | Closes and returns focus to the button |

**TypeScript.** The functions are generic: `buildTree<T extends TreeItem>(items: readonly T[]): TreeNode<T>[]`. Give it cost centres and you get back nodes of cost centres, budgets included.

**Tests.** `tree.test.ts`, `TreeSelect.test.tsx`.

---

## 6. The claim form

**What it does.** Writes or corrects a claim with any number of expenses.

**Files.** `features/claim-form/*`

**Fields that depend on each other.** Lodging asks for nights, meals for people, own vehicle for distance. `useFieldArray` manages the list of expenses. `useWatch` follows one expense's type, so only that expense re-renders when it changes.

**From text to numbers.** Inputs hold text. The schema checks the text and converts it:

```
"1,250.50" + INR  →  { amountMinor: 125050, amountPaise: 125050 }
```

The schema is a discriminated union on the expense type, so "nights" is required for lodging and dropped for everything else.

**Live policy check.** `ClaimPreview` is a separate component that watches the expenses. A keystroke re-renders that panel and not the form. `useDeferredValue` lets React finish the typing first.

**Drafts.** `useDraftAutosave` saves to `localStorage` half a second after the last change. On opening, the draft is checked against a schema, because it may come from an older version of the app. After a successful submit it is deleted.

**Receipts.** A browser never lets code set a file input's value, so it cannot be a controlled input. `useController` keeps the file's name and size in the form, and the input itself stays uncontrolled.

**Server errors.** If the API rejects a field, its message appears on that field and focus moves there. Everything typed stays.

**Edge cases.** Yen has no decimals. A future date. A 5 MB limit on receipts. A draft that cannot be read. Removing an expense moves focus to a sensible place instead of losing it.

**Tests.** `claimFormSchema.test.ts`, `ClaimForm.test.tsx`, `submit-claims.feature`.

---

## 7. Money

**Files.** `domain/money.ts`

Computers store decimals in binary, and most decimal fractions do not fit exactly. In JavaScript `1.15 * 100` is `114.99999999999999`. So amounts are whole numbers of the smallest unit: ₹1,250.50 is `125050` paise.

`parseAmount` works on the text itself. It splits "1250.50" at the point and joins the digits, so the value is never a decimal number at any moment.

`Intl.NumberFormat('en-IN')` groups digits the Indian way: ₹12,34,567.00. Formatters are slow to create and fast to use, so each is created once and kept.

**Tests.** `money.test.ts`.

---

## 8. Overview and charts

**What it does.** Answers "how much of the budget is gone?" in one sentence, then shows it by team and by month.

**Files.** `features/overview/*`

**Budgets are a table first.** Each bar repeats numbers written in the same row, so nothing depends on seeing colour. All bars share one scale, so the budget line falls in the same place in every row.

**The monthly chart is a way in.** Clicking a bar opens that month's claims. The chart itself is hidden from screen readers, and the same numbers are offered as a table of links under "Show as a table".

`getNiceTicks` picks round axis labels: 0, 10, 20, 30 and not 0, 6.5, 13, 19.5.

**Tests.** `summarise.test.ts`, `niceTicks.test.ts`, `App.test.tsx`, `claims-list.spec.ts`.

---

## 9. Switching person

**What it does.** Lets a visitor act as an employee, a manager or finance.

**Files.** `app/store.ts`, `api/sessionSlice.ts`, `app/Layout.tsx`, `features/workspace/`

Changing person must not leave anything behind. A listener in the store reacts to `userSwitched` and clears the whole request cache. `<main key={userId}>` rebuilds the page, so no form or selection survives. The list of people is the same for everyone, so it is put back at once to avoid a blank screen.

**Tests.** `App.test.tsx`: "forgets what the previous person could see".

---

## 10. Breaking it on purpose

**What it does.** Turns on a slow network, a conflict, or server errors.

**Files.** `mocks/scenario.ts`, `mocks/handlers.ts`, `features/demo/`

Error handling is easy to claim and hard to show. Here anyone can check it in ten seconds. The conflict is real, not a canned answer: the demo API lets a colleague act on the claim first, and the ordinary version check then refuses yours.

One rule came from a bug found while building: the list of people always loads, even in "Loading fails" mode. Without it there was no header, and so no way to switch the failure off.

**Without service workers.** The demo API normally runs through a service worker. In-app browsers on iPhones do not have them, and people often open links there. If the worker cannot start, the same handlers answer through `fetch`. A Playwright test removes service workers and checks that the app still loads.
