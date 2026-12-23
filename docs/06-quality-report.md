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
| Unit and screen tests                       | 173 of 173 pass                  | `npm test`                                                                        |
| Playwright tests                            | 50 pass, 2 skipped               | `npm run test:e2e`. The skipped two are keyboard tests that only apply to desktop |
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
| 95.6%      | 88.7%    | 94.0%     | 96.7% |

## Accessibility

axe found no WCAG 2.0, 2.1 or 2.2 A or AA violations on five screens, in both themes, at two sizes, and with a menu, a dialog and form errors open. Lighthouse gives 100.

Automated rules find only some problems. Focus movement, the dialog's focus trap, the skip link and the tree's arrow keys have tests of their own. **No test was done with a real screen reader.**

## Performance

**The claims list, 5,005 claims.** Finance view, median of 7 runs. The second column is the same app with virtualisation switched off.

|                                                 | As built        | Every row drawn |
| ----------------------------------------------- | --------------- | --------------- |
| Elements on the page                            | 305             | 65,979          |
| Click "Amount" until the sorted list is painted | 263 ms          | 1,625 ms        |
| Longest single block of the main thread         | None over 50 ms | 980 ms          |

Both times include 180 ms of simulated network delay.

**Lighthouse, `/claims`, three runs each.**

|                           | Performance | Accessibility | Best practices | Largest paint | Blocking time |
| ------------------------- | ----------- | ------------- | -------------- | ------------- | ------------- |
| Desktop                   | 99, 99, 99  | 100           | 96             | 0.9 s         | 20 to 40 ms   |
| Simulated mid-range phone | 77, 80, 80  | 100           | 96             | 3.8 to 3.9 s  | 300 to 380 ms |

These runs were made before the security-policy fix and `robots.txt`, both of which Lighthouse had pointed out.

**Why the phone score is lower.** The first visit downloads the app (about 187 kB compressed) and the demo API (about 160 kB), and builds a year of claims in the browser. With a real server, the second and third parts disappear.

## Known limits

- Tested in Chromium only. Safari, Firefox and real phones have not been tested.
- The GitHub Actions workflow has not run yet. Its commands were run by hand.
- Performance was measured on one machine. Compare the two columns, not the exact numbers.
- There is no real server, sign-in or file upload. See [Known limits](02-architecture.md#known-limits).
