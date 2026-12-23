# Setup and deployment

## You need

- **Node** 22.22.2 or newer, 24.15 or newer, or 26. Check with `node -v`. Version 23 and 25 are not supported by the test tools.
- **Git**
- **VS Code** with the recommended extensions (it offers them when you open the folder)

## Install and run

```bash
npm install
npm run dev
```

Open http://localhost:5173. Changes appear as you save.

## Commands

| Command                                               | Does                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`                                         | Development server                                                             |
| `npm run build`                                       | Checks types, then builds to `dist/`                                           |
| `npm run preview`                                     | Serves the build at http://localhost:4173 with the production security headers |
| `npm run check`                                       | Everything a pull request needs, except Playwright                             |
| `npm test`                                            | Unit and screen tests                                                          |
| `npm run test:e2e`                                    | Playwright. The first time, run `npx playwright install chromium`              |
| `npm run lint`, `npm run format`, `npm run typecheck` | One check at a time                                                            |

## Environment variables

None are required. To change one, copy `.env.example` to `.env.local`, which Git ignores.

| Variable            | Default | Meaning                                                                                                  |
| ------------------- | ------- | -------------------------------------------------------------------------------------------------------- |
| `VITE_API_MODE`     | `mock`  | `mock` runs the demo API in the browser. `live` leaves the demo out of the build and calls a real server |
| `VITE_API_BASE_URL` | `/api`  | Where the API is                                                                                         |

Anything that starts with `VITE_` ends up in the public JavaScript. Never put a secret there.

## Deploy to Vercel

`vercel.json` already holds the build settings, security headers, caching, and the rule that sends every address to the app.

1. Put the repository on GitHub.
2. At [vercel.com/new](https://vercel.com/new), sign in with GitHub and import the repository.
3. Change nothing and choose **Deploy**.
4. Open the address you get and run the checks below.

Every push to `main` deploys again, and every pull request gets its own preview address. Vercel's free Hobby plan is for non-commercial use, which covers a portfolio.

### Check the live site

- [ ] The overview shows numbers
- [ ] Refreshing on `/claims?flagged=1` shows the same filtered list, not a 404
- [ ] Approving a claim works, and it is still approved after a refresh
- [ ] **Break it → Someone else decides first** shows the conflict message
- [ ] The console (F12) has no errors
- [ ] It opens on your phone, also from a link inside another app
- [ ] `curl -I <address>` lists `content-security-policy`

Then put the address in `README.md` and in the **About** box of the GitHub repository.

### Deploy to Netlify instead

Build command `npm run build`, publish folder `dist`. Netlify does not read `vercel.json`, so add `public/_redirects` with the line `/* /index.html 200`, and copy the headers into `public/_headers`.

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request: one job for formatting, lint, types, unit tests and build, and one for Playwright. If Playwright fails, its report is attached to the run for 7 days.

## Troubleshooting

| Problem                                                                 | Likely cause and fix                                                                             |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `npm install` warns about the engine, or tests stop with a syntax error | Node is too old. Install Node 24                                                                 |
| The app stays on grey blocks                                            | The demo API did not start. Look for a red line in the console. Clear the site's data and reload |
| Old data after changing `src/mocks/seed.ts`                             | Choose **Break it → Reset demo data**                                                            |
| `mockServiceWorker.js` out of date after updating `msw`                 | `npx msw init public --no-save`                                                                  |
| `Executable doesn't exist` from Playwright                              | `npx playwright install chromium`                                                                |
| Port 4173 is already used                                               | Another preview is running. Stop it, then try again                                              |
| Playwright cannot download a browser on a locked-down computer          | Set `CHROMIUM_PATH` to an installed Chrome                                                       |
| `/claims` is a 404 on another host                                      | The host needs a rule that sends every address to `index.html`                                   |
| A page fails to open just after a deployment                            | The tab holds an old version whose files are gone. Reload                                        |
