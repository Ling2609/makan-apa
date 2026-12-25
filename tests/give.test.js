// Food that already exists: what to cook from a donated box, a post about leftovers, a food cupboard's list, and the
// links and codes that carry them. Links come from strangers, so most of this is about what they can't do.
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../js/give.js");
const { GiveArt } = require("../js/giveart.js");

const FOODS = Object.keys(G.BOX_FOODS), KITCHEN = Object.keys(G.BOX_KITCHEN);
const NOW = Math.floor(new Date("2026-12-23T14:00:00").getTime() / 60000);
const post = over => ({ kind: "cooked", food: "Nasi lemak ayam", n: 30, where: "Block B lobby", cooked: NOW - 60, until: NOW + 90, halal: "yes", has: ["peanut", "egg"], unsure: false, phone: "", by: "Photography Club", ...over });
const cupboard = over => ({ name: "Dapur APU", where: "Level 3", open: "weekdays", phone: "012-345 6789", day: "2026-12-23", items: [{ n: "Rice", q: 6 }, { n: "Eggs", q: 30 }], ...over });

test("every box can be cooked with nothing left over, whatever is in the kitchen, and each food is used once", () => {
  // Every box of up to three foods, every box missing up to three, and a spread of the 262,143 in between (all of them were checked once by hand)
  const boxes = Array.from({ length: (1 << FOODS.length) - 1 }, (_, i) => i + 1).filter(m => { let n = 0; for (let b = m; b; b &= b - 1) n++; return n <= 3 || n >= FOODS.length - 3 || m % 37 === 0; });
  assert.ok(boxes.length > 8000);
  const kitchens = [[], KITCHEN, ...KITCHEN.map(k => [k])];
  boxes.forEach((mask, i) => [kitchens[0], kitchens[1 + i % (kitchens.length - 1)]].forEach(home => {
    const box = FOODS.filter((x, j) => mask >> j & 1), { meals, left } = G.planBox(box, [], home);
    if (left.length) assert.fail(`${box} with ${home} leaves ${left}`);
    const used = meals.flatMap(m => m.use);
    if (used.length !== box.length || new Set(used).size !== box.length) assert.fail(`${box} with ${home} uses ${used}`);
    if (meals.some(m => m.extra.some(x => !home.includes(x)))) assert.fail(`${box} asks for something that isn't in ${home}`);
  }));
});

test("what is soft or spoils first is cooked first", () => {
  assert.ok(G.planBox(["labu", "bayam"], [], []).meals[0].use.includes("bayam"));
  assert.ok(G.planBox(["labu", "bayam"], ["labu"], []).meals.findIndex(m => m.use.includes("labu")) === 0, "a soft pumpkin jumps the queue");
});

test("every dish's steps read completely in both languages, with the same number of steps", () => {
  FOODS.flatMap((a, i) => [[a], ...FOODS.slice(i + 1).flatMap((b, j) => [[a, b], ...FOODS.slice(i + j + 2).map(c => [a, b, c])])]).forEach(box => [[], ["telur", "bilis"], KITCHEN].forEach(home => G.planBox(box, [], home).meals.forEach(m => {
    const ms = G.boxSteps(m, 0), en = G.boxSteps(m, 1);
    assert.ok(ms.length >= 2 && ms.length === en.length, m.d.id);
    ms.concat(en).forEach(s => assert.doesNotMatch(s, /[{}]|undefined|\s,|  /, `${m.d.id}: ${s}`));
  })));
});

test("a dish says when it brings in egg, fish, wheat or soy", () => {
  const with1 = (box, home) => G.planBox(box, [], home).meals.flatMap(G.boxContains);
  assert.deepEqual(with1(["bayam", "tomato"], []), []);
  assert.ok(with1(["bayam", "tomato"], ["telur"]).includes("egg"));
  assert.ok(with1(["roti"], []).includes("gluten"), "bread is wheat");
  G.planBox(FOODS, [], KITCHEN).meals.forEach(m => m.extra.forEach(x => { if (x !== "beras" && x !== "dal") assert.ok(G.boxContains(m).length, `${m.d.id} with ${x}`); }));
});

test("a saved box keeps only foods it knows", () => {
  assert.deepEqual(G.validateBox({ box: ["bayam", "bayam", "constructor", 4, "<b>"], soft: ["bayam", "labu"], home: ["telur", "x"], total: 99, lang: 0 }), { box: ["bayam"], soft: ["bayam"], home: ["telur"], skip: [], total: 1, lang: 0, card: "" });
  [null, [], "x", { box: "bayam" }].forEach(v => assert.deepEqual(G.validateBox(v).box, []));
});

test("a post survives its link, in any language", () => {
  [post(), post({ food: "鸡饭 🍗 & <b>satay</b>", by: "" }), post({ has: G.JOM_ALLERGENS, unsure: true, halal: "ask" })].forEach(p => assert.deepEqual(G.readPost(G.packPost(p)), p));
  assert.match(G.packPost(post()), /^[\w-]+$/, "nothing a chat app would cut the link at");
});

test("broken, cut and hostile links open nothing", () => {
  const s = G.packPost(post());
  ["", null, "x", s.slice(0, -9), `${s}!`, "a".repeat(5000), G.givePack({ food: "x" }), G.givePack([2]), G.givePack([1]), G.givePack(null)].forEach(v => assert.equal(G.readPost(v), null, String(v).slice(0, 20)));
  assert.equal(G.readCupboard(s), null, "a post isn't a cupboard");
  assert.equal(G.readPost(G.packCupboard(cupboard())), null, "and a cupboard isn't a post");
  assert.equal(G.giveText("Nasi\u202EkameL\n\n  now\u0000", 60), "Nasi kameL now", "no reversed text, line breaks or control characters");
  assert.equal([...G.giveText("🍗".repeat(90), 60)].length, 60);
  assert.equal(G.giveText("👩‍🍳 Kak Ani", 60), "👩‍🍳 Kak Ani", "an emoji made of two stays whole");
  ["\u3164", "\u2800 \uffa0", "\ud83c"].forEach(v => assert.equal(G.giveText(v, 60), "", "a name that looks empty is empty"));
});

test("a post can't run past four hours after cooking, however it's made", () => {
  assert.equal(G.packPost(post({ until: post().cooked + G.JOM_HOURS * 60 + 1 })), null);
  assert.ok(G.packPost(post({ until: post().cooked + G.JOM_HOURS * 60 })));
  assert.equal(G.readPost(G.givePack([1, "Rice", 5, "Here", NOW, NOW + 600, 0, 0, 0, ""])), null, "not even in a hand-made link");
  const at = (c, u, now = "2026-12-23T14:00:00") => G.jomTimes(c, u, new Date(now));
  assert.deepEqual(at("13:00", "16:00"), { cooked: NOW - 60, until: NOW + 120 });
  assert.match(at("13:00", "17:30").error, /earlier time/);
  assert.match(at("09:30", "15:00").error, /over 4 hours ago/);
  assert.match(at("12:00", "13:30").error, /already passed|earlier/);
  assert.deepEqual([at("16:30", "18:00").at, at("13:00", "12:00").at, at("13:00", "13:00").at], ["cooked", "until", "until"], "the answer that's wrong is the one it points at");
  assert.match(at("16:30", "18:00").error, /hasn't come yet/);
  assert.match(at("13:00", "12:00").error, /before the food came off/);
  assert.match(at("", "15:00").error, /off the heat/);
  assert.match(at("13:00", "").error, /until when/);
  const late = at("23:40", "01:30", "2026-12-24T00:20:00");
  assert.equal(late.until - late.cooked, 110, "cooked before midnight, collected after");
  const early = at("22:30", "00:30", "2026-12-23T23:00:00");
  assert.equal(early.until - early.cooked, 120, "or posted before midnight");
});

test("a post warns about this person's own allergies and food rules", () => {
  const kinds = (p, d) => G.jomWarnings(post(p), d && { halal: false, vegetarian: false, allergies: [], ...d }).map(w => w.id || w.kind);
  assert.deepEqual(kinds({}, null), []);
  assert.deepEqual(kinds({}, { allergies: ["egg", "milk"] }), ["egg"]);
  assert.deepEqual(kinds({ has: [], unsure: true }, { allergies: ["milk"] }), ["unsure"]);
  assert.deepEqual(kinds({ halal: "no" }, { halal: true }), ["nothalal"]);
  assert.deepEqual(kinds({ halal: "ask" }, { halal: true }), ["askhalal"]);
  assert.deepEqual(kinds({}, { noBeef: true }), ["beef"]);
});

test("finished posts and damaged ones drop out of the list on their own", () => {
  const live = G.packPost(post()), old = G.packPost(post({ cooked: NOW - 200, until: NOW - 1 }));
  assert.deepEqual(G.validateJom({ seen: [live, live, old, "x", 5], mine: "x" }, NOW), { seen: [live], mine: [], last: { by: "", where: "", phone: "" }, log: [] });
});

test("a cupboard's list survives its link, leaves out what's run out, and keeps one line for each food", () => {
  const c = G.readCupboard(G.packCupboard(cupboard({ items: [{ n: "Rice", q: 6 }, { n: "rice", q: 2 }, { n: "Milk", q: 0 }, { n: "", q: 1 }, { n: "Oats", q: -1 }] })));
  assert.deepEqual(c.items, [{ n: "Rice", q: 6 }]);
  assert.equal(c.phone, "60123456789");
  assert.equal(G.packCupboard(cupboard({ name: " " })), null);
  assert.equal(G.packCupboard(cupboard({ day: "2026-99-99" })), null);
  assert.ok(G.packCupboard(cupboard({ name: "x".repeat(40), where: "y".repeat(80), open: "z".repeat(60), items: Array.from({ length: 24 }, (_, i) => ({ n: `${i} `.padEnd(32, "w"), q: 999 })) })).length < 2400, "the longest list still fits in a link");
});

test("only a phone number becomes a WhatsApp link", () => {
  assert.equal(G.givePhone("012-345 6789"), "60123456789");
  assert.equal(G.givePhone("+60 12 345 6789"), "60123456789");
  assert.equal(G.givePhone("+60 012-345 6789"), "60123456789"); assert.equal(G.givePhone("0060 11-1234 5678"), "601112345678");
  assert.equal(G.givePhone("03-8996 1000"), "60389961000"); assert.equal(G.givePhone("+65 9123 4567"), "6591234567");
  ["012-345 6789", "03-8996 1000", "+65 9123 4567"].forEach(v => { const d = G.givePhone(v); assert.equal(G.givePhone(d), d, "reading it back changes nothing"); assert.equal(G.givePhone(G.giveTel(d)), d); });
  ["12-345 6789", "11-2345 6789", "012-345 678", "012-345 678901", "", "abc", "12", "012345678901234567", "0123456789?text=x", "javascript:1", null].forEach(v => assert.equal(G.givePhone(v), "", String(v)));
});

test("a half-filled cupboard is kept, and each cupboard is listed once with the newest first", () => {
  const a = G.packCupboard(cupboard()), b = G.packCupboard(cupboard({ items: [] }));
  const d = G.validateDapur({ mine: { items: [{ n: "Rice", q: 1 }] }, seen: [b, a, "x"] });
  assert.deepEqual([d.mine.name, d.mine.items.length, d.seen.length, d.seen[0]], ["", 1, 1, b]);
  assert.deepEqual(G.validateDapur(null), { mine: null, seen: [], done: [] });
});

test("the newer of two lists wins, even on the same day, and a date in the future doesn't count", () => {
  const c = (day, at) => ({ day, at }), now = "2026-12-23", newer = (a, b) => G.giveNewer(a, b, now);
  assert.ok(newer(c("2026-12-23", 0), c("2026-12-22", 9))); assert.ok(!newer(c("2026-12-22", 9), c("2026-12-23", 0)));
  assert.ok(newer(c(now, 20), c(now, 10))); assert.ok(!newer(c(now, 10), c(now, 20))); assert.ok(!newer(c(now, 10), c(now, 10)));
  assert.ok(!newer(c("2027-06-01", 0), c(now, 10))); assert.ok(newer(c(now, 10), c("2027-06-01", 0)));
  assert.equal(G.readCupboard(G.packCupboard(cupboard({ at: 29700000 }))).at, 29700000);
  assert.equal(G.readCupboard(G.givePack([1, "A", "B", "", "", now, []])).at, 0, "a link from before lists had a time");
});

test("a list too long for a code is refused, not cut, and “Open” isn't said twice", () => {
  assert.equal(G.packCupboard(cupboard({ items: Array.from({ length: 24 }, (_, i) => ({ n: `${i}`.padEnd(32, "米"), q: 9 })) })), null);
  assert.deepEqual([G.validateCupboard(cupboard({ open: "Open: 9 to 5." })).open, G.validateCupboard(cupboard({ where: "Level 3." })).where], ["9 to 5", "Level 3"]);
});

test("a step never says “and” twice when the anchovies go in", () => {
  FOODS.forEach(f => G.planBox([f], [], KITCHEN).meals.concat(G.planBox([f], [], ["bilis"]).meals).forEach(m => {
    G.boxSteps(m, 0).filter(s => /ikan bilis/.test(s)).forEach(s => assert.doesNotMatch(s.split(".")[0], / dan .* dan .* dan |bawang dan ikan bilis dan/, s)); G.boxSteps(m, 1).filter(s => /anchovies/.test(s)).forEach(s => assert.doesNotMatch(s.split(".")[0], /and \S+ and the anchovies/, s));
  }));
});

test("QR codes: the right size, with the three corner squares, for short and long links", () => {
  // Every size was also read back with a separate QR reader (jsQR) when this was written
  [[10, 21], [100, 37], [400, 69], [2400, 161]].forEach(([n, size]) => {
    const m = G.giveQr("a".repeat(n));
    assert.equal(m.length, size, `${n} letters`);
    [[0, 0], [size - 7, 0], [0, size - 7]].forEach(([x, y]) => assert.equal(Array.from({ length: 7 }, (_, i) => (m[y + 3][x + i] ? 1 : 0)).join(""), "1011101"));
  });
  assert.equal(G.giveQr("a".repeat(4000)), null, "too long is refused, not cut");
});

test("there is a drawing for every food, dish and cupboard", () => {
  FOODS.forEach(id => assert.match(GiveArt.icon(id), /^<svg.*<\/svg>$/s));
  G.planBox(FOODS, [], KITCHEN).meals.forEach(m => assert.doesNotMatch(GiveArt.pan(m.d.art || m.use, m.d.base), /undefined|NaN/));
  [0, 5, 40].forEach(n => assert.doesNotMatch(GiveArt.shelf(n), /undefined|NaN/));
  assert.doesNotMatch(GiveArt.crate(FOODS), /undefined|NaN/);
});

test("a post can carry a number to say you're coming, and posts made before that still open", () => {
  assert.equal(G.readPost(G.packPost(post({ phone: "012-345 6789" }))).phone, "60123456789");
  ["call me", 5, null, "1"].forEach(phone => assert.equal(G.readPost(G.packPost(post({ phone }))).phone, "", String(phone)));
  assert.equal(G.giveUnpack(G.packPost(post())).length, 11, "without a number the link is the same as before");
});

test("a cupboard's own words become foods the money plan knows, and lookalikes don't", () => {
  const all = { "Rice": "rice", "Beras 5 kg": "rice", "Eggs": "eggs", "Telur": "eggs", "Instant noodles": "noodles", "Rice noodles": "ricenoodle", "Tinned sardines": "sardines", "Bread": "bread", "Milk": "milk", "Oats": "oats", "Rice crackers": "", "Santan (coconut milk)": "", "Cooking oil": "", "Sanitary pads": "", "Price list": "", "Dhal": "beans", "Sweet potatoes": "sweetpotato", "Long beans": "veg", "Dried anchovies": "", "Chicken stock": "", "Tomato ketchup": "" };
  Object.entries(all).forEach(([n, id]) => assert.equal(G.giveStock(n), id, n));
});

test("a club's record adds up the posts it counted, and drops anything that isn't one", () => {
  const a = G.packPost(post({ n: 30 })), b = G.packPost(post({ n: 12, cooked: NOW - 3000, until: NOW - 2900 })), c = G.packPost(post({ n: 5 }));
  const log = G.validateJom({ log: [{ s: a, left: 4 }, { s: a, left: 0 }, { s: b, left: 0 }, { s: c, left: 9 }, { s: "x", left: 1 }, null] }, NOW).log;
  assert.deepEqual(log, [{ s: a, left: 4 }, { s: b, left: 0 }, { s: c, left: null }], "more left than there were isn't a count");
  assert.deepEqual(G.jomTotals(log), { posts: 2, made: 42, eaten: 38, from: NOW - 3000, to: NOW - 60 });
  assert.equal(G.jomTotals([]).eaten, 0);
});

test("packed food isn't held to four hours, but its post still ends within a day", () => {
  const p = post({ kind: "packed", cooked: NOW, until: NOW + 20 * 60 });
  assert.deepEqual(G.readPost(G.packPost(p)), p);
  assert.equal(G.packPost({ ...p, until: NOW + 25 * 60 }), null);
  assert.equal(G.packPost({ ...p, kind: "cooked" }), null, "calling it cooked brings the limit back");
  const at = u => G.jomTimes("", u, new Date("2026-12-23T14:00:00"), "packed");
  assert.deepEqual(at("18:00"), { cooked: NOW, until: NOW + 240 });
  assert.deepEqual(at("09:00"), { cooked: NOW, until: NOW + 19 * 60 }, "a time that has passed means tomorrow");
  assert.match(at("").error, /until when/);
  // Putting a post right the next morning doesn't give the food another day
  const again = u => G.jomTimes("", u, new Date("2026-12-24T09:00:00"), "packed", NOW);
  assert.deepEqual(again("12:00"), { cooked: NOW, until: NOW + 22 * 60 });
  assert.match(again("18:00").error, /one day from when you first made it/);
});

test("cooked food in packs isn't “shop-sealed”, and what its maker sealed is", () => {
  ["Nasi lemak, 20 packs", "Mee goreng", "Chicken curry", "Pisang goreng", "Rendang"].forEach(f => assert.equal(G.jomCooked(f), true, f));
  ["Gardenia bread", "Bananas", "Instant mee", "Frozen satay", "Kerepek pisang goreng", "Curry paste", "Sealed briyani"].forEach(f => assert.equal(G.jomCooked(f), false, f));
});

test("a request takes exactly what was collected off the list, and never goes below nothing", () => {
  const items = [{ n: "Rice", q: 6 }, { n: "Eggs", q: 2 }], g = G.readGive(G.packGive("Dapur APU", [{ n: "rice", q: 2 }, { n: "Eggs", q: 5 }, { n: "Milk", q: 1 }], NOW));
  assert.deepEqual(G.takeOff(items, g), { items: [{ n: "Rice", q: 4 }, { n: "Eggs", q: 0 }], missing: ["Eggs", "Milk"] });
  assert.equal(items[0].q, 6, "nothing changes until it's confirmed");
  assert.notEqual(G.packGive("A", [{ n: "Rice", q: 1 }], NOW), G.packGive("A", [{ n: "Rice", q: 1 }], NOW + 5), "two people asking for the same thing are two requests");
  [G.givePack([1, "A", 5, [["Rice", -3]]]), G.givePack([1, "A", 5, []]), G.givePack([1, "", 5, [["Rice", 1]]]), G.packPost(post()), "x"].forEach(v => assert.equal(G.readGive(v), null));
});

test("anything that isn't on the list has a way to cook it, in both languages", () => {
  G.BOX_OTHER.forEach(o => { assert.equal(o.n.length, 2); assert.equal(o.s.length, 2); assert.match(GiveArt.icon(o.art), /^<svg/); });
  G.BOX_CARE.forEach(c => assert.equal(c.length, 2));
});

test("a dish that's turned down is never suggested again, and the rest of the plan still works", () => {
  FOODS.forEach(f => {
    const first = G.planBox([f], [], KITCHEN).meals[0].d.id, next = G.planBox([f], [], KITCHEN, [first]);
    assert.ok(next.meals.every(m => m.d.id !== first));
    assert.equal(next.left.length + next.meals.flatMap(m => m.use).length, 1, "cooked another way, or handed back as left over");
  });
  assert.deepEqual(G.validateBox({ box: ["bayam"], skip: ["supbayam", "x", 3] }).skip, ["supbayam"]);
});
