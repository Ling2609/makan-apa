// =============================================================
// makanui.js — Makan Apa? screens: Home, Pick for me, Eating with friends, Meal collection.
// The maths lives in makan.js and the sourced facts in knowledge.js; this is the interface.
// app.js passes `ui` (its helpers and state) to render().
// =============================================================
/* global KEYS, storeGet, storeSet, MEALS, mealById, mealStats, VENUES, ALLERGENS, allergenName, healthyPlate, FV_TARGET_G, SOURCES,
   KNOWLEDGE, SWAPDATA, MK_SLOT_NAME, HOME_ITEMS, mkSlotForHour, pick, validateAte, logAte, weekState, mealBudgetFor, groupPick,
   quizQuestions, plateCheck, keyOf, ingShort, planDay, validateLog, record, summary, toKey, addDays, PLAN_SLOTS, defaultProfile, validateHistory, evaluate, mealCost,
   CRAVE, CRAVE_BASES, CRAVE_KINDS, craveOrder, decideFrom, decideNext */
const MA_ROUTES = ["home", "day", "collection", "pick", "friends"];

const MA_UI = (function () {
  "use strict";
  let ui = null;
  const $ = sel => ui.view.querySelector(sel);
  const $$ = sel => [...ui.view.querySelectorAll(sel)];
  const query = () => new URLSearchParams((location.hash.split("?")[1] || ""));
  const todayKey = () => keyOf(new Date());
  const LEVEL = {
    strong: { label: "Strong evidence", cls: "ev-strong", tip: "A guideline, systematic review or official food table" },
    some: { label: "Some evidence", cls: "ev-some", tip: "At least one human study" },
    lab: { label: "Lab only", cls: "ev-lab", tip: "Lab or animal study: not tested in people" },
    myth: { label: "Myth", cls: "ev-myth", tip: "Tested and not supported, or no evidence" }
  };
  const badge = level => { const l = LEVEL[level] || LEVEL.some; return `<span class="ev ${l.cls}" title="${l.tip}">${ui.esc(l.label)}</span>`; };
  const srcLink = ev => ev && ev.url ? `<a class="src" href="${ui.esc(ev.url)}" target="_blank" rel="noopener">${ui.esc(shorten(ev.source || "Source"))}</a>` : ev && ev.source ? `<span class="src">${ui.esc(shorten(ev.source))}</span>` : "";
  const shorten = s => (s.length > 90 ? s.slice(0, 88).replace(/[ ,;]+[^ ]*$/, "") + "…" : s);
  const evLine = ev => ev ? `<p class="ev-line">${badge(ev.level)} ${srcLink(ev)}</p>` : "";
  const backTo = (href, label) => `<a class="btn btn-ghost back-link" href="${href}">${ui.icon("back")} ${label}</a>`;

  // ---------- stored choices ----------
  function loadPrefs() {
    const raw = storeGet(KEYS.picks, null) || {};
    const ids = a => (Array.isArray(a) ? a.filter(id => typeof id === "string" && mealById(id)) : []);
    const have = {};
    if (raw.have && typeof raw.have === "object") HOME_ITEMS.forEach(id => { if (raw.have[id] === true) have[id] = true; });
    const opts = raw.opts && typeof raw.opts === "object" ? raw.opts : {};
    return {
      never: ids(raw.never),
      notNow: raw.notNow && raw.notNow.date === todayKey() ? ids(raw.notNow.ids) : [],
      have,
      opts: { time: ["5", "15", "30", "any"].includes(String(opts.time)) ? String(opts.time) : "any", mode: ["any", "buy", "cook"].includes(opts.mode) ? opts.mode : "any",
        mood: ["any", "light", "filling"].includes(opts.mood) ? opts.mood : "any" },
      guideDone: raw.guideDone === true,
      budgetSet: raw.budgetSet !== false // false: the weekly budget is still our guess
    };
  }
  function savePrefs(p) {
    storeSet(KEYS.picks, { never: p.never, notNow: { date: todayKey(), ids: p.notNow }, have: p.have, opts: p.opts, guideDone: p.guideDone, budgetSet: p.budgetSet });
  }
  const loadAte = () => validateAte(storeGet(KEYS.ate, null));

  // ---------- the day so far: from the running plan's check-in if there is one, else from the "ate" log ----------
  function planToday() {
    const p = ui.loadPlan();
    if (!p || !p.started) return null;
    const idx = planDay(p.start, new Date());
    if (idx < 0 || idx > 6) return null;
    return { p, idx, log: validateLog(storeGet(KEYS.checkin, null)) };
  }
  const mealByName = name => MEALS.find(m => m.name === name) || null;
  const round2 = n => Math.round(n * 100) / 100;
  // Money a weekly plan's check-in spent on the dates from..to (both "YYYY-MM-DD"): meals bought or eaten
  // instead, plus the groceries if the shop fell in that range. Used for weeks a running plan doesn't cover.
  function checkinSpend(plan, start, log, from, to) {
    let sum = 0;
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, d);
      if (date < from || date > to) continue;
      PLAN_SLOTS.forEach(s => {
        const e = log.days[String(d)] && log.days[String(d)][s];
        if (!e) return;
        if (e.status === "other") sum += e.rm || 0;
        else if (e.status === "planned") { const m = plan[d] && mealById(plan[d][s]); if (m && m.source === "buy") sum += e.rm !== undefined ? e.rm : mealStats(m).rm; }
      });
    }
    const shop = addDays(start, -1);
    if (log.groceries && ((shop >= from && shop <= to) || (start >= from && start <= to))) sum += log.groceryRm !== undefined ? log.groceryRm : evaluate(plan, {}).grocery;
    return sum;
  }
  // Everything spent from..to: meals logged with Pick for me, past plans' check-ins (a plan remade mid-week),
  // and the current plan's check-in unless it's counted separately
  function spendIn(from, to, skipCurrent) {
    let sum = 0;
    loadAte().forEach(e => { if (e.date >= from && e.date <= to) sum += e.rm || 0; });
    validateHistory(storeGet(KEYS.history, null)).forEach(h => { sum += checkinSpend(h.plan, h.start, validateLog(h.log), from, to); });
    if (!skipCurrent) {
      const p = ui.loadPlan();
      if (p && p.started) sum += checkinSpend(p.plan, p.start, validateLog(storeGet(KEYS.checkin, null)), from, to);
    }
    return round2(sum);
  }
  function dayState() {
    const prof = ui.profile();
    const now = new Date();
    const pt = planToday();
    if (!pt) {
      const ate = loadAte();
      const ws = weekState(prof, ate, now);
      const entries = ate.filter(e => e.date === todayKey());
      const spent = spendIn(ws.weekStart, todayKey(), false);
      return { mode: "log", ...ws, spent, weekLeft: round2(prof.budget - spent), fromPlan: round2(spent - ws.spent) > 0, entries, ate };
    }
    const { p, idx, log } = pt;
    const sm = summary(p.plan, log, idx, ui.loadHave());
    const day = log.days[String(idx)] || {};
    const entries = [];
    PLAN_SLOTS.forEach(s => {
      const e = day[s];
      if (!e || e.status === "skipped") return;
      const meal = e.status === "planned" ? mealById(p.plan[idx][s]) : mealByName(e.label);
      if (e.status === "planned" && !meal) return; // a tick on a slot the plan no longer has
      entries.push({ date: todayKey(), slot: s, mealId: meal ? meal.id : undefined, label: e.status === "planned" ? meal.name : e.label, rm: e.status === "planned" ? (e.rm !== undefined ? e.rm : mealStats(meal).rm) : e.rm || 0 });
    });
    const today = { fv: 0, salty: 0, sugary: 0, rm: 0, ids: [] };
    entries.forEach(e => { const m = e.mealId && mealById(e.mealId); if (!m) return; const st = mealStats(m); today.fv += st.fv; if (st.salty) today.salty++; if (st.sugary) today.sugary++; today.ids.push(m.id); });
    const ate = loadAte();
    const ws = weekState(prof, ate, now);
    // Also meals logged with Pick for me in this plan week before the plan took over (e.g. earlier on a start-today day)
    const spent = round2(sm.cashOut + spendIn(p.start, todayKey(), true));
    return { mode: "plan", plan: p, idx, log, entries, today, recent: ws.recent, spent, weekLeft: round2(prof.budget - spent), daysLeft: 7 - idx };
  }
  function saveEaten(st, slot, meal, cost, label) {
    if (st.mode === "plan") {
      const planned = st.plan.plan[st.idx][slot];
      const entry = meal && planned === meal.id ? { status: "planned", rm: mealStats(meal).rm } : { status: "other", rm: meal ? cost.toBuy : cost, label: meal ? meal.name : label };
      storeSet(KEYS.checkin, record(st.log, st.idx, slot, entry));
      return;
    }
    const entry = { date: todayKey(), slot, rm: meal ? cost.total : cost, label: meal ? meal.name : label, at: Date.now() };
    if (meal) entry.mealId = meal.id;
    storeSet(KEYS.ate, logAte(loadAte(), entry));
  }
  function undoEaten(st, slot) {
    if (st.mode === "plan") { storeSet(KEYS.checkin, record(validateLog(storeGet(KEYS.checkin, null)), st.idx, slot, null)); return; }
    storeSet(KEYS.ate, loadAte().filter(e => !(e.date === todayKey() && e.slot === slot)));
  }

  // What was logged for this meal before, so Undo puts it back instead of leaving the meal empty
  const loggedBefore = (st, slot) => st.mode === "plan" ? ((st.log.days[String(st.idx)] || {})[slot] || null) : (loadAte().find(e => e.date === todayKey() && e.slot === slot) || null);
  function undoLogged(l, slot) {
    const st = dayState();
    if (l && l.prev && st.mode === "plan" && l.mode === "plan") storeSet(KEYS.checkin, record(st.log, st.idx, slot, l.prev));
    else if (l && l.prev && l.mode === "log") storeSet(KEYS.ate, logAte(loadAte(), l.prev));
    else undoEaten(st, slot);
  }

  // The meal to offer first: now, or the next one not logged yet today
  function nextSlot(eaten) {
    const order = ["B", "L", "D", "S"].filter(s => s !== "B" || ui.profile().breakfast !== false);
    const now = currentSlot();
    const from = Math.max(0, order.indexOf(now));
    return order.slice(from).find(s => !eaten.includes(s)) || now;
  }
  function currentSlot() {
    const s = mkSlotForHour(new Date().getHours());
    const prof = ui.profile();
    return s === "B" && prof.breakfast === false ? "L" : s;
  }
  const slotWord = s => MK_SLOT_NAME[s].toLowerCase().replace("snack or supper", "a snack");

  // =============================================================
  // DECIDE: the first screen. A craving, one more question, one meal.
  // The two questions live in the address (#home?b=rice&k=b), so Back goes one question back.
  // =============================================================
  let dec = null; // { key, seen, nahs, done } for the question in the address
  const decSlots = () => ["B", "L", "D", "S"];
  const slotShort = s => MK_SLOT_NAME[s].replace("Snack or supper", "Supper");
  const decHref = (slot, b, k) => `#home?s=${slot}${b ? `&b=${b}` : ""}${k ? `&k=${k}` : ""}`;
  function renderDecide() {
    const st = dayState(), prefs = loadPrefs(), prof = ui.profile(), q = query();
    const slot = decSlots().includes(q.get("s")) ? q.get("s") : nextSlot(st.entries.map(e => e.slot));
    const b = q.get("b") === "any" || Object.hasOwn(CRAVE_KINDS, q.get("b") || "") ? q.get("b") : null;
    const k = b && ["a", "b", "any"].includes(q.get("k")) ? q.get("k") : null;
    const key = `${todayKey()}|${slot}|${b}|${k}`;
    const sameMeal = dec && dec.key.split("|").slice(0, 2).join() === `${todayKey()},${slot}`;
    if (!dec || dec.key !== key) dec = { key, seen: [], nahs: sameMeal ? dec.nahs : [], done: null };
    const ctx = { profile: prof, slot, never: prefs.never, recent: st.recent, today: st.today.ids, nahs: dec.nahs, seed: `${todayKey()}-${slot}` };
    if (prefs.budgetSet) { ctx.weekLeft = Math.max(0, st.weekLeft); ctx.mealBudget = mealBudgetFor(prof.budget, slot, prof.breakfast !== false); }
    if (dec.done) return decideDone(slot);
    const { list, short } = decideFrom(ctx);
    if (!list.length) return decideNone(slot, short, st);
    // Rules or budget changed since a meal was offered: forget offers that no longer fit
    if (dec.seen.some(id => !list.some(m => m.id === id))) { dec.seen = []; dec.duel = false; }
    const has = (base, kind) => list.some(m => CRAVE[m.id].base === base && (!kind || CRAVE[m.id].kind === kind));
    if (!b) return decideBase(slot, CRAVE_BASES.filter(([id]) => has(id)));
    if (b !== "any" && !k && has(b, "a") && has(b, "b")) return decideKind(slot, b);
    const base = b === "any" ? null : b, kind = k && k !== "any" ? k : null;
    if (!dec.seen.length) { const m = decideNext(ctx, base, kind); dec.seen = [m.id]; }
    if (dec.duel) return decideDuel(slot, st);
    decideMeal(slot, st, base, () => decideNext(ctx, base, kind, dec.seen));
  }
  const decideFrame = (cls, html) => { ui.view.innerHTML = `<div class="page decide ${cls}">${html}</div>`; };
  const tiles = rows => `<div class="decide-tiles">${rows.map(([href, label], i) => `<a class="decide-tile t${i}" href="${href}">${label}</a>`).join("")}</div>`;
  function decideBase(slot, bases) {
    decideFrame("decide-ask", `
      <label class="decide-slot">For <select id="decide-slot" aria-label="Which meal">${decSlots().map(s => `<option value="${s}" ${s === slot ? "selected" : ""}>${slotShort(s).toLowerCase()}</option>`).join("")}</select></label>
      <h1>Don't think. What sounds good?</h1>
      ${tiles(bases.map(([id, name]) => [decHref(slot, id), name]))}
      <a class="decide-any" id="decide-any" href="${decHref(slot, "any")}">Anything lah, you choose</a>`);
    $("#decide-slot").addEventListener("change", e => { location.hash = decHref(e.target.value); });
  }
  function decideKind(slot, b) {
    const K = CRAVE_KINDS[b];
    decideFrame("decide-ask", `
      <a class="decide-back" href="${decHref(slot)}">${ui.icon("back")} Back</a>
      <h1>${K.q}</h1>
      ${tiles([[decHref(slot, b, "a"), K.a], [decHref(slot, b, "b"), K.b]])}
      <a class="decide-any" href="${decHref(slot, b, "any")}">Either. You choose</a>`);
  }
  // Moves within one question (nah, last round, done) redraw in place and move focus to the new heading
  function decideAgain() {
    renderDecide();
    ui.view.scrollTo(0, 0);
    const h = $("h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  }
  const mayContain = m => { const all = [...new Set(m.contains.concat(m.may))].map(allergenName).map(s => s.toLowerCase()); return all.length ? `Can contain ${all.join(", ")}. ${craveOrder(m.id) ? "Ask the seller." : "Check the label."}` : `The usual recipe has none of the ${ALLERGENS.length} common allergens. Still ask the seller.`; };
  function decideMeal(slot, st, base, next) {
    const m = mealById(dec.seen[dec.seen.length - 1]), c = CRAVE[m.id];
    const more = dec.seen.length > 1 || !!next();
    const lead = dec.seen.length > 1 ? "Fine. Then eat this:" : base ? "Decided. Eat this:" : "You said anything. Eat this:";
    decideFrame("decide-pick", `
      <a class="decide-back" href="${decHref(slot)}">${ui.icon("back")} Start over</a>
      <div class="decide-verdict"><p class="decide-lead">${lead}</p>
        <h1 id="decide-name">${ui.esc(c.n)}</h1>
        <p class="decide-with">${ui.esc(c.d)}</p>
        <p class="decide-facts"><span class="num">${ui.rm(mealStats(m).rm)}</span>, ${m.min} minutes, ${ui.esc((VENUES[m.venue] || "buy").toLowerCase())}</p></div>
      <p class="decide-may">${ui.esc(mayContain(m))}</p>
      <div class="decide-actions">
        <button type="button" class="btn decide-go" id="decide-eat">OK, eating this</button>
        ${more ? `<button type="button" class="btn btn-quiet" id="decide-nah">Nah</button>` : `<a class="btn btn-quiet" href="#pick?slot=${slot}&mode=cook">Cook instead</a>`}
      </div>`);
    $("#decide-eat").addEventListener("click", () => decideEat(m, slot));
    const nah = $("#decide-nah");
    if (nah) nah.addEventListener("click", () => {
      if (ui.busy()) return;
      ui.guard();
      dec.nahs = [...new Set(dec.nahs.concat(m.id))];
      const n = dec.seen.length < 2 ? next() : null;
      if (n) dec.seen.push(n.id); else dec.duel = true;
      decideAgain();
    });
  }
  // Two nahs: no third option, just the two already seen
  function decideDuel(slot) {
    const two = dec.seen.slice(0, 2).map(mealById);
    decideFrame("decide-duel", `
      <a class="decide-back" href="${decHref(slot)}">${ui.icon("back")} Start over</a>
      <h1>Last round. Tap one, then go.</h1>
      <p class="lead">You said no twice. More options won't help.</p>
      <div class="decide-tiles">${two.map((m, i) => `<button type="button" class="decide-tile t${i}" data-duel="${m.id}"><span>${ui.esc(CRAVE[m.id].n)}</span><small>${ui.esc(CRAVE[m.id].d)}, ${ui.rm(mealStats(m).rm)}</small></button>`).join("")}</div>
      <button type="button" class="decide-any" id="decide-coin">Still stuck? I'll choose</button>`);
    $$("[data-duel]").forEach(b => b.addEventListener("click", () => decideEat(mealById(b.dataset.duel), slot)));
    $("#decide-coin").addEventListener("click", () => decideEat(two[Math.random() < 0.5 ? 0 : 1], slot));
  }
  function decideEat(m, slot) {
    if (ui.busy()) return;
    ui.guard();
    const st = dayState(), prev = loggedBefore(st, slot);
    saveEaten(st, slot, m, mealCost(m, {}));
    dec.done = { id: m.id, prev, mode: st.mode, left: dayState().weekLeft };
    decideAgain();
    ui.say(`${CRAVE[m.id].n} it is. Added to your day`);
  }
  function decideDone(slot) {
    const m = mealById(dec.done.id), order = craveOrder(m.id), set = loadPrefs().budgetSet, left = dec.done.left;
    decideFrame("decide-done", `
      <h1>Go eat.</h1>
      ${order ? `<p class="decide-lead">Say this at the counter:</p><p class="decide-order">“${ui.esc(order)}”</p>` : `<p class="decide-lead">Pick this up at a convenience store:</p><p class="decide-order">${ui.esc(CRAVE[m.id].n)}</p>`}
      <p class="decide-lead">Bring <span class="num">${ui.rm(mealStats(m).rm)}</span>.</p>
      <div class="decide-note">${set ? `<p>${left < 0 ? `That puts you ${ui.rm(-left)} over this week's budget.` : `${ui.rm(left)} left this week.`} I won't lead with this again tomorrow.</p>`
        : `<p>I won't lead with this again tomorrow. Tell me your weekly budget and I'll stay inside it too.</p><button type="button" class="btn btn-quiet" data-open-settings>Set a budget</button>`}</div>
      <div class="decide-actions"><a class="btn decide-go" href="#day">See my day</a><button type="button" class="btn btn-quiet" id="decide-undo">Undo</button></div>`);
    $("#decide-undo").addEventListener("click", () => {
      undoLogged(dec.done, slot);
      dec.done = null; dec.duel = false;
      decideAgain(); ui.say("Undone. It's off your day");
    });
  }
  function decideNone(slot, short, st) {
    decideFrame("decide-none", `
      <h1>${short ? "Not enough left to buy a meal." : "Nothing here is safe for you to buy."}</h1>
      <p class="lead">${short ? `You have ${ui.rm(Math.max(0, st.weekLeft))} left this week. Something from your kitchen will be cheaper.` : `I won't guess with food rules or allergies. I can look for something to make for ${slotWord(slot)} instead.`}</p>
      <div class="decide-actions"><a class="btn decide-go" href="#pick?slot=${slot}&mode=cook">Find something to cook</a>
        <button type="button" class="btn btn-quiet" data-open-settings>${short ? "Change budget" : "Change my rules"}</button></div>`);
  }

  // =============================================================
  // MY DAY (what you ate, money, and the other ways to pick)
  // =============================================================
  function renderDay() {
    const prof = ui.profile();
    const st = dayState();
    const prefs = loadPrefs();
    const eatenSlots = st.entries.map(e => e.slot);
    const slot = nextSlot(eatenSlots);
    const fv = Math.round(st.today.fv || 0);
    const fvPct = Math.min(100, (fv / FV_TARGET_G) * 100);
    const left = st.weekLeft;
    const leftPct = Math.max(0, Math.min(100, (left / prof.budget) * 100));
    const heroI = heroIndex();
    const hero = KNOWLEDGE.heroes[heroI];
    const planNext = st.mode === "plan" ? ["B", "L", "D"].find(s => !eatenSlots.includes(s) && st.plan.plan[st.idx][s]) : null;
    const slots = ["B", "L", "D", "S"].filter(s => s !== "B" || prof.breakfast !== false);
    ui.view.innerHTML = `<div class="page home">
      <section class="home-hero">
        <p class="eyebrow">${new Date().toLocaleDateString("en-MY", { weekday: "long", day: "numeric", month: "short" })}</p>
        <div class="home-hero-copy"><h1>My day</h1>
        <p class="lead">What you've eaten and what's left.</p>
        <a class="btn btn-hero" href="#home" id="decide-now">${ui.icon("plate")} Decide my ${slot === "S" ? "snack" : slotWord(slot)}</a>
        <div class="home-alt">
          <a class="btn btn-quiet" href="#friends">${ui.icon("users")} With friends</a>
          <a class="btn btn-quiet" href="#plan">${ui.icon("calendar")} Plan my week</a>
        </div></div>
        <div class="home-food-scene" aria-hidden="true"><img src="assets/food/kopitiam-hero.webp" alt="" width="1536" height="1024"></div>
      </section>
      <section class="card today-card" aria-labelledby="today-h">
        <div class="card-head"><h2 id="today-h" class="card-title">Today</h2>${st.mode === "plan" ? `<a class="btn btn-ghost" href="#today">${ui.icon("today")} Plan check-in</a>` : ""}</div>
        <ul class="slot-pills">${slots.map(s => {
          const e = st.entries.find(x => x.slot === s);
          const m = e && e.mealId && mealById(e.mealId);
          const name = MK_SLOT_NAME[s].replace("Snack or supper", "Snack");
          return `<li><button type="button" class="slot-pill ${e ? "eaten" : ""}" data-slot-pill="${s}">
            <span class="sp-name">${name}</span>
            ${e ? `<span class="sp-what">${ui.esc(e.label)}</span><span class="sp-rm num">${e.rm > 0 || !m || m.source === "buy" ? ui.rm(e.rm) : "groceries"}</span>`
              : `<span class="sp-what muted">${ui.icon("plus")} Log</span>`}
            <span class="sr-only">${e ? ", tap to change" : `: log ${name.toLowerCase()}`}</span></button></li>`;
        }).join("")}</ul>
        <div class="gauges">
          ${!prefs.budgetSet ? `<div class="gauge"><div class="gauge-head"><span>${ui.icon("wallet")} Spent this week</span><span class="num">${ui.rm(st.spent)}</span></div><button type="button" class="btn btn-quiet" data-open-settings>Set a weekly budget</button></div>` : `<div class="gauge"><div class="gauge-head"><span>${ui.icon("wallet")} Left this week</span><span class="num ${left < 0 ? "bad" : ""}">${ui.rm(left)}</span></div>
            <div class="meter ${left < 0 ? "over" : ""}" role="img" aria-label="${ui.rm(left)} left of ${ui.rm0(prof.budget)}"><span style="width:${leftPct}%"></span></div></div>`}
          <div class="gauge"><div class="gauge-head"><span>${ui.icon("leaf")} Fruit &amp; veg</span><span class="num">${fv} / ${FV_TARGET_G} g</span></div>
            <div class="meter leaf" role="img" aria-label="${fv} of ${FV_TARGET_G} grams today"><span style="width:${fvPct}%"></span></div></div>
        </div>
        <p class="tiny muted gauge-note">${prefs.budgetSet ? `${ui.rm0(prof.budget)} a week` : "Money"}, ${st.mode === "plan" ? "from your plan's check-in" : st.fromPlan ? "from meals you logged and your plan's check-in since Monday" : "from meals you logged since Monday"}. Fruit and veg: WHO suggests at least ${FV_TARGET_G} g a day${sourceA("WHO_D")}.</p>
        ${planNext ? `<p class="small plan-next">${ui.icon("calendar")} Your plan says ${slotWord(planNext)}: <strong>${ui.esc(mealById(st.plan.plan[st.idx][planNext]).name)}</strong>.</p>` : ""}
      </section>
      <section class="home-quick-menu" aria-labelledby="quick-menu-title"><div class="quick-menu-label"><h2 id="quick-menu-title">Pick by mood</h2></div><button type="button" class="quick-mood" data-quick-mood="quick"><span class="mood-icon">${ui.icon("bolt")}</span><strong>Between classes.</strong><small>15 minutes or less</small><span class="mood-arrow" aria-hidden="true">↗</span></button><button type="button" class="quick-mood" data-quick-mood="light"><span class="mood-icon">${ui.icon("leaf")}</span><strong>Keep it light.</strong><small>A lighter meal mood</small><span class="mood-arrow" aria-hidden="true">↗</span></button><button type="button" class="quick-mood" data-quick-mood="cook"><span class="mood-icon">${ui.icon("pot")}</span><strong>Made by me.</strong><small>Cook or kettle options</small><span class="mood-arrow" aria-hidden="true">↗</span></button></section>
      <section class="home-discover card"><div><h2>Meal collection</h2></div><div class="btn-row"><a class="btn btn-quiet" href="#collection">${ui.icon("plate")} Explore meals</a><a class="btn btn-ghost" href="#collection?max=5">${ui.icon("wallet")} RM5 or less</a><a class="btn btn-ghost" href="#collection?saved=1">${ui.icon("star")} Saved meals</a><button type="button" class="btn btn-ghost" data-replay-tour>${ui.icon("info")} Show me around</button></div></section>
      <p class="fact-teaser"><span class="ft-label">${ui.icon("star")} Did you know?</span>
        <span class="ft-text"><strong>${ui.esc(hero.name)}${hero.zh ? ` ${ui.esc(hero.zh)}` : ""}:</strong> ${ui.esc(firstSentence(hero.fact))}</span></p>
    </div>`;
    $$("[data-quick-mood]").forEach(b => b.addEventListener("click", () => {
      const p = loadPrefs();
      p.opts = { time: "any", mode: "any", mood: "any" };
      if (b.dataset.quickMood === "quick") p.opts.time = "15";
      if (b.dataset.quickMood === "light") p.opts.mood = "light";
      if (b.dataset.quickMood === "cook") p.opts.mode = "cook";
      savePrefs(p); location.hash = `pick?slot=${slot}`;
    }));
    $$("[data-slot-pill]").forEach(b => b.addEventListener("click", () => {
      const s = b.dataset.slotPill;
      const e = st.entries.find(x => x.slot === s);
      if (e) openLogged(s, e); else openLog(s);
    }));
  }
  function heroIndex() {
    const prof = ui.profile();
    const start = [...todayKey()].reduce((a, c) => a + c.charCodeAt(0), 0);
    for (let k = 0; k < KNOWLEDGE.heroes.length; k++) {
      const i = (start + k) % KNOWLEDGE.heroes.length;
      if (!prof || !namedAllergens(KNOWLEDGE.heroes[i].name).some(a => prof.diet.allergies.includes(a))) return i;
    }
    return start % KNOWLEDGE.heroes.length;
  }
  const firstSentence = t => { const m = /^(.+?[.!?])(\s|$)/.exec(t); return m ? m[1] : t; };
  // A logged meal: see it, change it or remove it
  function openLogged(slot, e) {
    ui.openSheet(MK_SLOT_NAME[slot].replace("Snack or supper", "Snack"), `
      <p><strong>${ui.esc(e.label)}</strong> · <span class="num">${ui.rm(e.rm)}</span></p>
      <div class="sheet-actions"><button type="button" class="btn btn-quiet" id="lg-change">${ui.icon("swap")} Change it</button>
        <button type="button" class="btn btn-quiet" id="lg-remove">${ui.icon("trash")} Remove</button></div>`, root => {
      root.querySelector("#lg-change").addEventListener("click", () => { ui.closeSheet(); openLog(slot); });
      root.querySelector("#lg-remove").addEventListener("click", () => { undoEaten(dayState(), slot); ui.closeSheet(); ui.rerender(); ui.say("Removed"); });
    });
  }
  const sourceA = key => SOURCES[key] ? ` · <a class="src" href="${SOURCES[key].url}" target="_blank" rel="noopener">source</a>` : "";
  function dietLine(p) {
    const bits = [];
    if (p.diet.halal) bits.push("halal");
    if (p.diet.vegetarian) bits.push("vegetarian");
    if (p.diet.noBeef) bits.push("no beef");
    if (p.diet.allergies.length) bits.push("no " + p.diet.allergies.map(allergenName).map(s => s.toLowerCase()).join(", "));
    return bits.length ? bits.join(", ") : "no food rules";
  }

  // Log something that wasn't a pick
  function openLog(slot) {
    const prof = ui.profile();
    const common = MEALS.filter(m => m.slots.includes(slot) && m.id !== "skip" && !m.slots.includes("X") && !m.occasion && ui.fitsAll(m) && (!m.rahmah || prof.rahmah))
      .sort((a, b) => mealStats(a).rm - mealStats(b).rm);
    ui.openSheet(`What did you have for ${MK_SLOT_NAME[slot].toLowerCase()}?`, `
      <label class="field-label" for="log-search">${ui.icon("search")} Find a meal</label>
      <input id="log-search" class="text-input" type="search" placeholder="e.g. nasi lemak" autocomplete="off">
      <ul class="pick-list" id="log-list">${common.map(m => `<li data-name="${ui.esc(m.name.toLowerCase())}"><button type="button" class="btn btn-quiet pick" data-meal="${m.id}"><span class="pick-name">${ui.esc(m.name)}</span><span class="num pick-price">${ui.rm(mealStats(m).rm)}</span></button></li>`).join("")}</ul>
      <form id="log-form" class="other-form" novalidate>
        <h3 class="sheet-sub">Not in the list? Type it</h3>
        <label class="field-label" for="log-name">What was it?</label>
        <input id="log-name" class="text-input" type="text" maxlength="80" placeholder="e.g. Mee rebus">
        <label class="field-label" for="log-rm">How much did it cost?</label>
        <span class="money-input"><span>RM</span><input id="log-rm" type="number" inputmode="decimal" min="0" max="500" step="0.1"></span>
        <div id="log-error" role="alert"></div>
        <div class="sheet-actions"><button class="btn" type="submit">${ui.icon("check")} Save</button></div>
      </form>`, root => {
      const st = dayState();
      root.querySelector("#log-search").addEventListener("input", e => {
        const q = e.target.value.trim().toLowerCase();
        root.querySelectorAll("#log-list li").forEach(li => { li.hidden = q && !li.dataset.name.includes(q); });
      });
      root.querySelectorAll("button.pick").forEach(b => b.addEventListener("click", () => {
        const m = mealById(b.dataset.meal);
        const c = { total: mealStats(m).rm, toBuy: mealStats(m).rm };
        saveEaten(st, slot, m, c);
        ui.closeSheet(); ui.rerender(); ui.say(`Logged ${m.name}`);
      }));
      root.querySelector("#log-form").addEventListener("submit", e => {
        e.preventDefault();
        const name = root.querySelector("#log-name").value.trim();
        const v = Number(root.querySelector("#log-rm").value);
        if (!name || !Number.isFinite(v) || v < 0 || v > 500 || root.querySelector("#log-rm").value === "") {
          ui.showError(root.querySelector("#log-error"), "Type what it was and what it cost (RM 0 to RM 500).", root.querySelector("#log-form"));
          return;
        }
        saveEaten(st, slot, null, Math.round(v * 100) / 100, name.slice(0, 80));
        ui.closeSheet(); ui.rerender(); ui.say(`Logged ${name}`);
      });
    });
  }

  // =============================================================
  // PICK FOR ME
  // =============================================================
  let session = { slot: null, seed: 0, notNow: [], maxRm: undefined, haveOnly: false, logged: null, showNot: false, packed: false, adjustOpen: false, note: "" };
  function contextFor(slot) {
    const prof = ui.profile();
    const st = dayState();
    const prefs = loadPrefs();
    const opts = { ...prefs.opts, maxRm: session.maxRm, haveOnly: session.haveOnly, surprise: session.seed > 0 };
    const weekday = new Date().getDay() >= 1 && new Date().getDay() <= 5;
    // Weekday lunch on campus: you can only cook if you packed it
    if (slot === "L" && weekday && prof.campusLunch && opts.mode === "any" && !session.packed) opts.campus = true;
    return {
      st, prefs,
      ctx: {
        profile: prof, slot, today: st.today, recent: st.recent, weekLeft: st.weekLeft, daysLeft: st.daysLeft, have: prefs.have,
        prefs: { never: prefs.never, notNow: prefs.notNow.concat(session.notNow) },
        opts: opts.campus ? { ...opts, mode: "buy" } : opts,
        seed: `${todayKey()}-${slot}-${session.seed}`,
        mealBudget: mealBudgetFor(prof.budget, slot, prof.breakfast !== false)
      },
      campus: !!opts.campus
    };
  }
  function chip(group, value, label, cur) {
    return `<label class="chip"><input type="radio" name="${group}" value="${value}" ${String(cur) === String(value) ? "checked" : ""}><span>${label}</span></label>`;
  }
  function renderPick() {
    const prof = ui.profile();
    const q = query();
    const slot = ["B", "L", "D", "S"].includes(q.get("slot")) ? q.get("slot") : (session.slot || currentSlot());
    // "Cook something" links here with the mode in the address: remember it, then drop it so Adjust still works
    if (q.get("mode") === "cook") {
      const p = loadPrefs(); p.opts = { time: "any", mode: "cook", mood: "any" }; savePrefs(p);
      try { history.replaceState(null, "", `#pick?slot=${slot}`); } catch (err) { /* file:// */ }
    }
    if (session.slot !== slot) session = { slot, seed: 0, notNow: [], maxRm: undefined, haveOnly: false, logged: null, showNot: false, packed: false, adjustOpen: false, note: "" };
    const { st, prefs, ctx, campus } = contextFor(slot);
    const res = pick(ctx);
    const already = st.entries.find(e => e.slot === slot);
    const haveN = Object.keys(prefs.have).length;
    ui.view.innerHTML = `<div class="page narrow pick-page">
      <div class="pick-intro">${backTo("#day", "My day")}<h1>${MK_SLOT_NAME[slot].replace("Snack or supper", "Snack")} pick</h1><p class="muted small">One good option. All the reasons.</p></div>
      <form class="pick-opts" id="pick-opts" aria-label="What fits right now">
        <fieldset class="chips slot-chips"><legend class="sr-only">Meal</legend>${["B", "L", "D", "S"].map(s => chip("slot", s, MK_SLOT_NAME[s].replace("Snack or supper", "Snack"), slot)).join("")}</fieldset>
      </form>
      ${already && !session.logged ? `<div class="banner">${ui.icon("info")}<p>You logged ${ui.esc(already.label)} for ${MK_SLOT_NAME[slot].toLowerCase()}. Picking again replaces it.</p></div>` : ""}
      ${session.note ? `<div class="banner" id="pick-note" role="status">${ui.icon("info")}<p>${ui.esc(session.note)}</p></div>` : ""}
      <div id="pick-out" aria-live="polite">${session.logged ? loggedHtml(session.logged) : res.pick ? pickHtml(res, ctx) : noneHtml(res, campus)}</div>
    </div>`;
    session.note = "";
    wirePick(slot, res, ctx, st);
  }
  function optSummary(prefs, haveN, campus) {
    const t = prefs.opts.time === "any" ? "any time" : `${prefs.opts.time} min`;
    const m = campus ? "buy (on campus)" : { any: "buy or cook", buy: "buy", cook: "cook" }[prefs.opts.mode];
    const f = { any: "anything", light: "light", filling: "filling" }[prefs.opts.mood];
    return ui.esc(`${t} · ${m} · ${f}${haveN ? ` · ${haveN} at home` : ""}`);
  }
  function costLine(c) {
    const m = c.meal;
    if (m.source === "buy") return `<span class="pc-price num">${ui.rm(c.cost.toBuy)}</span>`;
    return `<span class="pc-price num">${ui.rm(c.cost.toBuy)} <small>${c.cost.haveIds.length ? `to buy (${ui.rm(c.cost.total)} with what you have)` : "of ingredients"}</small></span>`;
  }
  // One line icon per way of eating (no decorative emoji): buy, cook, or kettle/no cooking
  const mealIcon = m => ui.icon(m.source === "buy" ? "store" : m.source === "cook" ? "pot" : "kettle");
  const whereLine = m => m.source === "buy" ? (VENUES[m.venue] || "Buy") : m.source === "cook" ? "Cook" : "Kettle or no cooking";
  function allergyLine(c) {
    const a = c.allergens;
    if (!a.contains.length && !a.may.length) return `<p class="tiny muted allergen-line">Usual recipe: none of the ${ALLERGENS.length} common allergens.</p>`;
    const parts = [];
    if (a.contains.length) parts.push(`contains <strong>${a.contains.map(allergenName).join(", ").toLowerCase()}</strong>`);
    if (a.may.length) parts.push(`often also ${a.may.map(allergenName).join(", ").toLowerCase()}`);
    return `<p class="tiny muted allergen-line">${ui.icon("alert")}<span>Usual recipe ${parts.join("; ")}.${c.meal.source === "buy" ? " Stall food has no label: ask the seller." : ""}</span></p>`;
  }
  function tipHtml(c) {
    const T = tipTexts();
    const id = c.tips.find(t => T[t]);
    if (!id) return "";
    const t = T[id];
    return `<div class="tip">${ui.icon("bolt")}<div><p><strong>${ui.esc(t.title)}</strong> ${ui.esc(t.text)}</p>${evLine(t.evidence)}</div></div>`;
  }
  function pickHtml(res, ctx) {
    const c = res.pick;
    const m = c.meal;
    return `<article class="pick-card" aria-labelledby="pc-name">
        <div class="meal-showcase"><span class="menu-kicker">PICKED FOR YOUR DAY</span>${FoodArt.plate(m)}<span class="illustration-note">Meal illustration</span><span class="showcase-star" aria-hidden="true">✳</span></div>
        <div class="pick-card-content"><div class="pc-top"><span class="pc-emoji" aria-hidden="true">${mealIcon(m)}</span>
          <div class="pc-head"><p class="pc-where">${ui.esc(whereLine(m))} · ${m.min <= 5 ? "about 5 min" : `about ${m.min} min`}</p>
            <h2 id="pc-name">${ui.esc(m.name)}</h2><div class="pc-priceline">${costLine(c)}${m.steps ? `<button type="button" class="btn btn-ghost inline how" id="how-to">${ui.icon("pot")} How to make it</button>` : ""}</div></div></div>
        <ul class="reasons">${c.reasons.slice(0, 3).map(r => `<li class="${r.warn ? "warn" : ""}">${ui.icon(r.warn ? "alert" : "check")}<span>${ui.esc(r.text)}</span></li>`).join("")}</ul>
        ${allergyLine(c)}
        <div class="pc-actions">
          <button type="button" class="btn" id="eat-this">${ui.icon("check")} I'll eat this</button>
          <button type="button" class="btn btn-ghost" id="save-pick" aria-pressed="${savedMeals().includes(m.id)}">${ui.icon("star")} ${savedMeals().includes(m.id) ? "Saved" : "Save meal"}</button>
          <button type="button" class="btn btn-quiet" id="not-this" aria-expanded="${session.showNot}">${ui.icon("x")} Not this</button>
        </div>
        <div class="not-why" id="not-why" ${session.showNot ? "" : "hidden"}>
          <p class="small"><strong>Why not?</strong> The next pick takes it into account.</p>
          <div class="btn-row">
            <button type="button" class="btn btn-quiet" data-not="price">${ui.icon("wallet")} Too pricey</button>
            <button type="button" class="btn btn-quiet" data-not="mood">${ui.icon("refresh")} Not in the mood</button>
            ${m.source !== "buy" ? `<button type="button" class="btn btn-quiet" data-not="have">${ui.icon("fridge")} Don't have the stuff</button>` : ""}
            <button type="button" class="btn btn-quiet" data-not="never">${ui.icon("lock")} Never suggest this</button>
          </div>
        </div>
      </div></article>
      ${res.backups.length ? `<section class="backups" aria-labelledby="bk-h"><h2 id="bk-h" class="section-title small-title">Or</h2>
        <ul class="backup-list">${res.backups.map((b, i) => `<li><button type="button" class="backup" data-backup="${i}">
          <span class="bk-emoji" aria-hidden="true">${mealIcon(b.meal)}</span><span class="bk-main"><span class="bk-name">${ui.esc(b.meal.name)}</span>
          <span class="bk-meta">${ui.esc(b.meal.source === "buy" ? "Buy" : b.meal.source === "cook" ? "Cook" : "No cooking")} · ${b.meal.min} min · <span class="num">${ui.rm(b.cost.toBuy)}</span></span></span></button></li>`).join("")}</ul>
      </section>` : ""}
      ${toolsRow(res.count)}`;
  }
  // Under every pick: change what fits (in a panel, so the page stays one screen) and Surprise me
  function toolsRow(count) {
    const prefs = loadPrefs();
    const { campus } = contextFor(session.slot);
    return `<div class="pick-tools">
        <button type="button" class="btn btn-quiet" id="adjust-btn" aria-haspopup="dialog">${ui.icon("settings")} <span>Adjust<span class="adj-sum">: ${optSummary(prefs, Object.keys(prefs.have).length, campus)}</span></span></button>
        <button type="button" class="btn btn-quiet" id="surprise">${ui.icon("dice")} Surprise me</button>
      </div>
      ${campus ? `<p class="tiny muted campus-note">${ui.icon("school")}<span>Weekday lunch on campus, so these are things to buy. <button type="button" class="btn btn-ghost inline" id="packed">I packed lunch</button></span></p>` : ""}
      ${count !== undefined ? `<p class="tiny muted pick-count">${count} meal${count === 1 ? "" : "s"} fit right now.</p>` : ""}`;
  }
  function openAdjust() {
    const prof = ui.profile();
    const prefs = loadPrefs();
    const haveN = Object.keys(prefs.have).length;
    ui.openSheet("Adjust the pick", `<form id="adjust-form">
      <fieldset class="chips"><legend>Time I have</legend>${chip("time", "5", "5 min", prefs.opts.time)}${chip("time", "15", "15 min", prefs.opts.time)}${chip("time", "30", "30 min", prefs.opts.time)}${chip("time", "any", "Any", prefs.opts.time)}</fieldset>
      <fieldset class="chips"><legend>How</legend>${chip("mode", "any", "Either", prefs.opts.mode)}${chip("mode", "buy", "Buy", prefs.opts.mode)}${chip("mode", "cook", prof.kitchen === "hostel" ? "Make in my room" : "Cook", prefs.opts.mode)}</fieldset>
      <fieldset class="chips"><legend>Feel like</legend>${chip("mood", "any", "Anything", prefs.opts.mood)}${chip("mood", "light", "Something light", prefs.opts.mood)}${chip("mood", "filling", "Something filling", prefs.opts.mood)}</fieldset>
      <button type="button" class="btn btn-quiet athome-btn" id="have-btn">${ui.icon("fridge")} What's at home${haveN ? ` (${haveN} ticked)` : ""}</button>
      <div class="sheet-actions"><button type="submit" class="btn">${ui.icon("check")} Show my pick</button></div>
    </form>`, root => {
      const form = root.querySelector("#adjust-form");
      form.addEventListener("submit", e => {
        e.preventDefault();
        const p = loadPrefs();
        ["time", "mode", "mood"].forEach(k => { const v = form.querySelector(`input[name="${k}"]:checked`); if (v) p.opts[k] = v.value; });
        savePrefs(p);
        session.seed = 0; session.logged = null; session.showNot = false;
        ui.closeSheet(); rerenderKeep("#pick-out"); ui.say("Pick updated");
      });
      root.querySelector("#have-btn").addEventListener("click", () => { ui.closeSheet(); openHave(); });
      setTimeout(() => { const c = form.querySelector('input[name="time"]:checked'); if (c) c.focus(); }, 0);
    });
  }
  function noneHtml(res, campus) {
    return `<div class="banner warn">${ui.icon("alert")}<div><p>${ui.esc(res.why.text)}</p>
      <div class="banner-actions">
        ${res.why.key === "time" ? `<button type="button" class="btn btn-quiet" data-fix="time">Any time</button>` : ""}
        ${res.why.key === "mode" ? (campus ? `<button type="button" class="btn btn-quiet" data-fix="packed">I packed lunch</button>` : `<button type="button" class="btn btn-quiet" data-fix="mode">Buy or cook</button>`) : ""}
        ${res.why.key === "money" ? `<button type="button" class="btn btn-quiet" data-fix="money">Clear the price limit</button>` : ""}
        ${res.why.key === "mine" || res.why.key === "ingredients" ? `<button type="button" class="btn btn-quiet" data-fix="reset">Start this pick over</button>` : ""}
        <button type="button" class="btn btn-quiet" data-log-slot>${ui.icon("plus")} Log what I ate</button>
      </div></div></div>${toolsRow()}`;
  }
  function loggedHtml(l) {
    return `<div class="logged card">
      <p class="logged-title">${ui.icon("check")}<span><strong>Logged: ${ui.esc(l.name)}</strong> · <span class="num">${ui.rm(l.rm)}</span></span></p>
      <p class="small">${l.left !== null ? `${ui.rm(l.left)} left this week. ` : ""}Your next pick knows about it. Selamat makan!</p>
      ${l.tip || ""}
      <div class="btn-row"><a class="btn" href="#day">${ui.icon("today")} See my day</a><button type="button" class="btn btn-quiet" id="undo">${ui.icon("back")} Undo</button></div>
    </div>`;
  }
  function wirePick(slot, res, ctx, st) {
    // Changing the meal keeps focus on the chips (arrow keys move along the group)
    const slotForm = $("#pick-opts");
    if (!slotForm.dataset.wired) slotForm.dataset.wired = "1"; else return wireCard(slot, res, ctx, st);
    slotForm.addEventListener("change", e => {
      const t = e.target;
      if (t.name !== "slot") return;
      try { history.replaceState(null, "", `#pick?slot=${t.value}`); } catch (err) { location.hash = `pick?slot=${t.value}`; return; }
      rerenderKeep(`input[name="slot"][value="${t.value}"]`);
    });
    wireCard(slot, res, ctx, st);
  }
  function wireCard(slot, res, ctx, st) {
    const adjBtn = $("#adjust-btn");
    if (adjBtn) adjBtn.addEventListener("click", openAdjust);
    const packed = $("#packed");
    if (packed) packed.addEventListener("click", () => { session.packed = true; session.seed = 0; rerenderKeep("#pick-out"); ui.say("Including packed lunches you can make"); });
    const save = $("#save-pick");
    if (save) save.addEventListener("click", () => {
      const id = res.pick.meal.id, old = savedMeals(), wasSaved = old.includes(id);
      if (!storeSet(KEYS.saved, wasSaved ? old.filter(x => x !== id) : old.concat(id))) { ui.say("Could not save. Device storage may be full or blocked."); return; }
      save.setAttribute("aria-pressed", String(!wasSaved));
      save.innerHTML = `${ui.icon("star")} ${wasSaved ? "Save meal" : "Saved"}`;
      ui.say(wasSaved ? "Meal removed from saved" : "Meal saved");
    });
    const eat = $("#eat-this");
    if (eat) eat.addEventListener("click", () => logPick(res.pick, slot));
    const how = $("#how-to");
    if (how) how.addEventListener("click", () => ui.openSheet(`How to make ${res.pick.meal.short || res.pick.meal.name}`, `
      <ol class="steps">${res.pick.meal.steps.map(s => `<li>${ui.esc(s)}</li>`).join("")}</ol>
      ${res.pick.cost.needIds.length ? `<p class="small"><strong>To buy:</strong> ${res.pick.cost.needIds.map(ingShort).join(", ")}</p>` : `<p class="small">You have everything for this.</p>`}
      ${cookTipFor(res.pick.meal)}`));
    const not = $("#not-this");
    if (not) not.addEventListener("click", () => {
      session.showNot = !session.showNot;
      $("#not-why").hidden = !session.showNot;
      not.setAttribute("aria-expanded", String(session.showNot));
      if (session.showNot) $("#not-why button").focus();
    });
    $$("[data-not]").forEach(b => b.addEventListener("click", () => {
      const m = res.pick.meal, why = b.dataset.not;
      session.showNot = false;
      if (why === "price") {
        const cheaper = pick({ ...ctx, opts: { ...ctx.opts, maxRm: Math.max(0, res.pick.cost.toBuy - 0.01) } });
        if (!cheaper.pick) { session.note = `That's already the cheapest meal that fits right now (${ui.rm(res.pick.cost.toBuy)}). Tick what's at home under Adjust for cheaper home-made picks.`; rerenderKeep("#pick-note"); ui.say("Already the cheapest"); return; }
        session.maxRm = Math.max(0, res.pick.cost.toBuy - 0.01); session.notNow.push(m.id); ui.say(`Looking for something under ${ui.rm(res.pick.cost.toBuy)}`);
      }
      if (why === "mood") { const p = loadPrefs(); p.notNow = [...new Set(p.notNow.concat(m.id))]; savePrefs(p); ui.say("Not today. Here's another"); }
      if (why === "have") { session.haveOnly = Object.keys(loadPrefs().have).length > 0; session.notNow.push(m.id); ui.say(session.haveOnly ? "Only meals from what you have, or bought" : "Skipped. Tick what's at home for better picks"); if (!session.haveOnly) { rerenderKeep("#pick-out"); openHave(); return; } }
      if (why === "never") { const p = loadPrefs(); p.never = [...new Set(p.never.concat(m.id))]; savePrefs(p); ui.say(`${m.name} won't be suggested again. Undo under Setup`); }
      rerenderKeep("#pick-out");
    }));
    $$("[data-backup]").forEach(b => b.addEventListener("click", () => {
      const chosen = res.backups[Number(b.dataset.backup)];
      // the backup becomes the pick, with its own reasons
      $("#pick-out").innerHTML = pickHtml({ pick: chosen, backups: [res.pick].concat(res.backups.filter(x => x !== chosen)), count: res.count }, ctx);
      wirePick(slot, { ...res, pick: chosen, backups: [res.pick].concat(res.backups.filter(x => x !== chosen)) }, ctx, st);
      const h = $("#pc-name"); if (h) { h.setAttribute("tabindex", "-1"); h.focus(); }
    }));
    const sur = $("#surprise");
    if (sur) sur.addEventListener("click", () => { session.seed++; rerenderKeep("#pick-out"); ui.say("Here's a surprise pick"); });
    $$("[data-fix]").forEach(b => b.addEventListener("click", () => {
      const p = loadPrefs();
      if (b.dataset.fix === "time") p.opts.time = "any";
      if (b.dataset.fix === "mode") p.opts.mode = "any";
      if (b.dataset.fix === "money") session.maxRm = undefined;
      if (b.dataset.fix === "reset") { session.notNow = []; session.haveOnly = false; session.maxRm = undefined; p.notNow = []; }
      if (b.dataset.fix === "packed") session.packed = true;
      savePrefs(p);
      rerenderKeep("#pick-out");
    }));
    const lg = $("[data-log-slot]");
    if (lg) lg.addEventListener("click", () => openLog(slot));
    const undo = $("#undo");
    if (undo) undo.addEventListener("click", () => {
      undoLogged(session.logged, slot);
      session.logged = null; rerenderKeep("#pick-out"); ui.say("Undone");
    });
  }
  function rerenderKeep(sel) {
    renderPick();
    const el = $(sel) || $("#pick-out");
    if (el) { if (!el.matches("input,button,a")) el.setAttribute("tabindex", "-1"); el.focus({ preventScroll: true }); }
  }
  function logPick(c, slot) {
    const st = dayState();
    const prev = loggedBefore(st, slot);
    saveEaten(st, slot, c.meal, c.cost);
    const after = dayState();
    session.logged = { prev, mode: st.mode, name: c.meal.name, rm: st.mode === "plan" ? (st.plan.plan[st.idx][slot] === c.meal.id ? mealStats(c.meal).rm : c.cost.toBuy) : c.cost.total, left: after.weekLeft, tip: tipHtml(c) };
    rerenderKeep("#pick-out");
    ui.say(`Logged ${c.meal.name}`);
  }
  function openHave() {
    const p = loadPrefs();
    ui.openSheet("What's at home?", `
      <p class="small">Tick what you have. Picks use it first, and only count what you'd still need to buy.</p>
      <form id="have-form"><div class="have-grid">${HOME_ITEMS.map(id => `<label class="chip"><input type="checkbox" value="${id}" ${p.have[id] ? "checked" : ""}><span>${ui.esc(ingShort(id))}</span></label>`).join("")}</div>
      <div class="sheet-actions"><button class="btn" type="submit">${ui.icon("check")} Use these</button><button class="btn btn-quiet" type="button" id="have-clear">Clear all</button></div></form>`, root => {
      root.querySelector("#have-form").addEventListener("submit", e => {
        e.preventDefault();
        const q = loadPrefs();
        q.have = {};
        root.querySelectorAll("input:checked").forEach(i => { q.have[i.value] = true; });
        savePrefs(q);
        session.seed = 0;
        ui.closeSheet(); renderPick(); ui.say(`${Object.keys(q.have).length} things at home`);
      });
      root.querySelector("#have-clear").addEventListener("click", () => root.querySelectorAll("input").forEach(i => { i.checked = false; }));
    });
  }

  // Short tip texts drawn from the sourced knowledge (title + one sentence + evidence)
  let tipCache = null;
  function tipTexts() {
    if (tipCache) return tipCache;
    const P = KNOWLEDGE.pairings, C = KNOWLEDGE.cooking;
    const pair = (a, b) => P.find(x => x.a.toLowerCase().includes(a) && x.b.toLowerCase().includes(b));
    const cook = f => C.find(x => x.food.toLowerCase().includes(f));
    const T = {};
    const add = (id, title, item, field) => { if (item) T[id] = { title, text: item[field], evidence: item.evidence }; };
    add("tea-iron", "Teh or kopi? Have it an hour later.", pair("teh", "iron"), "text");
    add("vitc-iron", "Add some vitamin C.", pair("vitamin c", "plant iron"), "text");
    add("rice-cool", "Leftover rice:", cook("rice"), "tip");
    add("greens-steam", "Greens:", cook("leafy greens"), "tip");
    add("fat-carotenoid", "A little oil helps:", pair("oil", "carotenoid"), "text");
    add("bones-calcium", "Eat the bones:", cook("ikan bilis"), "tip");
    tipCache = T;
    return T;
  }
  function cookTipFor(m) {
    const ids = (m.recipe || []).map(p => p.id);
    const C = KNOWLEDGE.cooking;
    const hits = [];
    if (ids.includes("greens") || ids.includes("veg")) hits.push(C.find(x => /leafy greens/i.test(x.food)));
    if (ids.includes("tomato")) hits.push(C.find(x => /tomato/i.test(x.food)));
    if (ids.includes("rootveg")) hits.push(C.find(x => /carrot/i.test(x.food)));
    if (ids.includes("rice")) hits.push(C.find(x => /^rice/i.test(x.food)));
    if (ids.includes("beans")) hits.push(C.find(x => /dhal/i.test(x.food)));
    const list = hits.filter(Boolean).slice(0, 2);
    return list.length ? `<h3 class="sheet-sub">Keep more of the goodness</h3>${list.map(t => `<div class="tip">${ui.icon("leaf")}<div><p><strong>${ui.esc(t.food)}:</strong> ${ui.esc(t.tip)}</p>${evLine(t.evidence)}</div></div>`).join("")}` : "";
  }

  // =============================================================
  // EATING WITH FRIENDS
  // =============================================================
  let friends = null;
  let friendsResult = null; // the group pick, shown on its own screen
  function personLine(f) {
    const bits = [];
    if (f.halal) bits.push("halal");
    if (f.vegetarian) bits.push("vegetarian");
    if (f.noBeef) bits.push("no beef");
    if (f.allergies.length) bits.push("no " + f.allergies.map(allergenName).join(", ").toLowerCase());
    if (f.maxRm) bits.push(`up to ${ui.rm(f.maxRm)}`);
    return bits.join(" · ") || "eats anything";
  }
  function renderFriends() {
    const prof = ui.profile();
    const me = { name: "You", me: true, allergies: prof.diet.allergies.slice(), halal: prof.diet.halal, vegetarian: prof.diet.vegetarian, noBeef: prof.diet.noBeef, maxRm: null };
    if (!friends) friends = [me, { name: "Friend 1", allergies: [], halal: true, vegetarian: false, noBeef: false, maxRm: null }];
    else if (!friends[0].override) friends[0] = { ...me, maxRm: friends[0].maxRm }; // your current setup, unless changed here for this meal
    else friends[0].allergies = [...new Set(friends[0].allergies.concat(me.allergies))]; // never fewer allergies than your setup
    const q = query();
    const slot = ["B", "L", "D", "S"].includes(q.get("slot")) ? q.get("slot") : currentSlot();
    if (q.get("show") === "pick" && friendsResult) { renderFriendsResult(); return; }
    ui.view.innerHTML = `<div class="page narrow friends-page">
      <div class="pick-head">${backTo("#day", "My day")}<h1>Eating with friends</h1></div>
      <p class="small muted pager-lead">Add everyone's food rules and get one place that works for all of you.</p>
      <form id="fr-form" novalidate>
        <fieldset class="chips slot-chips"><legend class="sr-only">Meal</legend>${["B", "L", "D", "S"].map(s => chip("fslot", s, MK_SLOT_NAME[s].replace("Snack or supper", "Supper"), slot)).join("")}</fieldset>
        <ol class="people">${friends.map((f, i) => `<li class="person-row">
          <span class="pr-main"><strong>${ui.esc(f.name)}</strong><small>${ui.esc(personLine(f))}</small></span>
          <button type="button" class="btn btn-ghost" data-edit="${i}">${ui.icon("settings")} Edit<span class="sr-only"> ${ui.esc(f.name)}</span></button>
          ${f.me ? "" : `<button type="button" class="btn btn-ghost" data-remove="${i}">${ui.icon("trash")} Remove<span class="sr-only"> ${ui.esc(f.name)}</span></button>`}
        </li>`).join("")}</ol>
        <div class="btn-row">
          <button type="button" class="btn btn-quiet" id="fr-add" ${friends.length >= 8 ? "disabled" : ""}>${ui.icon("plus")} Add a person</button>
          <button type="submit" class="btn">${ui.icon("users")} Find a meal for all of us</button>
        </div>
      </form>
      <p class="tiny muted">Nothing here is saved or sent anywhere.</p>
    </div>`;
    $("#fr-add").addEventListener("click", () => { friendsResult = null; friends.push({ name: `Friend ${friends.length}`, allergies: [], halal: true, vegetarian: false, noBeef: false, maxRm: null }); openPerson(friends.length - 1); });
    $$("[data-remove]").forEach(b => b.addEventListener("click", () => { friendsResult = null; friends.splice(Number(b.dataset.remove), 1); renderFriends(); $("#fr-add").focus(); }));
    $$("[data-edit]").forEach(b => b.addEventListener("click", () => openPerson(Number(b.dataset.edit))));
    $("#fr-form").addEventListener("change", e => { if (e.target.name === "fslot") { try { history.replaceState(null, "", `#friends?slot=${e.target.value}`); } catch (err) { /* file:// */ } } });
    $("#fr-form").addEventListener("submit", e => {
      e.preventDefault();
      const s = ($("#fr-form").querySelector('input[name="fslot"]:checked') || {}).value || slot;
      friendsResult = { slot: s, res: groupPick(friends, s, { rahmah: prof.rahmah, seed: `${todayKey()}-g-${friends.length}` }), n: friends.length };
      location.hash = `friends?slot=${s}&show=pick`;
    });
  }
  function renderFriendsResult() {
    const { res, n, slot } = friendsResult;
    const rules = [];
    if (res.diet.halal) rules.push("halal");
    if (res.diet.vegetarian) rules.push("vegetarian");
    if (res.diet.noBeef) rules.push("no beef");
    if (res.diet.allergies.length) rules.push("no " + res.diet.allergies.map(allergenName).join(", ").toLowerCase());
    if (res.maxRm) rules.push(`up to ${ui.rm(res.maxRm)} each`);
    ui.view.innerHTML = `<div class="page narrow friends-page">
      <div class="pick-head">${backTo(`#friends?slot=${slot}`, "The group")}<h1>For all ${n} of you</h1></div>
      ${res.pick ? `<article class="pick-card group"><div class="group-food-art">${FoodArt.plate(res.pick.meal)}<span class="illustration-note">Meal illustration</span></div>
          <div class="pc-top"><span class="pc-emoji" aria-hidden="true">${mealIcon(res.pick.meal)}</span><div class="pc-head"><p class="pc-where">${ui.esc(whereLine(res.pick.meal))}</p>
          <h2>${ui.esc(res.pick.meal.name)}</h2><span class="pc-price num">${ui.rm(res.pick.cost.toBuy)} each</span></div></div>
          <p class="small">Works for everyone: ${ui.esc(rules.join(", ") || "no shared rules")}.</p>
          ${allergyLine(res.pick)}
        </article>
        ${res.backups.length ? `<h2 class="section-title small-title">Also works</h2><ul class="backup-list static">${res.backups.map(b => `<li><span class="bk-emoji" aria-hidden="true">${mealIcon(b.meal)}</span><span class="bk-main"><span class="bk-name">${ui.esc(b.meal.name)}</span><span class="bk-meta">${ui.esc(whereLine(b.meal))} · <span class="num">${ui.rm(b.cost.toBuy)}</span></span></span></li>`).join("")}</ul>` : ""}`
        : `<div class="banner warn">${ui.icon("alert")}<p>Nothing in our list works for everyone${res.maxRm ? ` at ${ui.rm(res.maxRm)}` : ""}. Try a higher limit, or a place where each person orders separately (an economy rice stall or a mamak works for most groups).</p></div>`}
    </div>`;
  }
  function openPerson(i) {
    const f = friends[i];
    ui.openSheet(f.me ? "You (from your setup)" : "A person in the group", `<form id="person-form" novalidate>
      ${f.me ? `<p class="small muted">Changes here are for this meal only. Change your own rules under Setup.</p>` : `<label class="field-label" for="pf-name">Name</label><input id="pf-name" class="text-input" type="text" maxlength="30" value="${ui.esc(f.name)}">`}
      <p class="field-sub">Can't eat</p>
      <div class="chips wrap allergy-chips" role="group" aria-label="Can't eat">${ALLERGENS.map(a => `<label class="chip"><input type="checkbox" class="pf-allergy" value="${a.id}" ${f.allergies.includes(a.id) ? "checked" : ""}><span>${ui.esc(a.name)}</span></label>`).join("")}</div>
      <p class="field-sub">Food rules</p>
      <div class="chips wrap" role="group" aria-label="Food rules">
        <label class="chip"><input type="checkbox" id="pf-halal" ${f.halal ? "checked" : ""}><span>Halal</span></label>
        <label class="chip"><input type="checkbox" id="pf-veg" ${f.vegetarian ? "checked" : ""}><span>Vegetarian</span></label>
        <label class="chip"><input type="checkbox" id="pf-nobeef" ${f.noBeef ? "checked" : ""}><span>No beef</span></label>
      </div>
      <label class="field-label" for="pf-max">Most they want to spend <span class="muted">(optional)</span></label>
      <span class="money-input"><span>RM</span><input id="pf-max" type="number" inputmode="decimal" min="1" max="200" step="0.5" value="${f.maxRm || ""}"></span>
      <div class="sheet-actions"><button class="btn" type="submit">${ui.icon("check")} Save</button></div>
    </form>`, root => {
      root.querySelector("#person-form").addEventListener("submit", e => {
        e.preventDefault();
        const v = Number(root.querySelector("#pf-max").value);
        const nameEl = root.querySelector("#pf-name");
        friends[i] = { ...f, name: f.me ? "You" : ((nameEl && nameEl.value.trim().slice(0, 30)) || `Friend ${i}`),
          allergies: [...root.querySelectorAll(".pf-allergy:checked")].map(x => x.value),
          halal: root.querySelector("#pf-halal").checked, vegetarian: root.querySelector("#pf-veg").checked, noBeef: root.querySelector("#pf-nobeef").checked,
          maxRm: root.querySelector("#pf-max").value !== "" && Number.isFinite(v) && v > 0 ? Math.min(200, v) : null };
        if (f.me) friends[i].override = true;
        friendsResult = null; // the old result no longer reflects the group
        ui.closeSheet(); renderFriends();
        const b = $(`[data-edit="${i}"]`); if (b) b.focus();
        ui.say("Saved");
      });
    });
  }

  // Allergens of foods named in the daily fact (so they're skipped for people who avoid them)
  const NAMED_ALLERGENS = { "ikan bilis": ["fish"], tempeh: ["soy"], tauhu: ["soy"], "calcium-set tofu": ["soy"], "egg yolk": ["egg"], eggs: ["egg"], "ikan kembung": ["fish"], salmon: ["fish"], milk: ["milk"] };
  const namedAllergens = name => NAMED_ALLERGENS[String(name).toLowerCase().replace(/\s*\(.*\)$/, "")] || [];

  function savedMeals() { return MealCollection.cleanSaved(storeGet(KEYS.saved, [])); }
  function renderCollection() {
    const q = query();
    ui.view.innerHTML = `<div class="page collection-page">${backTo("#day", "My day")}
      <div class="collection-masthead"><h1>Meal collection</h1></div>
      <p class="lead">Every meal here fits your saved dietary rules and kitchen. Save the ones you'd come back for.</p>
      <form id="collection-form" class="collection-filters" role="search">
        <label>Find a meal<input type="search" id="meal-search" placeholder="Try rice, tofu, noodles…" maxlength="100" autocomplete="off"></label>
        <label>Sort by<select id="meal-sort"><option value="price">Lowest estimated cost</option><option value="time">Quickest first</option><option value="name">Meal name</option></select></label>
        <label>Meal time<select id="meal-slot"><option value="">Any meal time</option><option value="B">Breakfast</option><option value="L">Lunch</option><option value="D">Dinner</option><option value="S">Snack or supper</option></select></label>
        <label>Price per serving<select id="meal-max-cost"><option value="">Any price</option>${[3, 5, 8, 10].map(max => `<option value="${max}" ${q.get("max") === String(max) ? "selected" : ""}>${ui.rm0(max)} or less</option>`).join("")}</select></label>
        <label class="collection-check"><input type="checkbox" id="saved-only" ${q.get("saved") === "1" ? "checked" : ""}> Saved only</label>
        <label class="collection-check"><input type="checkbox" id="quick-only"> 15 minutes or less</label>
      </form><p class="small muted" id="collection-count" role="status"></p><div class="meal-grid" id="meal-results"></div>
      <p class="small muted">Illustrations are decorative, not ingredient or portion guides. Costs are estimates per serving, including ingredients you may already own. Stall recipes vary: confirm ingredients and cross-contact with the seller.</p></div>`;
    $("#collection-form").addEventListener("submit", e => e.preventDefault());
    $("#meal-search").addEventListener("input", updateCollection);
    ["#meal-sort", "#meal-slot", "#meal-max-cost", "#saved-only", "#quick-only"].forEach(sel => $(sel).addEventListener("change", updateCollection));
    updateCollection();
  }
  function updateCollection() {
    const saved = savedMeals();
    const maxCost = $("#meal-max-cost").value;
    const rows = MealCollection.search(ui.profile(), { query: $("#meal-search").value, sort: $("#meal-sort").value,
      slot: $("#meal-slot").value, maxCost: maxCost ? Number(maxCost) : undefined,
      saved, onlySaved: $("#saved-only").checked, quick: $("#quick-only").checked });
    $("#collection-count").textContent = `${rows.length} meal${rows.length === 1 ? "" : "s"} · ${saved.length} saved on this device`;
    $("#meal-results").innerHTML = rows.length ? rows.map(({meal: m, cost}) => `<article class="card meal-tile">
      <div class="meal-tile-art">${FoodArt.plate(m)}<span class="illustration-note">Meal illustration</span><span class="meal-time">${m.min} min</span></div><div class="meal-tile-top"><span class="meal-source">${ui.esc(whereLine(m))}</span><button type="button" class="btn btn-ghost" data-save-meal="${ui.esc(m.id)}" aria-pressed="${saved.includes(m.id)}" aria-label="Save ${ui.esc(m.name)}">${ui.icon("star")} ${saved.includes(m.id) ? "Saved" : "Save"}</button></div>
      <h2>${ui.esc(m.name)}</h2>
      <div class="meal-tile-bottom"><strong class="num">${ui.rm(cost)}<span class="small muted"> / serving</span></strong><button class="btn btn-quiet" type="button" data-meal-details="${ui.esc(m.id)}">Details</button></div></article>`).join("") : `<div class="card collection-empty"><h2>${$("#saved-only").checked ? "Your saved meals will live here" : "No meals match just yet"}</h2><p>Try a different search or clear the filters. Your dietary rules always apply.</p><button class="btn btn-quiet" id="clear-collection" type="button">Clear filters</button></div>`;
    const clear = $("#clear-collection");
    if (clear) clear.addEventListener("click", () => {
      $("#meal-search").value = "";
      $("#meal-slot").value = "";
      $("#meal-max-cost").value = "";
      $("#saved-only").checked = false;
      $("#quick-only").checked = false;
      updateCollection();
      $("#meal-search").focus();
    });
    $$("[data-save-meal]").forEach(b => b.addEventListener("click", () => {
      const id = b.dataset.saveMeal, old = savedMeals();
      if (!storeSet(KEYS.saved, old.includes(id) ? old.filter(x => x !== id) : old.concat(id))) { ui.say("Could not save. Device storage may be full or blocked."); return; }
      updateCollection();
      const next = $$("[data-save-meal]").find(x => x.dataset.saveMeal === id);
      (next || $("#saved-only")).focus(); ui.say(old.includes(id) ? "Meal removed from saved" : "Meal saved");
    }));
    $$("[data-meal-details]").forEach(b => b.addEventListener("click", () => {
      const m = mealById(b.dataset.mealDetails);
      ui.openSheet(m.name, `<p class="eyebrow">${ui.esc(whereLine(m))} · ${m.min} min</p><p class="lead">Estimated ${ui.rm(mealStats(m).rm)} per serving</p>
        ${m.steps ? `<h3>Make it</h3><ol>${m.steps.map(x => `<li>${ui.esc(x)}</li>`).join("")}</ol>` : `<p>Ask the stall about the ingredients and the current price before ordering.</p>`}
        <h3>Usual allergens</h3><p>${(m.contains || []).map(allergenName).map(ui.esc).join(", ") || "None listed in the usual recipe"}.</p><p class="small muted">May contain: ${(m.may || []).map(allergenName).map(ui.esc).join(", ") || "none listed"}. Recipes and cross-contact vary. Always check.</p>`);
    }));
  }

  let lastRendered = null;
  function render(route, u) {
    ui = u;
    // Coming back to Pick from another screen starts a fresh pick (not the last "Logged" card)
    if (route === "pick" && lastRendered !== "pick") session.logged = null;
    lastRendered = route;
    if (route !== "home" || !query().get("b")) dec = dec && !dec.done ? { ...dec, key: dec.key.split("|").slice(0, 2).join("|") + "||", seen: [], duel: false } : null;
    if (route === "home") renderDecide();
    else if (route === "day") renderDay();
    else if (route === "collection") renderCollection();
    else if (route === "pick") renderPick();
    else if (route === "friends") renderFriends();
  }
  return { routes: MA_ROUTES, render };
})();
