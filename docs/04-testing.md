# Testing

## Strategy

Each kind of test answers a different question. Most of the tests are in the first two groups, because they are fast and say exactly what broke.

| Level               | Question                                                                        | Tools                              | Count |
| ------------------- | ------------------------------------------------------------------------------- | ---------------------------------- | ----- |
| **Rules**           | Is this calculation right, at its limits?                                       | Vitest                             | 103   |
| **Screens and API** | Does the app do the right thing for a user, including when the server does not? | Vitest, React Testing Library, MSW | 70    |
| **Journeys**        | Can a person finish the job in a real browser?                                  | Playwright, Gherkin                | 9     |
| **Qualities**       | Is it accessible, resilient, and usable on a phone?                             | Playwright, axe                    | 42    |

### Principles

- **Test what a user can notice.** Tests find elements by role and name (`getByRole('button', { name: 'Approve' })`), the way a screen reader does. If that fails, a user probably has a problem too. It caught one here: a button read out as "Removeexpense 2".
- **Mock the network, not the code.** Component tests render the whole app and make real `fetch` calls to the demo API. No component or hook is replaced by a fake.
- **Prove that a test can fail.** The test for overlapping decisions first passed against broken code, because the two decisions did not really overlap. It was rewritten until it failed for the right reason. Later, ten bugs were planted one at a time: four went unnoticed, one of which would have shown one person's claims to another. Each now has a test.
- **Stop the clock.** Tests run on 15 December 2026, so "27 days" is the same on every run.

## Rule tests

Plain functions with plain data. They aim at boundaries: exactly ₹500, day 60 and day 61, a zero budget, yen without decimals.

```ts
it('needs one from exactly ₹500', () => {
  expect(ruleIds([buildOtherLine({ receipt: null, amountPaise: rupees(500) })])).toEqual([
    'missing-receipt',
  ])
  expect(ruleIds([buildOtherLine({ receipt: null, amountPaise: rupees(500) - 1 })])).toEqual([])
})
```

Builders in `src/test/builders.ts` fill in everything a test does not care about.

## Screen tests

`renderApp(url, options)` in `src/test/renderApp.tsx` starts the whole app at an address, as a chosen person, with a chosen failure:

```ts
const { user, db } = renderApp(`/review/${LUNCH_CLAIM}`, { scenario: 'conflict' })
await user.click(await screen.findByRole('button', { name: 'Approve' }))
expect(await screen.findByText(/Meera Iyer acted on it first/)).toBeVisible()
```

It returns the demo database too, so a test can check both what the screen says and what was saved.

`handlers.test.ts` is a contract test: it describes what any real server would have to do to replace the demo API.

## Journeys in Gherkin

`e2e/features/*.feature` are written in the words of the business, so someone who does not read code can check them:

```gherkin
Scenario: A colleague decides first
  Given a colleague acts on every claim just before Vikram does
  And Vikram is reviewing "Team lunch after the release"
  When he approves it
  Then he is told "Meera Iyer acted on it first. The list now shows the latest version."
```

`playwright-bdd` turns each scenario into an ordinary Playwright test. Three parts work together:

- **Features** say what should happen.
- **Steps** (`e2e/steps/steps.ts`) connect each sentence to code.
- **Page objects** (`e2e/pages/`) know where things are on a screen. If a label changes, one file changes.

`openAs` in `e2e/fixtures.ts` does the job of a login fixture: it opens the app as one person on a fixed date.

Technical checks are plain Playwright specs and not Gherkin. "No WCAG violations in the dark theme" gains nothing from Given, When, Then.

## Scenarios covered

| Area          | Covered                                                                                                                     |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Approving     | Ordinary claim, claim that needs finance, keyboard only, reject with a reason                                               |
| Failing       | Refused approval, conflict, two overlapping decisions, slow network, page that will not load and then does                  |
| Form          | Every empty field, each expense type, live warnings, server-side field error, drafts, correcting a returned claim           |
| List          | Filters in the URL, shared link, sorting, first and last of 5,005 rows, going back to the same place                        |
| Access        | Hidden claims, wrong role, own claim, switching person                                                                      |
| Accessibility | axe on 5 screens in 2 themes and 2 sizes, open dialogs and menus, form errors, focus trap, skip link                        |
| Environment   | No service workers, no storage, no console errors, nothing blocked by the security policy, no sideways scrolling on a phone |

## Coverage

95.7% of statements, 88.8% of branches (23 December 2026). Run `npm run test:coverage` for a new report in `coverage/index.html`.

Coverage shows what was never run. It does not show that a result was checked. The lowest file is `MonthlyChart.tsx`: the test environment has no layout engine, so Recharts draws nothing there. A Playwright test clicks the real chart instead.

## Running tests

| Command                                    | Does                                          |
| ------------------------------------------ | --------------------------------------------- |
| `npm test`                                 | All unit and screen tests once                |
| `npm run test:watch`                       | Reruns what you change                        |
| `npx vitest run src/domain/policy.test.ts` | One file                                      |
| `npx vitest run -t "puts the claim back"`  | Tests with that name                          |
| `npm run test:coverage`                    | With a coverage report                        |
| `npm run test:e2e`                         | Builds the app and runs Playwright            |
| `npm run test:e2e:ui`                      | Playwright's visual mode                      |
| `npx playwright test --project=phone`      | One project: `journeys`, `desktop` or `phone` |

After changing a `.feature` file by hand and running Playwright directly, run `npx bddgen` first.

## When a test fails

**A screen test cannot find an element.** Read the list of roles printed with the error: the element is often there under another name. Add `screen.debug()` before the failing line to see the page.

**It passes alone and fails with the others.** Something is shared. Look for a missing `await`, or a request still running from the test before.

**A Playwright test fails.** Open the recording:

```bash
npx playwright show-report
```

Click the failed test, then its trace. You can step through every action, with the page, console and network at each moment.

**It fails only sometimes.** Do not add a fixed wait. Find what the test should wait for, and wait for that: `await expect(locator).toBeVisible()` tries again until it is true.

## Bugs these tests found

| Bug                                                                                     | Found by                                             |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Closing a dialog lost keyboard focus, because React had removed it before `close()` ran | Playwright. The unit-test environment cannot show it |
| "Remove" and "expense 2" were read as one word                                          | A `getByRole` query                                  |
| Zod's start-up check broke the Content-Security-Policy                                  | Lighthouse, then a new Playwright check              |
| "Loading fails" mode locked the visitor out                                             | Looking at a screenshot. A test now covers it        |
