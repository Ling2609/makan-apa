# Makan Apa?

<img src="assets/favicon/favicon.svg" alt="Makan Apa rice-bowl logo" width="64" height="64">

**Hungry at APU? See what RM 8 gets you.**

Tap how much you can spend. Makan Apa? shows the food at the cafeteria that fits your money and your food rules, or picks one for you. **The stalls and prices are samples** until you type what you paid or paste in a stall's menu. It's made by a student and isn't an official APU service.

Built for students aged 18–24 in Malaysia. No sign-up, works offline, and everything stays on your device.

<img src="docs/screens/phone_campus.png" alt="The cafeteria list on a phone, with a drawing of each dish" width="260"> <img src="docs/screens/phone_tahan.png" alt="A Tahan plan on a phone: RM 23 can last 6 days" width="260"> <img src="docs/screens/phone_home.png" alt="The craving question on a phone: rice, noodles, or roti or bread" width="260"> <img src="docs/screens/phone_decided.png" alt="One decided meal on a phone" width="260">

## What it does

- **APU cafeteria** (the first screen): what's there now for the money you have. Mark a dish sold out, or add a stall's whole menu. Your price replaces the sample.
- **Tahan:** every meal until the next allowance. Food at home comes first, then one small shop, then meals out when there's money for it. Works with a stove or only a kettle.
- **Decide for me:** two taps about what sounds good, or "Anything lah" for none. The answer is one of about 25 meals you can buy at a stall, mamak, cafeteria or convenience store. It stays the same all day, never leads with what you ate yesterday, and only looks at money once you've set a budget.

- **Cook what I have:** tick your ingredients and get one dish with its steps, written for exactly what you ticked. Works with a stove or only a kettle.
- **Places you really eat:** add your own meals and prices and it picks from those too. Set a price limit, find a dish nearby in Google Maps, or say "Can't get this here" and it stops suggesting it.

Everything else is behind the **Menu** button:

- **My day:** the meals you accepted, money, and fruit and veg so far.
- **Pick with details** (from My day): picks for your kitchen, time and what's at home, with reasons and two backups.
- **Eating with friends:** one meal that fits everyone's rules.
- **Plan my week:** a weekly plan inside your budget with a shopping list by aisle, then a daily check-in once you start it.
- **Browse meals:** about 60 everyday Malaysian meals, and your saved ones.

Allergies are strict. Ten groups are covered (Malaysia's allergen list plus sesame, with shellfish split into prawn/crab and squid/cockles). Any meal that contains your allergen, or often does (sambal belacan, oyster sauce, ghee), is never suggested. Stall food has no label, so always ask the seller.

## Run it

```bash
npm run serve                      # http://localhost:8080 (needs only Node.js)
```

Or open `index.html` directly. Offline mode and installing as an app need the server or HTTPS.

## Tests

```bash
npm install
npx playwright install chromium    # first time only, or set CHROMIUM_PATH
npm run test:unit                  # 127 unit tests: Tahan plans followed to payday, craving picks, cooking from ingredients and a 30-day variety check, pick engine incl. an allergen sweep, money and variety, group picks, knowledge data, planner, check-in, collection filters and favourites
npm run test:e2e                   # 76 end-to-end tests: first run, Tahan, the decide and cook flows, pick → eat → Home, allergies on screen, friends, plan and check-in, every screen at 5 widths × light/dark (axe, overflow, 44px targets), security (CSP, hostile links, typed text and stored data), performance budgets and regressions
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
