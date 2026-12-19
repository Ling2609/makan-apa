# Makan Apa?

<img src="assets/favicon/favicon.svg" alt="Makan Apa rice-bowl logo" width="64" height="64">

**Can't decide what to eat? One pick, with the reasons.**

Makan Apa? picks one meal that fits your budget, allergies, halal or vegetarian rules, kitchen, the time you have, what's at home and what you've already eaten today. You get one pick, why it fits, and two backups, not a list of fifty options.

Built for students aged 18–24 in Malaysia. No sign-up, works offline, and everything stays on your device.

<img src="docs/screens/phone_pick.png" alt="A meal pick on a phone" width="260">

## What it does

- **Pick for me:** one meal for breakfast, lunch, dinner or a snack, from about 60 everyday Malaysian meals, with the price, the time, up to three reasons and the usual allergens. **Not this** tells it why (too pricey, not in the mood, don't have the stuff, never again) and the next pick listens. Eating with friends combines everyone's rules.
- **Log it:** "I'll eat this" adds the meal to today. Home shows today's meals, money left this week and fruit and veg so far.
- **Plan my week:** a weekly plan inside your budget with a shopping list by aisle, then a daily check-in once you start it.
- **Browse:** search the meal collection, filter by price or meal time, and save favourites.

Allergies are strict. Ten groups are covered (Malaysia's allergen list plus sesame, with shellfish split into prawn/crab and squid/cockles). Any meal that contains your allergen, or often does (sambal belacan, oyster sauce, ghee), is never suggested. Stall food has no label, so always ask the seller.

Setup is three short questions (food rules, allergies, budget). A four-step walkthrough is available from Home or Setup, and you can skip it.

## Run it

```bash
npm run serve                      # http://localhost:8080 (needs only Node.js)
```

Or open `index.html` directly. Offline mode and installing as an app need the server or HTTPS.

## Tests

```bash
npm install
npx playwright install chromium    # first time only, or set CHROMIUM_PATH
npm run test:unit                  # 91 unit tests: pick engine incl. an allergen sweep, money and variety, group picks, knowledge data, planner, check-in, collection filters and favourites
npm run test:e2e                   # 55 end-to-end tests: first run, pick → eat → Home, allergies on screen, friends, plan and check-in, every screen at 5 widths × light/dark (axe, overflow, 44px targets), security (CSP, hostile links, typed text and stored data), performance budgets and regressions
npm run test:design                # main screens in both themes
npm run test:tour-design           # the walkthrough in both themes
npm run data                       # rebuild js/knowledge.js from js/knowledge.json and js/swapsdata.json
```

## Docs

- Project report (problem, users, research with sources, testing, limits): [`docs/PROJECT_REPORT.md`](docs/PROJECT_REPORT.md)
- Change list: [`CHANGES.md`](CHANGES.md)
- What each kind of test covers, and the latest results: [`docs/TESTING.md`](docs/TESTING.md)
- Publishing on GitHub Pages: [`docs/GITHUB_PAGES.md`](docs/GITHUB_PAGES.md)
- Notes from earlier versions: [`docs/history/`](docs/history/)

## Credits

Makan Apa? by [Ling2609](https://github.com/Ling2609).
It started from [Eat For Tomorrow](https://github.com/sevenpluseight/eat-for-tomorrow), a hackathon game by team Keluar ([Ling2609](https://github.com/Ling2609) and [sevenpluseight](https://github.com/sevenpluseight)).
Makan Apa? was built independently, without the other contributor. MIT licence.
