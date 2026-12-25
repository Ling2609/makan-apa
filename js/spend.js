// =============================================================
// spend.js: what someone spent, saved by an earlier version from a receipt or by hand, and still counted in their week.
// Checked on the way in, like everything else read from storage. Pure logic; unit tested.
// =============================================================

/* global mealById, MEALS, PACKS, round2 */
const RC_F = (typeof mealById === "function") ? { mealById, MEALS, PACKS, round2 } : require("./foods.js");

const RECEIPT_MAX_LINES = 80;
const RECEIPT_MAX_RM = 2000;

// ---------- the confirmed spend record ----------
const SPEND_CATS = ["meal", "drink", "snack", "groceries", "fees", "other"];
const SPEND_MAX = 400; // receipts kept on the device (a semester and a bit)
function validateSpend(raw) {
  if (!raw || typeof raw !== "object") return null;
  const date = typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : null;
  // a real calendar day, and not in the future (a day of slack for time zones)
  if (!date || !rcRealDay(date) || date > rcKey(new Date(Date.now() + 86400000))) return null;
  const items = (Array.isArray(raw.items) ? raw.items : []).slice(0, RECEIPT_MAX_LINES).map(it => {
    if (!it || typeof it !== "object") return null;
    const rm = Number(it.rm);
    const label = typeof it.label === "string" ? it.label.replace(/\s+/g, " ").trim().slice(0, 60) : "";
    if (!label || !Number.isFinite(rm) || rm < -RECEIPT_MAX_RM || rm > RECEIPT_MAX_RM) return null;
    const out = { label, rm: RC_F.round2(rm), category: SPEND_CATS.includes(it.category) ? it.category : "other" };
    if (typeof it.mealId === "string" && RC_F.mealById(it.mealId)) out.mealId = it.mealId;
    if (typeof it.packId === "string" && RC_F.PACKS[it.packId]) out.packId = it.packId;
    if (["B", "L", "D", "S"].includes(it.slot)) out.slot = it.slot; // the check-in meal this line was counted as
    return out;
  }).filter(Boolean);
  if (!items.length) return null;
  const total = Number(raw.total);
  const sum = RC_F.round2(items.reduce((s, it) => s + it.rm, 0));
  return {
    // Old records without an id get a stable one from their content; new records get newSpendId()
    id: typeof raw.id === "string" && /^[a-z0-9]{4,16}$/i.test(raw.id) ? raw.id : "s" + Math.abs(rcHash(date + JSON.stringify(items) + String(raw.at || ""))).toString(36),
    date, store: typeof raw.store === "string" ? raw.store.slice(0, 40) : "",
    items, total: Number.isFinite(total) && total >= 0 && total <= RECEIPT_MAX_RM ? RC_F.round2(total) : sum,
    source: raw.source === "receipt" ? "receipt" : "typed"
  };
}
// Two identical spends (same coffee, same day) are two spends: a repeated id gets a new one, never dropped
function validateSpendLog(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw.map(validateSpend).filter(Boolean).map((s, i) => {
    let id = s.id, n = i;
    while (seen.has(id)) id = (s.id.slice(0, 12) + (n++).toString(36)).slice(0, 16);
    seen.add(id);
    return id === s.id ? s : { ...s, id };
  }).slice(0, SPEND_MAX);
}
// The student changed a receipt-linked meal in the check-in: the receipt no longer stands for that meal.
// Its lines lose that slot (they stay in My real week as their own spend; nothing is deleted).
function unslotSpends(spends, ids, date, slot) {
  const want = new Set(ids || []);
  return validateSpendLog(spends).map(sp => (!want.has(sp.id) || sp.date !== date) ? sp
    : { ...sp, items: sp.items.map(it => { if (it.slot !== slot) return it; const { slot: _s, ...rest } = it; return rest; }) });
}
// A fresh id for a new spend: random, so two identical spends never share one
function newSpendId(rand = Math.random) {
  let id = "s";
  while (id.length < 12) id += Math.floor(rand() * 36).toString(36);
  return id;
}
function rcKey(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function rcRealDay(key) { const [y, m, d] = key.split("-").map(Number); const t = new Date(y, m - 1, d); return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d; }
function rcHash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

if (typeof module !== "undefined") module.exports = { RC_F, RECEIPT_MAX_LINES, RECEIPT_MAX_RM, validateSpend, validateSpendLog, unslotSpends, newSpendId, SPEND_CATS, SPEND_MAX, rcKey, rcRealDay, rcHash };
