// =============================================================
// campus.js: what you can get at the APU cafeteria right now. Pure logic and saved state; the screens are in campusui.js.
//
// The stalls and prices in CAMPUS_MENU are SAMPLES. No published menu was found (checked 23 December 2026), so the
// screen says "Sample price" on each until the person types what they paid. Replace the list with the real boards
// when someone has them: { id: a meal in foods.js, n: the name on the board, at: the stall, rm: the price }.
// Stalls people add themselves are kept with "My usual places", so allergy checks and the other screens cover them too.
// =============================================================
/* global mealById, fitsDiet, mkRandom, usualSafe, storeGet, storeSet, USUAL_MAX */
const CP_F = (typeof mealById === "function") ? { mealById, fitsDiet, mkRandom, usualSafe }
  : { ...require("./foods.js"), ...require("./makan.js"), ...require("./decide.js") };
const CAMPUS_KEY = "ma-campus";
const CAMPUS_NAME = "APU cafeteria";
const CAMPUS_MENU = [
  { id: "nasilemak", n: "Nasi lemak", at: "Breakfast stall", rm: 3.5 },
  { id: "kayatoast", n: "Kaya toast set", at: "Breakfast stall", rm: 5 },
  { id: "chickenporridge", n: "Bubur ayam", at: "Breakfast stall", rm: 5 },
  { id: "chickenrice", n: "Nasi ayam", at: "Chicken rice stall", rm: 6.5 },
  { id: "ecorice", n: "Nasi campur, ayam", at: "Mixed rice stall", rm: 8 },
  { id: "ecoriceegg", n: "Nasi campur, telur", at: "Mixed rice stall", rm: 5.5 },
  { id: "ecoricetofu", n: "Nasi campur, tauhu", at: "Mixed rice stall", rm: 5.5 },
  { id: "ecoriceveg", n: "Nasi campur, sayur", at: "Mixed rice stall", rm: 5 },
  { id: "roticanai", n: "Roti canai, two", at: "Mamak stall", rm: 3.6 },
  { id: "rotitelur", n: "Roti telur", at: "Mamak stall", rm: 3 },
  { id: "thosai", n: "Thosai, two", at: "Mamak stall", rm: 5 },
  { id: "chapati", n: "Chapati, two", at: "Mamak stall", rm: 5 },
  { id: "bananaleaf", n: "Banana leaf rice", at: "Mamak stall", rm: 9.5 },
  { id: "meegoreng", n: "Mee goreng", at: "Mamak stall", rm: 7 },
  { id: "nasigorengkg", n: "Nasi goreng kampung", at: "Mamak stall", rm: 7.5 },
  { id: "panmee", n: "Pan mee soup", at: "Noodle stall", rm: 8 },
  { id: "currylaksa", n: "Curry laksa", at: "Noodle stall", rm: 9 },
  { id: "yongtaufoo", n: "Yong tau foo", at: "Noodle stall", rm: 7.5 },
  { id: "tunasandwich", n: "Tuna sandwich", at: "Drinks counter", rm: 6 }
];
const cpDay = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
// paid: the day each price was last confirmed. gone: the day it was sold out, so it's back tomorrow by itself.
function validateCampus(raw) {
  const days = o => Object.fromEntries(Object.entries(o && typeof o === "object" && !Array.isArray(o) ? o : {}).filter(([id, d]) => /^[a-z0-9]{1,24}$/.test(id) && cpDay(d)).slice(0, 100));
  return { paid: days(raw && raw.paid), gone: days(raw && raw.gone) };
}
const loadCampus = () => validateCampus(storeGet(CAMPUS_KEY, null));
const saveCampus = c => storeSet(CAMPUS_KEY, validateCampus(c));

// Everything this person can eat there for this meal.
//   ctx: { diet, slot, today, state, own, paid: { id: RM }, never: [ids], ate: [ids or names eaten today], cap: most to spend (0: any), left?: RM left }
// Returns { can, over, gone }: affordable now, too dear, and sold out today
function campusList(ctx) {
  // A drink or a kuih is sold all day, but it isn't lunch
  const snack = u => u.slots.join("") === "S";
  const rows = (ctx.own || []).filter(u => (u.slots.includes(ctx.slot) || snack(u)) && CP_F.usualSafe(u, ctx.diet)).map(u => ({ id: u.id, own: true, n: u.n, at: u.place, rm: u.rm, ...(snack(u) ? { snack: true } : {}) }))
    .concat(CAMPUS_MENU.filter(x => {
      const m = CP_F.mealById(x.id);
      return m.slots.includes(ctx.slot) && CP_F.fitsDiet(m, ctx.diet) && !(ctx.never || []).includes(x.id);
    }).map(x => ({ ...x, own: false, sample: ctx.paid[x.id] === undefined, rm: ctx.paid[x.id] !== undefined ? ctx.paid[x.id] : x.rm })))
    .map(x => ({ ...x, checked: ctx.state.paid[x.id] || null, sold: ctx.state.gone[x.id] === ctx.today }));
  // Real prices first, today's meals last, and the rest in an order that changes each day
  const score = x => (x.snack && ctx.slot !== "S" ? -9 : 0) + (x.own || !x.sample ? 2 : 0) - ((ctx.ate || []).some(e => e === x.id || e === x.n) ? 5 : 0) + CP_F.mkRandom(`${ctx.today}-${ctx.slot}-${x.id}`)();
  rows.sort((a, b) => score(b) - score(a));
  const most = Math.min(ctx.cap || Infinity, ctx.left === undefined ? Infinity : ctx.left), ok = x => x.rm <= most + 0.001;
  return { can: rows.filter(x => !x.sold && ok(x)), over: rows.filter(x => !x.sold && !ok(x)), gone: rows.filter(x => x.sold) };
}

// A menu typed or pasted, one dish a line with the price at the end: "Nasi ayam 6.50", "2. Mee goreng - RM7"
function parseMenu(text) {
  const dishes = [], bad = [];
  String(text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 60).forEach(line => {
    const m = line.match(/^(?:\d{1,2}[.)]\s*)?(.*?)[\s.\-–:=]*(?:rm)?\s*(\d{1,3}(?:[.,]\d{1,2})?)$/i), rm = m ? Number(m[2].replace(",", ".")) : NaN, n = m ? m[1].replace(/\s+/g, " ").trim().slice(0, 60) : "";
    if (/[a-z\u00c0-\uffff]/i.test(n) && rm > 0 && rm <= 200) { if (!dishes.some(d => d.n.toLowerCase() === n.toLowerCase())) dishes.push({ n, rm: Math.round(rm * 100) / 100, base: menuBase(n) }); } else bad.push(line.slice(0, 60));
  });
  return { dishes, bad };
}
function menuBase(n) {
  const s = n.toLowerCase();
  return /mee\b|mi\b|noodle|bihun|kuey|kway|koay|laksa|maggi|pasta|spaghetti/.test(s) ? "noodle" : /roti|thosai|tosai|chapati|capati|naan|toast|bread|sandwich|burger/.test(s) ? "roti" : /nasi|rice|bubur|porridge/.test(s) ? "rice" : "other";
}
// Which meals a dish typed from a menu board can be. Drinks, kuih and sweet things are never planned as a meal
const menuSlots = n => (menuBase(n) === "other" && /\b(teh|tea|kopi|coffee|latte|cappuccino|milo|horlicks|nescafe|cham|sirap|bandung|jus|juice|air|ais|ice|iced|water|soya|soda|cola|coke|100 ?plus|smoothie|milkshake|kuih|karipap|curry ?puffs?|pisang|cekodok|cucur|donuts?|doughnuts?|cookies?|biskut|biscuits?|kek|cakes?|muffins?|aiskrim|cendol|keropok|buah|fruit)\b/i.test(n) ? ["S"] : ["B", "L", "D"]);
if (typeof module !== "undefined") module.exports = { CAMPUS_KEY, CAMPUS_NAME, CAMPUS_MENU, validateCampus, campusList, parseMenu, menuBase, menuSlots };
