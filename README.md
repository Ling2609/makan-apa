# Makan Apa?

<img src="assets/favicon/favicon.svg" alt="Makan Apa rice-bowl logo" width="64" height="64">

**Got food? Need food? Start here.**

Good food gets thrown away while people nearby go without. Makan Apa? helps the food that's already here get eaten: a donated box before it spoils, what's left after an event, and what's inside a free food cupboard. It works towards [SDG 2, Zero Hunger](https://sdgs.un.org/goals/goal2). It's made by a student and isn't an official APU service.

No sign-up and no server. It works offline, and everything stays on your device until you send a link yourself.

<img src="docs/screens/phone_start.png" alt="The first screen on a phone: What food do you have, or need?" width="260"> <img src="docs/screens/phone_box.png" alt="Masak Apa: tapping what came in a donated box" width="260"> <img src="docs/screens/phone_dishes.png" alt="The dishes that use the whole box, with what spoils first at the top" width="260"> <img src="docs/screens/phone_dapur.png" alt="Listing what's inside a food cupboard" width="260">

## What it does

- **Masak Apa** (Malay and English): tap what came in the box and what's soft already. You get dishes that use all of it, with what spoils first at the top. Volunteers can print recipe cards to put in the boxes, each with a code that opens the app with that box filled in. Anything that isn't one of the 18 foods has a way to cook it too.
- **Jom Habis:** say what's left, where, when it was cooked and until when. You get a link and a QR code to put in the group chats people already use. It shows a countdown, allergens and halal status. Cooked food never runs past four hours after cooking; bread, fruit and packed food can run until tomorrow.
- **Dapur:** whoever runs a food cupboard lists what's inside and prints a code for the door. Students see what's there and ask for it in a private message. When they've collected it, one tap on that message takes it off the list.

The posts and lists travel inside their own links, so there's nothing to host and no account. It also means a link can't be changed after it's sent: update the list, then share or print it again.

And for your own meals:

- **APU cafeteria:** what's there now for the money you have. Mark a dish sold out, or add a stall's whole menu. **The stalls and prices are samples**; your price replaces them.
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
npm run test:unit                  # 149 unit tests: boxes of up to 18 foods, leftover and cupboard links incl. hostile ones, QR codes, Tahan plans followed to payday, craving picks, cooking from ingredients and a 30-day variety check, pick engine incl. an allergen sweep, money and variety, group picks, knowledge data, planner, check-in, collection filters and favourites
npm run test:e2e                   # 92 end-to-end tests: first run, a donated box, leftovers, a food cupboard, Tahan, the decide and cook flows, pick → eat → Home, allergies on screen, friends, plan and check-in, every screen at 5 widths × light/dark (axe, overflow, 44px targets), security (CSP, hostile links, typed text and stored data), performance budgets and regressions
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
