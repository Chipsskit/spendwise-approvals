# SpendWise: expense claims and budget approvals

An approvals console for a company's expense claims. Employees submit claims, managers review them against the expense policy and the team budget, and finance gives large or problem claims a second look.

**Live demo:** https://spendwise-approvals.vercel.app

![Reviewing a claim: the queue on the left, the claim with its policy problems on the right, and the budget impact above the buttons](docs/screenshots/review.png)

## Try this first

1. **Review** a few claims with the keyboard: `J` and `K` move, `A` approves. The next claim is already there.
2. Choose **Break it → Someone else decides first**, then approve a claim. A colleague gets there before you, your approval is refused, and the screen corrects itself.
3. Change **Viewing as** to Ananya, start a new claim, and type a dinner for 3 people that cost ₹5,400 without a receipt.

There is no sign-in and no server. A demo API runs in your browser with a year of invented claims, and your changes stay in your browser.

## What it does

| Screen        | What you can do                                                                                                              |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Overview**  | See each team's approved, waiting and remaining budget. Open any month or team as a filtered list                            |
| **Review**    | Work through claims by mouse or keyboard, see policy problems beside each expense, and see what approving does to the budget |
| **Claims**    | Search, filter and sort 5,005 claims. Every filter is in the URL, so a view can be bookmarked or shared                      |
| **New claim** | Add expenses of six types in five currencies, with a live policy check and a draft that survives a closed tab                |
| **Claim**     | Read one claim with its full history. Its owner can withdraw it, or correct it when it is sent back                          |

It also works on phones, in a dark theme, and with a keyboard or screen reader.

## The engineering parts worth a look

- **Approvals feel instant and stay correct.** A decision updates the list before the server answers. If the server refuses, the claim returns to its place, even with other decisions in flight. RTK Query's built-in `undo()` gets that last case wrong, and [a test shows why](src/api/api.test.ts).
- **Two people, one claim.** Each decision carries the version the reviewer saw. A stale version gets a `409` and a message naming the colleague who acted first.
- **One rule book.** The [policy](src/domain/policy.ts), [workflow](src/domain/workflow.ts) and [money](src/domain/money.ts) rules are plain TypeScript with no React. The form uses them to warn. The API uses them again to decide.
- **5,005 rows, about 300 page elements.** The table draws only what is near the screen and is still a real `<table>`.
- **A cost-centre tree built from scratch.** Three-state checkboxes, full arrow-key support and the ARIA tree pattern.
- **Failures you can see.** The "Break it" menu turns on a slow network, conflicts and server errors.

## Measured results

Measured on 23 December 2026 against the production build, on a 2-core Linux container. [How they were measured](docs/06-quality-report.md).

|                                    | Result                                                                       |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| Unit and component tests           | 179 passing, 95.7% statement coverage                                        |
| Playwright tests                   | 56 passing, on desktop and phone sizes in Chromium                           |
| WCAG 2.2 AA (axe, automated rules) | 0 violations on 5 screens, light and dark, desktop and phone                 |
| Lighthouse, claims page            | Accessibility 100. Performance 100 on desktop, 88 to 94 on a simulated phone |
| Page elements with 5,005 claims    | 298, against 65,985 with every row drawn                                     |
| Re-sorting 5,005 claims            | 265 ms, against 1,616 ms (both include 180 ms of simulated network time)     |

## Stack

React 19, TypeScript 7 (strict), Vite 8, Redux Toolkit with RTK Query, React Router 8, React Hook Form with Zod, Tailwind CSS 4, TanStack Virtual, Recharts. Tests use Vitest, React Testing Library, Mock Service Worker, and Playwright with Gherkin features and axe.

[Why these and not others](docs/02-architecture.md#decisions-and-alternatives)

## Run it

Needs Node 22.22.2, 24.15 or 26 (or newer in those lines).

```bash
npm install
npm run dev              # http://localhost:5173
```

```bash
npm run check            # formatting, lint, types, unit tests, build
npx playwright install chromium
npm run test:e2e         # builds the app and runs the Playwright suite
```

## Documentation

1. [Project overview](docs/01-project-overview.md): the problem, the users, the scope
2. [Architecture](docs/02-architecture.md): structure, data flow, decisions and alternatives
3. [Features in detail](docs/03-features.md): how each part works, and where
4. [Testing](docs/04-testing.md): strategy, how to run and debug
5. [Setup and deployment](docs/05-setup-and-deployment.md)
6. [Quality report](docs/06-quality-report.md): what was checked, with results and known limits

## About the data

All people, teams, claims, budgets and exchange rates in the demo are invented.
