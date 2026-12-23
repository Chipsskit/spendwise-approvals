# Quality report

Date: 23 December 2026. Everything here was run, not estimated. Machine: 2-core Linux container, Node 22.24, Chrome 159.

## Checklist

| Question                                    | Result                           | How it was checked                                                                |
| ------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------- |
| Does the app run?                           | Yes                              | Development server and production build                                           |
| Does the production build succeed?          | Yes                              | `npm run build`                                                                   |
| TypeScript errors?                          | 0                                | `tsc -b`, strict mode                                                             |
| Lint errors or warnings?                    | 0                                | `oxlint --max-warnings 0`                                                         |
| Known vulnerable packages?                  | 0                                | `npm audit`                                                                       |
| Unit and screen tests                       | 179 of 179 pass                  | `npm test`                                                                        |
| Playwright tests                            | 51 pass, 2 skipped               | `npm run test:e2e`. The skipped two are keyboard tests that only apply to desktop |
| Console errors on a normal visit?           | None                             | Playwright visits every main page and fails on any error                          |
| Security policy violations?                 | None                             | The same test listens for them                                                    |
| Phone and desktop layouts                   | No sideways scrolling on 6 pages | Playwright at Pixel 7 size, and screenshots                                       |
| Are forms validated?                        | Yes                              | In the browser and again in the API                                               |
| Loading, empty and error states?            | On every page that loads data    | `Loading`, `EmptyState` and `QueryError`, with tests                              |
| Are the main journeys covered?              | Yes                              | 9 Gherkin scenarios, see [Testing](04-testing.md#scenarios-covered)               |
| Does it still work without service workers? | Yes                              | Playwright test                                                                   |

## Coverage

| Statements | Branches | Functions | Lines |
| ---------- | -------- | --------- | ----- |
| 95.7%      | 88.8%    | 94.1%     | 96.8% |

## Accessibility

axe found no WCAG 2.0, 2.1 or 2.2 A or AA violations on five screens, in both themes, at two sizes, and with a menu, a dialog and form errors open. Lighthouse gives 100.

Automated rules find only some problems. Focus movement, the dialog's focus trap, the skip link and the tree's arrow keys have tests of their own. **No test was done with a real screen reader.**

## Performance

**The claims list, 5,005 claims.** Finance view, median of 7 runs. The second column is the same app with virtualisation switched off.

|                                                 | As built        | Every row drawn |
| ----------------------------------------------- | --------------- | --------------- |
| Elements on the page                            | 298             | 65,985          |
| Click "Amount" until the sorted list is painted | 265 ms          | 1,616 ms        |
| Longest single block of the main thread         | None over 50 ms | 973 ms          |

Both times include 180 ms of simulated network delay.

**Lighthouse, `/claims`, three runs each.**

|                           | Performance   | Accessibility | Best practices | Largest paint | Blocking time |
| ------------------------- | ------------- | ------------- | -------------- | ------------- | ------------- |
| Desktop                   | 100, 100, 100 | 100           | 100            | 0.3 s         | 10 ms         |
| Simulated mid-range phone | 93, 88, 94    | 100           | 100            | 1.0 to 2.1 s  | 290 to 390 ms |

An earlier build scored 77 to 80 on the phone. Part of the rise is not a real speed-up: the largest thing on the page is now the demo notice, which appears before the table does. The time the main thread is blocked did not change.

**Where the phone's time goes.** The first visit downloads the app (188 kB compressed) and the demo API (164 kB), and builds a year of claims in the browser. With a real server, the second and third parts disappear.

## Known limits

- Tested in Chromium only. Safari, Firefox and real phones have not been tested.
- The GitHub Actions workflow has not run yet. Its commands were run by hand.
- Performance was measured on one machine. Compare the two columns, not the exact numbers.
- There is no real server, sign-in or file upload. See [Known limits](02-architecture.md#known-limits).
