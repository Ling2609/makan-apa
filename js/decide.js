// =============================================================
// decide.js: "Don't think. What sounds good?" The first screen's logic: a craving in, one meal out.
// Pure logic (no DOM); unit tested in tests/decide.test.js.
//
// makan.js ranks every meal on money and vegetables, which is right for a detailed pick but gives the
// same few winners every day. Here the craving decides, and money and variety only break ties.
// Only bought meals: someone who can't decide is choosing what to go and get.
// =============================================================
/* global MEALS, mealById, mealStats, fitsDiet, mkRandom */
const DC_F = (typeof mealById === "function")
  ? { MEALS, mealById, mealStats, fitsDiet, mkRandom }
  : { ...require("./foods.js"), ...require("./makan.js") };

// base: rice, noodle or roti (bread too). kind: the second question, "a" or "b" (see CRAVE_KINDS).
// n: the name in big type, d: what comes with it, say: how to order it (null: you take it off a shelf).
// family: meals that feel like the same meal, so they never follow each other.
const CRAVE = {
  nasilemak: { base: "rice", kind: "b", n: "Nasi lemak", d: "bungkus, with sambal and egg" },
  nasigorengkg: { base: "rice", kind: "b", n: "Nasi goreng kampung", d: "with a fried egg" },
  rendang: { base: "rice", kind: "b", n: "Beef rendang", d: "with rice", say: "Nasi rendang daging" },
  nasikandar: { base: "rice", kind: "b", n: "Nasi kandar", d: "with chicken and two vegetables", say: "Nasi kandar ayam, sayur dua" },
  bananaleaf: { base: "rice", kind: "b", n: "Banana leaf rice", d: "the vegetarian set" },
  chickenrice: { base: "rice", kind: "a", n: "Chicken rice", d: "with soup and chilli", say: "Nasi ayam" },
  chickenporridge: { base: "rice", kind: "a", n: "Chicken porridge", d: "hot and easy", say: "Bubur ayam" },
  ecorice: { base: "rice", kind: "a", n: "Economy rice", d: "with fried chicken and two vegetables", say: "Nasi campur, ayam goreng, sayur dua", family: "eco" },
  ecoriceegg: { base: "rice", kind: "a", n: "Economy rice", d: "with egg and two vegetables", say: "Nasi campur, telur, sayur dua", family: "eco" },
  ecoricetofu: { base: "rice", kind: "a", n: "Economy rice", d: "with tofu and two vegetables", say: "Nasi campur, tauhu, sayur dua", family: "eco" },
  ecoriceveg: { base: "rice", kind: "a", n: "Economy rice", d: "with three vegetables", say: "Nasi campur, sayur tiga", family: "eco" },
  rahmah: { base: "rice", kind: "a", n: "Menu Rahmah", d: "rice, chicken and vegetables", say: "Menu Rahmah", family: "eco" },
  onigiri: { base: "rice", kind: "a", n: "Tuna onigiri", d: "two, from the fridge shelf", say: null },
  currylaksa: { base: "noodle", kind: "a", n: "Curry laksa", d: "hot, with noodles" },
  panmee: { base: "noodle", kind: "a", n: "Pan mee soup", d: "with ikan bilis and sayur manis", say: "Pan mee sup" },
  yongtaufoo: { base: "noodle", kind: "a", n: "Yong tau foo", d: "six pieces, in soup" },
  storenoodles: { base: "noodle", kind: "a", n: "Cup noodles", d: "just add hot water", say: null },
  charkwayteow: { base: "noodle", kind: "b", n: "Char kway teow", d: "straight off the wok" },
  meegoreng: { base: "noodle", kind: "b", n: "Mee goreng mamak", d: "straight off the wok" },
  wantanmee: { base: "noodle", kind: "b", n: "Wantan mee", d: "dry, with char siu", say: "Wantan mee kering" },
  bihungoreng: { base: "noodle", kind: "b", n: "Bihun goreng", d: "with egg", say: "Bihun goreng telur" },
  roticanai: { base: "roti", kind: "a", n: "Roti canai", d: "two, with dhal", say: "Roti canai dua" },
  rotitelur: { base: "roti", kind: "a", n: "Roti telur", d: "with dhal" },
  thosai: { base: "roti", kind: "b", n: "Thosai", d: "two, with sambar and chutney", say: "Thosai dua" },
  chapati: { base: "roti", kind: "b", n: "Chapati", d: "two, with dhal and vegetables", say: "Chapati dua" },
  kayatoast: { base: "roti", kind: "b", n: "Kaya toast", d: "with two half-boiled eggs", say: "Roti kaya, telur separuh masak" },
  tunasandwich: { base: "roti", kind: "b", n: "Tuna sandwich", d: "from the fridge shelf", say: null }
};
const CRAVE_BASES = [["rice", "Rice"], ["noodle", "Noodles"], ["roti", "Roti or bread"]];
const CRAVE_KINDS = {
  rice: { q: "Rice. How do you want it?", a: "Plain and comforting", b: "Rich or spicy" },
  noodle: { q: "Noodles. Soup or fried?", a: "Hot soup", b: "Dry or fried" },
  roti: { q: "Roti. Rich or light?", a: "Flaky and rich", b: "Something lighter" }
};
const craveFamily = id => (CRAVE[id] && CRAVE[id].family) || id;

// ---------- the person's own usual meals ----------
// { id: "u…", own: true, n, place, rm, base: rice|noodle|roti|other, slots: [B L D S], ok: [rules it was safe under] }
// We don't know what's in them. The person says each one is safe for them, and `ok` remembers which rules
// that covered: add an allergy later and the meal is held back until they check it again.
const USUAL_MAX = 40;
const dietRules = diet => ["halal", "vegetarian", "noBeef"].filter(k => diet && diet[k]).concat((diet && diet.allergies) || []);
const usualSafe = (u, diet) => dietRules(diet).every(r => u.ok.includes(r));
function validateUsuals(raw) {
  const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  return (Array.isArray(raw) ? raw : []).filter(u => u && typeof u === "object" && /^u[a-z0-9]{1,20}$/.test(u.id) && str(u.n, 60) && Number.isFinite(u.rm) && u.rm >= 0 && u.rm <= 200)
    .slice(0, USUAL_MAX).map(u => ({ id: u.id, own: true, n: str(u.n, 60), place: str(u.place, 60), rm: Math.round(u.rm * 100) / 100, base: ["rice", "noodle", "roti"].includes(u.base) ? u.base : "other",
      slots: ["B", "L", "D", "S"].filter(x => Array.isArray(u.slots) && u.slots.includes(x)), ok: (Array.isArray(u.ok) ? u.ok : []).filter(r => typeof r === "string").slice(0, 20) }))
    .filter(u => u.slots.length);
}
// What to call a meal, whichever kind it is
const craveOf = m => (m.own ? { base: m.base, kind: null, n: m.n, d: m.place ? `at ${m.place}` : "one of your usuals" } : CRAVE[m.id]);
// The price you told us you paid, else our estimate
const cravePrice = (m, paid) => (m.own ? m.rm : paid && paid[m.id] !== undefined ? paid[m.id] : DC_F.mealStats(m).rm);
// What to say at the counter, or null when nobody takes the order
const craveOrder = id => { const c = CRAVE[id]; return !c || c.say === null ? null : `${c.say || `${c.n} satu`}, boss.`; };

// Everything safe to suggest for this meal of the day.
//   ctx: { profile, slot, never: [ids], recent: { id: daysAgo }, today: [ids], nahs: [ids], seed,
//          weekLeft?: RM left (only when the person has set a budget), mealBudget?,
//          own?: usual meals, paid?: { id: RM }, far?: [ids they can't get nearby], cap?: most to spend now }
// Returns { list, short, capped }: short is true when only the money left this week rules everything out,
// capped when only the price limit for this meal does.
function decideFrom(ctx) {
  const safe = DC_F.MEALS.filter(m => CRAVE[m.id] && m.slots.includes(ctx.slot) && (!m.rahmah || ctx.profile.rahmah)
    && DC_F.fitsDiet(m, ctx.profile.diet) && !(ctx.never || []).includes(m.id) && !(ctx.far || []).some(id => craveFamily(id) === craveFamily(m.id)))
    .concat((ctx.own || []).filter(u => u.slots.includes(ctx.slot) && usualSafe(u, ctx.profile.diet)));
  const afford = ctx.weekLeft === undefined ? safe : safe.filter(m => cravePrice(m, ctx.paid) <= ctx.weekLeft + 0.001);
  const list = ctx.cap === undefined ? afford : afford.filter(m => cravePrice(m, ctx.paid) <= ctx.cap + 0.001);
  return { list, short: safe.length > 0 && !afford.length, capped: afford.length > 0 && !list.length };
}

// The next meal to offer, or null. seen: ids already offered for this question (their families are out).
// Exact craving first, then the same base, then anything safe.
function decideNext(ctx, base, kind, seen = []) {
  const gone = seen.map(craveFamily);
  const list = decideFrom(ctx).list.filter(m => !gone.includes(craveFamily(m.id)));
  if (!list.length) return null;
  const ago = {};
  const note = (id, days) => { const f = craveFamily(id); if (ago[f] === undefined || days < ago[f]) ago[f] = days; };
  Object.entries(ctx.recent || {}).forEach(([id, days]) => note(id, days));
  (ctx.today || []).forEach(id => note(id, 0));
  const score = m => {
    const f = craveFamily(m.id), rm = cravePrice(m, ctx.paid);
    let s = DC_F.mkRandom(`${ctx.seed}-${m.id}`)() * 2;                    // the same all day, different tomorrow
    if (m.own) s += 1;                                                     // somewhere they already go is easier to get than our guess
    if (ago[f] !== undefined) s -= Math.max(1, 5 - ago[f]);                // eaten lately: 5 off today, 4 yesterday, 3, 2, 1
    if ((ctx.nahs || []).some(id => craveFamily(id) === f)) s -= 3;        // turned down today
    if (ctx.mealBudget !== undefined && rm > ctx.mealBudget) s -= (rm - ctx.mealBudget) * 0.4;
    return s;
  };
  const best = pool => pool.map(m => ({ m, s: score(m) })).sort((x, y) => y.s - x.s)[0].m;
  const b = list.filter(m => !base || craveOf(m).base === base);
  const k = b.filter(m => !kind || m.own || CRAVE[m.id].kind === kind);
  return best(k.length ? k : b.length ? b : list);
}

if (typeof module !== "undefined") module.exports = { CRAVE, CRAVE_BASES, CRAVE_KINDS, craveFamily, craveOrder, craveOf, cravePrice, dietRules, usualSafe, validateUsuals, USUAL_MAX, decideFrom, decideNext };
