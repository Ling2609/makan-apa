// =============================================================
// tahan.js: "RM 23, 6 days." Money left and food at home in, a meal for every remaining slot out.
// Pure logic (no DOM) plus the saved state; unit tested in tests/tahan.test.js.
//
// The number that matters is the one the student knows: what's left. Prices are only guesses, so bought
// meals are planned at the high end of a range, and every logged meal re-plans from the real money left.
// It never plans a skipped meal. If the money can't cover the days, it says how many it does cover.
// =============================================================
/* global KEYS, storeGet, storeSet, storeRemove, mealById, fitsDiet, PACKS, packPrice, round2, mkRandom, HOME_ITEMS, addDays, ingShort,
   decideFrom, cravePrice, craveOf, craveFamily, CRAVE, cookFrom, cookItemSafe, COOK_G */
const TH_F = (typeof decideFrom === "function")
  ? { mealById, PACKS, packPrice, round2, mkRandom, HOME_ITEMS, addDays, decideFrom, cravePrice, craveOf, craveFamily, cookFrom, cookItemSafe, COOK_G }
  : { ...require("./foods.js"), ...require("./makan.js"), ...require("./checkin.js"), ...require("./decide.js"), ...require("./cook.js") };

const TAHAN_KEY = "ma-tahan";
const TAHAN_DAYS = 35;   // longest gap between allowances we plan for
const TAHAN_RM = 3000;
const TAHAN_LOG = 300;
// What's worth buying when money is short, and how many days it stays good (longer than a week: not listed)
const SHOP_IDS = ["rice", "eggs", "noodles", "ricenoodle", "bread", "oats", "tofu", "beans", "greens", "veg", "rootveg", "peanuts", "sardines", "chicken"];
// When it's most of what you eat, a meal needs a bigger scoop than a recipe's side of rice (grams, dry)
const TAHAN_G = { rice: 110, noodles: 100, ricenoodle: 100 };
const FILLING = ["eggs", "chicken", "beef", "fish", "tuna", "sardines", "tofu", "beans", "peanuts"];
const KEEP_DAYS = { greens: 4, tofu: 4, chicken: 2, fish: 2, beef: 2, bread: 5, banana: 5, tomato: 6, veg: 7, milk: 5, soymilk: 5 };

const isDay = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const dayGap = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);
const roundHalf = n => Math.ceil(n * 2 - 1e-9) / 2;

// ---------- saved state ----------
// { start, until: day the money comes in, first: RM at the start, left: RM now, stock: { id: { n: meals, d: day added } },
//   meals: 2 or 3 a day, basics: has cooking oil and salt (missing: not asked), rahmah: can buy Menu Rahmah sets, noShop: a day without shopping, was: the last entry replaced,
//   menu: { shop, q, m: { "date|slot": key } }, the meals already shown,
//   log: [{ date, slot: B|L|D|S|X, rm: cash spent, n: name, use: [ids], pre: eaten before the money was counted, so it costs nothing here,
//   set: the money was corrected after this, so taking it back changes the food but not the money }], nah: { date, L: [keys], … }, swaps }
function validateTahan(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !isDay(raw.start) || !isDay(raw.until)) return null;
  const gap = dayGap(raw.start, raw.until);
  if (gap < 1 || gap > TAHAN_DAYS) return null;
  const money = v => (Number.isFinite(v) && Math.abs(v) <= TAHAN_RM ? TH_F.round2(v) : null);
  if (money(raw.left) === null) return null;
  const known = a => (Array.isArray(a) ? a.filter(id => TH_F.HOME_ITEMS.includes(id)) : []);
  const stock = {};
  Object.entries(raw.stock && typeof raw.stock === "object" ? raw.stock : {}).forEach(([id, v]) => {
    if (TH_F.HOME_ITEMS.includes(id) && v && Number.isInteger(v.n) && v.n > 0 && v.n <= 99 && isDay(v.d)) stock[id] = { n: v.n, d: v.d };
  });
  const entry = e => (e && typeof e === "object" && isDay(e.date) && ["B", "L", "D", "S", "X"].includes(e.slot) && typeof e.n === "string" && Number.isFinite(e.rm) && e.rm >= 0 && e.rm <= TAHAN_RM
    ? { date: e.date, slot: e.slot, rm: TH_F.round2(e.rm), n: e.n.slice(0, 80), use: known(e.use), ...(e.pre === true && e.slot !== "X" ? { pre: true } : {}), ...(e.set === true ? { set: true } : {}) } : null);
  const nah = { date: raw.nah && isDay(raw.nah.date) ? raw.nah.date : raw.start };
  ["B", "L", "D"].forEach(s => { nah[s] = raw.nah && Array.isArray(raw.nah[s]) ? raw.nah[s].filter(k => typeof k === "string" && k.length < 60).slice(0, 60) : []; });
  return { start: raw.start, until: raw.until, first: money(raw.first) === null ? money(raw.left) : money(raw.first), left: money(raw.left), stock,
    log: (Array.isArray(raw.log) ? raw.log : []).map(entry).filter(Boolean).slice(-TAHAN_LOG), nah, swaps: Number.isInteger(raw.swaps) && raw.swaps >= 0 ? raw.swaps : 0,
    meals: raw.meals === 2 ? 2 : 3, ...(typeof raw.basics === "boolean" ? { basics: raw.basics } : {}), rahmah: raw.rahmah === true, noShop: isDay(raw.noShop) ? raw.noShop : null, menu: validMenu(raw.menu), was: entry(raw.was) };
}
function validMenu(raw) {
  if (!raw || typeof raw !== "object" || !raw.m || typeof raw.m !== "object" || !Array.isArray(raw.shop) || !Array.isArray(raw.q)) return null;
  if (raw.shop.length > 4 || raw.q.length !== raw.shop.length || !raw.shop.every(id => SHOP_IDS.includes(id)) || !raw.q.every(n => n === 1 || n === 2)) return null;
  return { shop: raw.shop.slice(), q: raw.q.slice(), m: Object.fromEntries(Object.entries(raw.m).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}\|[BLD]$/.test(k) && typeof v === "string" && /^[hb]:[a-z0-9]{1,30}$/i.test(v)).slice(0, 30)) };
}
const loadTahan = () => validateTahan(storeGet(TAHAN_KEY, null));
const saveTahan = t => storeSet(TAHAN_KEY, t);

const useStock = (stock, ids, by, today) => {
  const out = { ...stock };
  (ids || []).forEach(id => { const n = (out[id] ? out[id].n : 0) + by; if (n > 0) out[id] = { n, d: out[id] ? out[id].d : today }; else delete out[id]; });
  return out;
};
// Record what was eaten or spent. One entry per meal of the day: logging a meal again first gives back the
// earlier money and food. "X" is anything else (a drink, a snack) and never replaces another.
function tahanLog(t, e) {
  const old = e.slot === "X" ? null : t.log.find(x => x.date === e.date && x.slot === e.slot);
  const base = { ...(old ? tahanUnlog(t, e.date, e.slot) : t), was: old && old.n !== e.n ? old : t.was };
  // Correcting a meal from before the plan: the money and food typed in already left it out
  const pre = !!(e.pre || (old && old.pre)), set = !!(e.set || (old && old.set)), rm = pre ? 0 : TH_F.round2(e.rm);
  const use = pre ? [] : (e.use || []).filter(id => base.stock[id]);
  return { ...base, left: TH_F.round2(base.left - (set ? 0 : rm)), stock: useStock(base.stock, use, -1, e.date), log: base.log.concat({ date: e.date, slot: e.slot, rm, n: e.n, use, ...(pre ? { pre } : {}), ...(set ? { set } : {}) }) };
}
// Meals already logged today, for a plan that starts now. They're eaten, so the plan mustn't offer them again
function tahanBefore(log, eaten, today) {
  const mine = log.filter(e => e.date === today && e.slot !== "X");
  return mine.concat(eaten.filter(e => !mine.some(x => x.slot === e.slot))).map(e => ({ date: today, slot: e.slot, rm: 0, n: e.n, use: [], pre: true }));
}
// What they typed is what they have now, so nothing logged before it can move the money any more
const tahanSettle = (t, rm) => ({ ...t, left: rm, menu: null, log: t.log.map(e => ({ ...e, set: true })) });
// Take one entry off (the latest that matches) and give its money and food back
function tahanUnlog(t, date, slot) {
  const i = t.log.map(e => e.date === date && e.slot === slot).lastIndexOf(true);
  if (i < 0) return t;
  const e = t.log[i];
  return { ...t, left: TH_F.round2(t.left + (e.set ? 0 : e.rm)), stock: useStock(t.stock, e.use, 1, date), log: t.log.filter((_, j) => j !== i) };
}
// The shopping is home: money out, food in
function tahanBought(t, ids, rm, today, packs = ids.map(() => 1)) {
  const stock = { ...t.stock };
  ids.forEach((id, i) => { stock[id] = { n: (fresh(stock, id, today) ? stock[id].n : 0) + packMeals(id) * packs[i], d: today }; });
  return { ...t, left: TH_F.round2(t.left - rm), stock, menu: t.menu ? { ...t.menu, shop: [], q: [] } : null, log: t.log.concat({ date: today, slot: "X", rm: TH_F.round2(rm), n: "Groceries", use: ids.flatMap((id, i) => Array(packs[i]).fill(id)) }) };
}

// ---------- prices ----------
const packMeals = id => Math.max(1, Math.floor(TH_F.PACKS[id].g / (TAHAN_G[id] || TH_F.COOK_G[id]) + 1e-9));
const goodFor = id => KEEP_DAYS[id] || 60;
const fresh = (stock, id, day) => !!stock[id] && dayGap(stock[id].d, day) < goodFor(id);
// Our guess and the top of its range. A price they paid, or their own meal, is exact.
function buyRange(m, paid) {
  const rm = TH_F.cravePrice(m, paid), sure = !!m.own || !!m.rahmah || !!(paid && paid[m.id] !== undefined);
  return { lo: rm, hi: sure ? rm : roundHalf(rm * 1.2), sure };
}
const shopCost = ids => TH_F.round2(ids.reduce((s, id) => s + roundHalf(TH_F.packPrice(id) * 1.1), 0));

// Cooking oil and salt, for someone who has neither and can use a stove. Too little money for them: eat first
const tahanBasics = (t, stove) => (t.basics === false && stove && t.left >= 12 ? roundHalf(TH_F.packPrice("oil") * 1.1) + 1 : 0);

// ---------- the plan ----------
// Meals still to come, from now until the day before the money comes in. nowHour decides which of today's are over.
function tahanSlots(t, today, nowHour, breakfast) {
  const out = [], days = dayGap(today, t.until), over = { B: 11, L: 16, D: 22 };
  for (let i = 0; i < days; i++) {
    const date = TH_F.addDays(today, i);
    ["B", "L", "D"].filter(s => s !== "B" || breakfast).forEach(slot => {
      if (i === 0 && (nowHour >= over[slot] || t.log.some(e => e.date === today && e.slot === slot))) return;
      out.push({ day: i, date, slot });
    });
  }
  return out;
}

// ctx: { today, hour, profile, stove, shop: false if they can't get groceries until tomorrow, own, paid, never, far }
function tahanPlan(t, ctx) {
  const all = tahanSlots(t, ctx.today, ctx.hour, ctx.profile.breakfast !== false);
  const days = dayGap(ctx.today, t.until), basics = tahanBasics(t, ctx.stove), money = Math.max(0, t.left - basics);
  const kit = tahanKit(t, ctx);
  const upTo = d => all.filter(s => s.day < d);
  // The least that feeds n whole days starting with an empty kitchen, shopping once a week
  const part = n => { const c = n ? cheapest(kit, freshDays(ctx, n), {}) : { cost: 0 }; return c ? c.cost : Infinity; };
  const later = n => (n > 0 ? Math.floor(n / 7) * (n >= 7 ? part(7) : 0) + part(n % 7) : 0);
  // The least for the next d days: the food at home feeds the first few, a new shop feeds the rest
  const splits = d => Array.from({ length: Math.min(d, 7) }, (_, i) => Math.min(d, 7) - i);
  const costOf = (w, d) => { const c = cheapest(kit, upTo(w), t.stock); return c ? c.cost + later(d - w) : Infinity; };
  const split = d => splits(d).find(w => costOf(w, d) <= money + 0.001);
  // Keep to the meals already shown if they still fit, so tomorrow is what we said it would be
  let kept = null, planned = 0;
  for (const w of splits(days)) { kept = keepMenu(kit, upTo(w), money - later(days - w)); if (kept) { planned = w; break; } }
  let covers = days;
  while (!kept && covers > 0 && !split(covers)) covers--;
  // "Nothing left to eat today" isn't a day covered by money
  if (covers < days && !upTo(covers).length) covers = 0;
  const need = covers < days ? TH_F.round2(Math.min(...splits(days).map(w => costOf(w, days)))) : null;
  if (!kept) planned = covers ? split(covers) : 0;
  // Not even one day: still the next few meals, as many as the money and the food at home reach
  let window = upTo(planned), few = 0;
  if (!kept && !window.length) for (few = Math.min(all.length, 6); few > 0; few--) { const c = cheapest(kit, all.slice(0, few), t.stock); if (c && c.cost <= money + 0.001) { window = all.slice(0, few); break; } }
  // Money for this stretch: its share, but never what the days after it need as a minimum
  const back = later(covers - planned);
  const least = !kept && window.length ? cheapest(kit, window, t.stock).cost : 0;
  const allot = Math.min(money - back, Math.max(least, covers > planned ? money * planned / covers : money));
  const best = kept || (window.length ? richest(kit, window, t.stock, allot) : null);
  const meals = best ? best.meals : [];
  const cost = best ? best.cost : 0;
  return { days, covers, few, basics, over: !upTo(1).length, enough: covers >= days, need, short: covers >= days ? 0 : (Number.isFinite(need) ? roundHalf(need - money) : null), perDay: days ? TH_F.round2((money + basics) / days) : 0,
    menu: best ? { shop: best.shop, q: best.packs, m: Object.fromEntries(meals.map(m => [`${m.date}|${m.slot}`, m.key])) } : null,
    meals, shop: best ? best.shop : [], packs: best ? best.packs : [], shopRm: best ? TH_F.round2(best.shopRm) : 0, cost, spare: TH_F.round2(Math.max(0, money - cost - back)), planned,
    soon: Object.keys(t.stock).filter(id => fresh(t.stock, id, ctx.today) && goodFor(id) - dayGap(t.stock[id].d, ctx.today) <= 2), old: Object.keys(t.stock).filter(id => !fresh(t.stock, id, ctx.today)) };
}
function keepMenu(kit, slots, money) {
  const menu = kit.t.menu;
  if (!menu || !slots.length || slots.filter(s => !menu.m[`${s.date}|${s.slot}`]).length > slots.length / 3) return null;
  return fill(kit, slots, kit.t.stock, kit.make(menu.shop, menu.q, false), money, { menu: menu.m });
}
const freshDays = (ctx, n) => Array.from({ length: n }, (_, day) => (ctx.profile.breakfast !== false ? ["B", "L", "D"] : ["L", "D"]).map(slot => ({ day, date: TH_F.addDays(ctx.today, day), slot }))).flat();

// Everything the search needs, worked out once per plan
function tahanKit(t, ctx) {
  const buys = {}, diet = ctx.profile.diet;
  ["B", "L", "D"].forEach(slot => {
    buys[slot] = TH_F.decideFrom({ profile: ctx.profile, slot, never: ctx.never, far: ctx.far, own: ctx.own, paid: ctx.paid }).list
      .map(m => ({ kind: "buy", key: `b:${m.id}`, fam: `b:${TH_F.craveFamily(m.id)}`, id: m.id, n: TH_F.craveOf(m).n, d: TH_F.craveOf(m).d, slot, max: m.maxWeek || 7, ...buyRange(m, ctx.paid) }))
      .sort((a, b) => a.hi - b.hi || (a.key < b.key ? -1 : 1));
  });
  // Which dishes a set of ingredients allows, looked up by a bit per ingredient: the search asks thousands of times
  const cache = new Map(), bit = Object.fromEntries(TH_F.HOME_ITEMS.map((id, i) => [id, 2 ** i]));
  const dishes = (mask, slot) => {
    const key = mask * 2 + (slot === "B" ? 1 : 0);
    if (!cache.has(key)) cache.set(key, TH_F.cookFrom(Object.fromEntries(TH_F.HOME_ITEMS.filter(id => Math.floor(mask / bit[id]) % 2).map(id => [id, true])), { stove: ctx.stove, diet, seed: t.start, slot }).map((c, rank) => ({ ...c, rank, key: `h:${c.id}`, hearty: hearty(c) })));
    return cache.get(key);
  };
  const items = SHOP_IDS.filter(id => TH_F.cookItemSafe(id, diet));
  const sets = [[]];
  const grow = (from, ids) => { for (let i = from; i < items.length; i++) { const next = ids.concat(items[i]); sets.push(next); if (next.length < 4) grow(i + 1, next); } };
  grow(0, []);
  // Something to eat the rest with, or the basket can't make a meal; and two of everything for a long, safe-foods-only week
  const base = ids => ids.some(id => ["rice", "bread", "noodles", "ricenoodle", "oats"].includes(id) || t.stock[id]) || Object.keys(t.stock).length;
  const useful = sets.filter(ids => !ids.length || base(ids));
  // q: packs of each. The cheapest search tries one or two of each item; the "eat well" search one or two of everything
  const make = (ids, q, even) => ({ ids, q, even, portions: ids.map((id, i) => packMeals(id) * q[i]), rm: TH_F.round2(ids.reduce((sum, id, i) => sum + shopCost([id]) * q[i], 0)) });
  const baskets = useful.flatMap(ids => ids.length > 3 ? [make(ids, ids.map(() => 1), true)] : Array.from({ length: 2 ** ids.length }, (_, v) => {
    const q = ids.map((_, i) => 1 + Math.floor(v / 2 ** i) % 2);
    return make(ids, q, q.every(n => n === q[0]));
  })).sort((a, b) => a.rm - b.rm);
  const nah = t.nah.date === ctx.today ? t.nah : { B: [], L: [], D: [] };
  return { t, ctx, buys, dishes, bit, make, found: new Map(), minBuy: Math.min(99, ...Object.values(buys).map(l => (l.length ? l[0].hi : 99))), baskets, nah };
}
const hearty = c => c.use.some(id => FILLING.includes(id));
// Cook what this basket and cupboard allow, slot by slot; buy the cheapest thing where nothing can be cooked.
// Gives up as soon as it costs more than `limit`.
// how.menu: { "date|slot": key } keeps to meals already promised; how.thrifty: use up as few ingredients as possible.
function fill(kit, slots, stock, basket, limit, how = {}) {
  if (basket.rm > limit + 0.001) return null;
  const left = {}, until = {}, used = {}, meals = [];
  const today = kit.ctx.today;
  Object.keys(stock).forEach(id => { if (fresh(stock, id, today)) { left[id] = stock[id].n; until[id] = goodFor(id) - dayGap(stock[id].d, today); } });
  const own = { ...left }; // before the shopping
  basket.ids.forEach((id, i) => { left[id] = (left[id] || 0) + packMeals(id) * basket.q[i]; until[id] = goodFor(id); });
  let cost = basket.rm, last = "";
  const plain = {}; // days that already have one main meal without egg, meat, fish, tofu or beans
  for (const s of slots) {
    let mask = 0, home = 0;
    for (const id in left) if (left[id] > 0 && s.day < until[id]) mask += kit.bit[id];
    const early = basket.ids.length && (s === slots[0] || (s.day === 0 && kit.ctx.shop === false));
    if (early) for (const id in own) if (own[id] > 0) home += kit.bit[id];
    if (s.day === 0 && kit.ctx.shop === false && basket.ids.length) mask = home;
    const no = s.day === 0 ? kit.nah[s.slot] : [];
    let pick = null, top = -Infinity;
    // The very next meal comes from what's already there if it can: they haven't been to the shop yet
    const usual = c => !no.includes(c.key) && (s.slot === "B" || c.id !== "oats");
    const now = early && home ? kit.dishes(home, s.slot).filter(usual) : [];
    (now.length ? now : kit.dishes(mask, s.slot)).forEach(c => {
      const key = c.key;
      // Oats or toast is breakfast, not dinner, and one plain rice-and-vegetable meal a day is enough
      if (no.includes(key) || (s.slot !== "B" && (c.id === "oats" || (plain[s.day] && !c.hearty)))) return;
      if (how.thrifty) { const v = -c.use.length * 2 - (c.light && s.slot !== "B" ? 1 : 0) - c.rank * 0.01; if (v > top) { top = v; pick = c; } return; }
      let soon = 0;
      for (const id of c.use) if (until[id] - s.day <= 2) soon++;
      const v = -0.35 * c.rank - 1.6 * (used[key] || 0) - (last === key ? 2 : 0) + 0.8 * soon - (c.light && s.slot !== "B" ? 4 : 0) + (c.light && s.slot === "B" ? 3 : 0) + (c.hearty ? 0.8 : 0);
      if (v > top) { top = v; pick = c; }
    });
    const keep = how.menu && how.menu[`${s.date}|${s.slot}`];
    let want = null;
    if (keep && !no.includes(keep)) {
      want = keep[0] === "b" ? kit.buys[s.slot].find(x => x.key === keep) : null;
      const dish = keep[0] === "h" && kit.dishes(mask, s.slot).find(c => c.key === keep);
      if (dish) pick = dish; else if (want) pick = null;
    }
    let m;
    if (pick) {
      pick.use.forEach(id => { left[id]--; if (own[id]) own[id]--; });
      if (s.slot !== "B" && !pick.hearty) plain[s.day] = true;
      m = { ...s, kind: "home", key: `h:${pick.id}`, fam: `h:${pick.id}`, id: pick.id, n: pick.name, use: pick.use, light: pick.light, hi: 0, lo: 0, dish: pick, needs: pick.use.filter(id => basket.ids.includes(id)) };
    } else {
      const can = x => !no.includes(x.key) && (used[x.key] || 0) < x.max;
      // Not the same thing twice in a day, if the money allows another
      const other = want || how.thrifty ? null : kit.buys[s.slot].find(x => can(x) && !meals.some(y => y.day === s.day && y.key === x.key) && cost + x.hi <= limit + 0.001);
      const b = want || other || kit.buys[s.slot].find(can);
      if (!b) return null;
      m = { ...s, ...b }; cost += b.hi;
      if (cost > limit + 0.001) return null;
    }
    used[m.key] = (used[m.key] || 0) + 1; last = m.key;
    meals.push(m);
  }
  return { meals, cost: TH_F.round2(cost), shop: basket.ids, packs: basket.q, shopRm: basket.rm, basket };
}
// A quick floor on what a basket can cost: nearly every dish needs rice, bread, noodles, oats or potatoes, so
// slots beyond those portions have to be bought. Baskets that can't win are skipped without being tried.
const BASES = ["rice", "bread", "noodles", "ricenoodle", "oats", "potato", "sweetpotato"];
function floorCost(kit, slots, stock, b) {
  let n = 0;
  BASES.forEach(id => { if (fresh(stock, id, kit.ctx.today)) n += stock[id].n; });
  if (stock.chicken) n += stock.chicken.n;
  if (stock.beef) n += stock.beef.n;
  b.ids.forEach((id, i) => { if (BASES.includes(id)) n += b.portions[i]; });
  return b.rm + Math.max(0, slots.length - n) * kit.minBuy;
}
function cheapest(kit, slots, stock) {
  const key = `${slots.length}|${slots.length && slots[0].slot}|${stock === kit.t.stock}`;
  if (!kit.found.has(key)) kit.found.set(key, searchCheapest(kit, slots, stock));
  return kit.found.get(key);
}
function searchCheapest(kit, slots, stock) {
  let best = null;
  if (!slots.length) return { meals: [], cost: 0, shop: [], packs: [], shopRm: 0, basket: null };
  for (const b of kit.baskets) {
    if (b.ids.length > 3) continue;
    if (best && b.rm >= best.cost) break;
    if (best && floorCost(kit, slots, stock, b) >= best.cost) continue;
    [false, true].forEach(thrifty => {
      const f = fill(kit, slots, stock, b, best ? best.cost : Infinity, { thrifty });
      if (f && (!best || f.cost < best.cost)) best = f;
    });
  }
  return best;
}
// The best eating that fits in the money: variety, a proper meal over a snack, and something bought now and then
function richest(kit, slots, stock, money) {
  let best = null, top = -Infinity;
  const attempt = b => {
    const f = fill(kit, slots, stock, b, money);
    if (!f || !b.ids.every(id => f.meals.some(m => m.needs && m.needs.includes(id)))) return null;
    upgrade(kit, f, money);
    return { f, v: worth(f) - 0.3 * b.ids.length - 0.04 * f.cost };
  };
  const consider = b => { const x = attempt(b); if (x && x.v > top) { top = x.v; best = x.f; } };
  for (const b of kit.baskets) { if (b.rm > money + 0.001) break; if (b.even && floorCost(kit, slots, stock, b) <= money + 0.001) consider(b); }
  const least = cheapest(kit, slots, stock);
  if (least && least.basket) consider(least.basket);
  if (!best) return least && least.cost <= money + 0.001 ? least : null;
  // Two packs where one would do is money that could still be in their pocket
  best.basket.ids.forEach((id, i) => { if (best.basket.q[i] > 1) consider(kit.make(best.basket.ids, best.basket.q.map((n, j) => (j === i ? 1 : n)), false)); });
  return best;
}
// Spend what's spare on better meals, saving it up through the week so no single day takes it all
function upgrade(kit, f, money) {
  const spots = f.meals.filter(m => m.slot !== "B"), keep = Math.min(5, money * 0.08);
  const count = {};
  f.meals.forEach(m => { count[m.fam] = (count[m.fam] || 0) + 1; });
  spots.forEach((m, i) => {
    const share = (money - keep - f.cost) / Math.max(1, Math.ceil((spots.length - i) / 2));
    const no = m.day === 0 ? kit.nah[m.slot] : [];
    const near = f.meals.filter(x => Math.abs(x.day - m.day) <= 1 && x !== m).map(x => x.fam);
    if (m.kind === "home" && count[m.fam] < 2 && !m.light) return;
    const o = kit.buys[m.slot].filter(x => x.hi - m.hi <= share + 0.001 && !no.includes(x.key) && !near.includes(x.fam) && (count[x.fam] || 0) < Math.min(x.max, 2) && x.fam !== m.fam && (m.kind === "home" || count[m.fam] > 1 || near.includes(m.fam)));
    if (!o.length) return;
    const r = TH_F.mkRandom(`${kit.t.start}-${m.date}-${m.slot}`)();
    const b = o[Math.floor(r * o.length)];
    count[m.fam]--; count[b.fam] = (count[b.fam] || 0) + 1;
    f.cost = TH_F.round2(f.cost + b.hi - m.hi);
    const at = { day: m.day, date: m.date, slot: m.slot };
    ["use", "dish", "light", "needs"].forEach(k => { delete m[k]; });
    Object.assign(m, b, at);
  });
}
function worth(f) {
  const seen = {};
  return f.meals.reduce((s, m) => {
    const n = seen[m.fam] = (seen[m.fam] || 0) + 1;
    return s + 1 - 0.3 * (n - 1) - (m.light && m.slot !== "B" ? 0.8 : 0) + (m.kind === "home" && hearty(m) ? 0.4 : 0) + (m.kind === "home" && m.use.some(id => ["greens", "veg", "rootveg", "tomato"].includes(id)) ? 0.35 : 0);
  }, 0);
}

// "Nah": leave this meal out for that slot today, unless it's the only one that keeps everyone fed as long.
// Returns the new state, or null when there is nothing else the money can do.
function tahanNah(t, ctx, meal) {
  const was = t.nah.date === ctx.today ? t.nah : { date: ctx.today, B: [], L: [], D: [] };
  const next = { ...t, swaps: t.swaps + 1, nah: { ...was, [meal.slot]: was[meal.slot].concat(meal.key) } };
  const before = tahanPlan(t, ctx), after = tahanPlan(next, ctx);
  return after.covers >= before.covers && after.meals.some(m => m.day === 0 && m.slot === meal.slot) ? next : null;
}

// What a friend can send back after the trial. No amounts and no meals, only whether it was used and held.
function tahanSummary(t, today) {
  const last = today < t.until ? today : TH_F.addDays(t.until, -1), days = dayGap(t.start, last) + 1;
  const used = new Set(t.log.filter(e => !e.pre && e.date >= t.start && e.date <= last).map(e => e.date)).size;
  return { days, of: dayGap(t.start, t.until), used, meals: t.log.filter(e => !e.pre && e.slot !== "X").length, swaps: t.swaps, held: t.left >= 0, done: today >= t.until };
}

if (typeof module !== "undefined") module.exports = { TAHAN_KEY, TAHAN_DAYS, SHOP_IDS, KEEP_DAYS, validateTahan, tahanLog, tahanUnlog, tahanSettle, tahanBefore, tahanBought, tahanSlots, tahanPlan, tahanNah, tahanSummary, packMeals, buyRange, shopCost, dayGap };
