// Food that already exists: what to cook from a donated box, a post about leftovers, a food cupboard's list, and the
// links and codes that carry them. Links come from strangers, so most of this is about what they can't do.
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../js/give.js");
const { GiveArt } = require("../js/giveart.js");

const FOODS = Object.keys(G.BOX_FOODS), KITCHEN = Object.keys(G.BOX_KITCHEN);
const subsets = a => Array.from({ length: 1 << a.length }, (_, m) => a.filter((x, i) => m >> i & 1));
const NOW = Math.floor(new Date("2026-12-23T14:00:00").getTime() / 60000);
const post = over => ({ food: "Nasi lemak ayam", n: 30, where: "Block B lobby", cooked: NOW - 60, until: NOW + 90, halal: "yes", has: ["peanut", "egg"], unsure: false, by: "Photography Club", ...over });
const cupboard = over => ({ name: "Dapur APU", where: "Level 3", open: "weekdays", phone: "012-345 6789", day: "2026-12-23", items: [{ n: "Rice", q: 6 }, { n: "Eggs", q: 30 }], ...over });

test("every box can be cooked with nothing left over, whatever is in the kitchen, and each food is used once", () => {
  const kitchens = subsets(KITCHEN).filter(k => k.length < 2 || k.length === KITCHEN.length);
  subsets(FOODS).slice(1).forEach(box => kitchens.forEach(home => {
    const { meals, left } = G.planBox(box, [], home);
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
  subsets(FOODS).filter(b => b.length === 1 || b.length === 3).forEach(box => [[], ["telur", "bilis"], KITCHEN].forEach(home => G.planBox(box, [], home).meals.forEach(m => {
    const ms = G.boxSteps(m, 0), en = G.boxSteps(m, 1);
    assert.ok(ms.length >= 2 && ms.length === en.length, m.d.id);
    ms.concat(en).forEach(s => assert.doesNotMatch(s, /[{}]|undefined|\s,|  /, `${m.d.id}: ${s}`));
  })));
});

test("a dish says when it brings in egg, fish, wheat or soy", () => {
  const with1 = (box, home) => G.planBox(box, [], home).meals.flatMap(G.boxContains);
  assert.deepEqual(with1(["bayam", "tomato"], []), []);
  assert.ok(with1(["bayam", "tomato"], ["telur"]).includes("egg"));
  G.planBox(FOODS, [], KITCHEN).meals.forEach(m => m.extra.forEach(x => { if (x !== "beras") assert.ok(G.boxContains(m).length, `${m.d.id} with ${x}`); }));
});

test("a saved box keeps only foods it knows", () => {
  assert.deepEqual(G.validateBox({ box: ["bayam", "bayam", "constructor", 4, "<b>"], soft: ["bayam", "labu"], home: ["telur", "x"], total: 99, lang: 0 }), { box: ["bayam"], soft: ["bayam"], home: ["telur"], total: 1, lang: 0 });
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
  assert.match(at("", "15:00").error, /cooked/);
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
});

test("finished posts and damaged ones drop out of the list on their own", () => {
  const live = G.packPost(post()), old = G.packPost(post({ cooked: NOW - 200, until: NOW - 1 }));
  assert.deepEqual(G.validateJom({ seen: [live, live, old, "x", 5], mine: "x" }, NOW), { seen: [live], mine: [] });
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
  ["", "abc", "12", "012345678901234567", "0123456789?text=x", "javascript:1", null].forEach(v => assert.equal(G.givePhone(v), "", String(v)));
});

test("a half-filled cupboard is kept, and each cupboard is listed once with the newest first", () => {
  const a = G.packCupboard(cupboard()), b = G.packCupboard(cupboard({ items: [] }));
  const d = G.validateDapur({ mine: { items: [{ n: "Rice", q: 1 }] }, seen: [b, a, "x"] });
  assert.deepEqual([d.mine.name, d.mine.items.length, d.seen.length, d.seen[0]], ["", 1, 1, b]);
  assert.deepEqual(G.validateDapur(null), { mine: null, seen: [] });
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
