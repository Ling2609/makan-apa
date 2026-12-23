# Testing Makan Apa?

Makan Apa? runs entirely in the browser: no server, no accounts, and everything is saved on the device. The tests are built around that. Run them all with:

```bash
npm ci
npx playwright install chromium   # or set CHROMIUM_PATH to an existing Chromium
npm test                          # unit + end-to-end
npm run test:design               # main screens, both themes, 5 widths
npm run test:tour-design          # the walkthrough, both themes
npm run test:organization         # shared brand and My day actions
```

CI (`.github/workflows/verify.yml`) runs `npm test` and the design audit on every pull request.

## What each kind of test covers

| Kind | Where | What it checks |
| --- | --- | --- |
| Unit | `tests/*.test.js` (145) | Donated boxes of up to 18 foods, leftover posts and cupboard lists carried in links (cut, damaged and hand-made ones too), the four-hour limit, QR codes, the cafeteria list (every allergy, food rule and meal time), pasted menus, a drawing for every dish, Tahan plans (made-up students followed to payday without running out or skipping), craving picks (every allergy set and food rule, 30 days of variety), usual meals and price limits, cooking from any mix of ingredients under every allergy, pick engine, allergen sweep over every allergy set × kitchen × diet × meal × mode, money and variety rules, group picks, knowledge data and its sources, planner, check-in, collection filters |
| Integration | `tests/v7`–`v10`, `collection.test.js` | Planner + prices + check-in together, a week that has to fit the budget, saved data read back by each screen |
| System / end-to-end | `tests/e2e/give`, `campus`, `tahan`, `decide`, `cook`, `flow`, `makan`, `features`, `v7`–`v10` | A real student's day in Chromium: setup, pick, log, plan, check in, friends, print, offline updates |
| Regression | `tests/e2e/regression.test.js` plus the `v7`–`v10` files | Each bug found in a review gets a test so it can't return |
| Security | `tests/e2e/security.test.js`, `flow.test.js` | CSP on both pages with no violations during a normal day; markup in links, search, a friend's name and saved data shown as text, never run; corrupted saved data falls back to a clean start; no requests to other sites |
| Performance | `tests/e2e/performance.test.js` | Landing under 700 KB, app under 1.2 MB and 40 requests, CSS + JS under 250 KB gzipped, no image over 300 KB, a pick under 500 ms, a week plan under 2 s, fifty picks in a row with no slowdown |
| Responsive | `responsive-light`, `responsive-dark`, `layout.test.js`, design audit | Every screen at 360, 390, 768, 1024 and 1440 px in light and dark: no sideways scroll, no clipped text, 44 px touch targets |
| Accessibility | every `checkScreen` call, tour tests, design audits | axe WCAG 2.2 AA with no serious or critical issues on every screen and theme; keyboard: Escape closes the walkthrough, focus returns |
| Usability walkthrough | done by hand with screenshots (see below) | A first-time student on a phone and on a laptop |

Load testing in the server sense doesn't apply: there is no backend, and the static files are served by GitHub Pages. The performance budgets and the fifty-picks run cover what a student's phone has to do.

## Results, 24 December 2026

| Suite | Result |
| --- | --- |
| Unit | 145 of 145 passed |
| End-to-end (system, regression, security, performance, responsive, accessibility) | 87 of 87 passed |
| Design audit | 300 of 300 screen × theme × width combinations passed |
| Walkthrough audit | 40 of 40 passed |
| Organization audit | passed |


## Bugs found and fixed in v2.2

1. **Last setup step had the wrong heading.** It said "Where do you eat and cook?" above the budget form, left over from when kitchen was a step. Headings are now keyed to each step. Test: `regression.test.js`.
2. **Buttons flickered under a resting mouse.** Buttons lifted 1 px on hover, so a pointer on the bottom edge made them jump up and down. This also made the walkthrough's Next button unclickable in the existing tour test, which had started failing. Buttons no longer move on hover; lifted cards keep an invisible strip under them. Test: `regression.test.js` and `tour.test.js`.
3. **No Content Security Policy.** Escaping was already correct everywhere we tried, but nothing stopped injected script if a future change missed it. Both pages now carry a CSP and a referrer policy. Test: `security.test.js`.
