// =============================================================
// app.js — the interface: setup, plan, check-in.
// All numbers come from the pure modules (foods, planner, checkin).
// =============================================================
/* global icon, KEYS, storeGet, storeSet, storeRemove, validateProfile, defaultProfile, loadProfile, BUDGET_MIN, BUDGET_MAX,
   TIGHT_WEEK, validateIfThen, KITCHENS, MEALS, PACKS, SOURCES, AISLES, VENUES, mealById, mealStats, fitsDiet, fitsKitchen, round2, ALLERGENS, allergenName, MA_ROUTES, MA_UI, mkSlotForHour,
   FV_TARGET_G, healthyPlate, mealPrice, packPrice, cleanPriceOverrides, setPriceOverrides, PRICE_MIN, PRICE_MAX,
   DAY_NAMES, DAY_SHORT, SLOT_NAMES,
   planWeek, evaluate, swapOptions,
   applySwap, applySwapAll, validatePlan, cookLimit, baselineBuyAll, PLAN_SLOTS, prepSessions, rotatePlan, weekdayIndex, orderForFreshness, tightWeek, startToday,
   validateHistory, HISTORY_MAX, 
   carryOver, cleanHave, usesOf, toKey, fromKey, addDays, planDay, validateLog, record, summary, weekSums, unslotSpends, validateSpendLog, buildIcs, useFirst, referenceDay */
(function () {
  "use strict";
  const view = document.getElementById("view");
  const sheet = document.getElementById("sheet");
  const sheetBody = document.getElementById("sheet-body");
  const sheetTitle = document.getElementById("sheet-title");
  const announcer = document.getElementById("announcer");

  // ---------- formatting ----------
  const rm = n => `RM ${Number(n).toFixed(2)}`;
  const rm0 = n => `RM ${Math.round(Number(n))}`;
  const kg = n => `${Number(n).toFixed(Number(n) < 10 ? 2 : 1)} kg`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sign = n => (n > 0 ? "+" : n < 0 ? "−" : "±");
  const signedRm = n => sign(n) + "RM " + Math.abs(n).toFixed(2);
  const signedKg = n => sign(n) + Math.abs(n).toFixed(2) + " kg";
  const signedG = n => sign(n) + Math.abs(Math.round(n)) + " g";
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const SOURCE_TAG = { buy: "Buy", cook: "Cook", kettle: "Kettle" };
  const GOAL_NAME = { money: "Save money", health: "Eat healthier", planet: "Lower footprint" };
  const SLOT_ALL = { ...SLOT_NAMES, S: "Fruit snack" };
  const say = msg => { announcer.textContent = ""; setTimeout(() => { announcer.textContent = msg; }, 30); };
  const sourceLink = key => key && SOURCES[key] ? ` <a class="src" href="${SOURCES[key].url}" target="_blank" rel="noopener">${esc(SOURCES[key].name)}</a>` : "";
  const srcShort = (key, label) => key && SOURCES[key] ? ` <a class="src" href="${SOURCES[key].url}" target="_blank" rel="noopener" title="${esc(SOURCES[key].name)}">${label}</a>` : "";
  const shortName = m => (m && (m.short || m.name)) || "";

  // ---------- state ----------
  let profile = loadProfile();
  let busy = false;            // guards against double taps between screens

  // The student's own prices, used everywhere
  setPriceOverrides(storeGet(KEYS.prices, null));
  const loadHave = () => cleanHave(storeGet(KEYS.have, null));


  // ---------- focus + sheet ----------
  function focusHeading() {
    const h = view.querySelector("h1");
    if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    view.scrollTo(0, 0);
  }
  let sheetOpener = null, opening = false;
  function openSheet(title, html, onMount) {
    const origin = document.activeElement;
    const originMenu = origin && origin.closest && origin.closest("details.more");
    // Opened from another sheet (the menu): closing goes back to whatever opened the first one
    if (!(sheet.open && sheet.contains(origin))) sheetOpener = originMenu ? originMenu.querySelector("summary") : origin;
    view.querySelectorAll("details.more[open]").forEach(menu => { menu.open = false; });
    sheetTitle.textContent = title;
    sheetBody.innerHTML = html;
    if (!sheet.open) { sheet.showModal(); opening = true; setTimeout(() => { opening = false; }, 350); } // the second half of a double tap doesn't close it
    document.body.classList.add("sheet-open"); // the page behind doesn't scroll
    if (onMount) onMount(sheetBody);
    const first = sheetBody.querySelector("button, input, a, select");
    if (first) first.focus();
  }
  function closeSheet() { if (sheet.open) sheet.close(); }
  sheet.addEventListener("close", () => {
    if (sheet.open) return; // another sheet opened straight after this one closed: keep its content
    document.body.classList.remove("sheet-open");
    sheetBody.innerHTML = "";
    if (sheetOpener && document.contains(sheetOpener)) sheetOpener.focus();
  });
  document.getElementById("sheet-close").addEventListener("click", closeSheet);
  sheet.addEventListener("click", e => { if (e.target === sheet && !opening) closeSheet(); }); // click on the backdrop

  // Briefly ignore input after a screen change, so a double tap can't hit the next screen
  function guard(ms = 350) {
    busy = true;
    setTimeout(() => { busy = false; }, ms);
  }
  // In-page error that clears as soon as the student edits the form
  function showError(box, text, form) {
    box.innerHTML = `<div class="banner bad">${icon("alert")}<p>${text}</p></div>`;
    if (form) form.addEventListener("input", () => { box.innerHTML = ""; }, { once: true });
  }

  // ---------- router ----------
  const ROUTES = ["setup", "plan", "today"].concat(typeof MA_ROUTES !== "undefined" ? MA_ROUTES : [], typeof GIVE_ROUTES !== "undefined" ? GIVE_ROUTES : []);
  function currentRoute() {
    const h = location.hash.replace(/^#/, "").split("?")[0];
    return ROUTES.includes(h) ? h : "start";
  }
  function go(route) {
    if (location.hash === "#" + route) render(); else location.hash = route;
  }
  // Redirects made while a screen renders replace the history entry, so Back never bounces into a loop
  function redirect(route) {
    if (location.hash === "#" + route) render(); else location.replace("#" + route);
  }
  window.addEventListener("hashchange", render);

  // ---------- the same phone, another tab or another day ----------
  // Another tab saved something: start again from what's saved, or this one would put its old copy back.
  // A form being filled in is left alone. It reads what's saved when it's sent.
  const typing = () => /^#(setup|jom\?new|tahan\?(new|food))/.test(location.hash) || sheet.open;
  let stale = false, shownDay = toKey(new Date());
  function catchUp() {
    if (document.visibilityState === "hidden" || typing()) return;
    if (stale) location.reload(); else if (shownDay !== toKey(new Date())) render(); // yesterday's meals aren't today's
  }
  window.addEventListener("storage", e => { if (!e.key || /^(ma|eft2)-/.test(e.key)) { stale = true; catchUp(); } });
  window.addEventListener("pageshow", e => { if (e.persisted) { stale = true; catchUp(); } });
  document.addEventListener("visibilitychange", catchUp);
  setInterval(catchUp, 60000);
  document.addEventListener("store-failed", () => {
    if (document.getElementById("store-note")) return;
    const p = document.createElement("p"); p.id = "store-note"; p.setAttribute("role", "status");
    p.textContent = "This browser won't let me save. Everything here is lost when you close this page, so send or copy what you need first.";
    view.before(p);
  });

  function setTitle(route) {
    // The browser tab names the screen you are on
    const TITLES = { setup: "Set up", box: "Masak Apa", jom: "Jom Habis", dapur: "Dapur", about: "About", campus: "APU cafeteria", tahan: "Tahan", collection: "Meal collection", day: "My day", cook: "Cook", usuals: "My usual places", pick: "Pick with details", friends: "Eating with friends", plan: "Plan", today: "Today" };
    document.title = (TITLES[route] ? TITLES[route] + " · " : "") + "Makan Apa?";
  }

  let lastRoute = null;
  let todayDayOverride = null; // a day dot tapped on the Today screen; cleared on any route change
  function render() {
    const route = currentRoute();
    shownDay = toKey(new Date());
    if (route !== lastRoute) { todayDayOverride = null; lastRoute = route; }
    setTitle(route);
    closeSheet();
    // The first screen and the parts anyone can use without setting anything up
    const open = typeof GIVE_UI !== "undefined" && GIVE_UI.routes.includes(route);
    document.body.classList.toggle("onboarding", (!profile && !open) || route === "setup");
    document.body.dataset.route = route;
    // Every other screen asks once what you can't eat, then carries on to the link that was opened
    if (!profile && !open && route !== "setup") { renderSetup(location.hash.replace(/^#/, "") || "campus"); focusHeading(); guard(); if (typeof MakanTour !== "undefined") MakanTour.onRender(profile); return; }
    if (route === "setup") renderSetup("campus");
    else if (open) GIVE_UI.render(toolsUi(), route);
    else if (route === "plan") renderPlan();
    else if (route === "today") renderToday();
    else if (typeof MA_UI !== "undefined" && MA_UI.routes.includes(route)) MA_UI.render(route, toolsUi());
    focusHeading();
    guard();
    if (typeof MakanTour !== "undefined") MakanTour.onRender(profile);
  }

  // =============================================================
  // SETUP (first run: one screen, "what can't you eat?"; everything else has a default and lives in the settings sheet)
  // =============================================================
  function profileFormHtml(p, idPrefix) {
    const k = id => `${idPrefix}-${id}`;
    const radio = (name, val, cur, title, desc) => `
      <label class="choice"><input type="radio" name="${k(name)}" value="${val}" ${cur === val ? "checked" : ""}>
        <span>${title}<small>${desc}</small></span></label>`;
    return `
      <fieldset class="field" data-part="budget">
        <legend id="${k("budget-label")}">Weekly food budget</legend>
        <span class="hint">Everything you spend on food and drinks in a normal week.</span>
        <div class="range-row">
          <input type="range" id="${k("budget-range")}" min="${BUDGET_MIN}" max="${BUDGET_MAX}" step="5" value="${p.budget}" aria-labelledby="${k("budget-label")}">
          <label class="money-input"><span>RM</span><input type="number" inputmode="numeric" id="${k("budget")}" min="${BUDGET_MIN}" max="${BUDGET_MAX}" step="1" value="${p.budget}" aria-label="Weekly budget in ringgit"></label>
        </div>
        <span class="hint num" id="${k("budget-hint")}"></span>
        <p class="budget-compare small" id="${k("budget-compare")}" aria-live="polite"></p>
        <button type="button" class="btn btn-quiet preset" id="${k("tight")}">${icon("bolt")} Tight week: RM 10 a day</button>
        <label class="switch"><span>Count Menu Rahmah RM 5 meals<small>Set meals at participating stalls and campus cafés</small></span><input type="checkbox" id="${k("rahmah")}" ${p.rahmah ? "checked" : ""}></label>
      </fieldset>
      <fieldset class="field" data-part="kitchen">
        <legend>Where you live</legend>
        <div class="choices">
          ${radio("kitchen", "hostel", p.kitchen, "Hostel room", "Kettle and a small fridge")}
          ${radio("kitchen", "shared", p.kitchen, "Shared kitchen", "Stove you can use")}
          ${radio("kitchen", "home", p.kitchen, "At home", "Family kitchen")}
        </div>
        <div id="${k("cooks-field")}" class="cooks">
          <p class="field-sub" id="${k("cooks-label")}">Meals you could realistically cook a week</p>
          <span class="hint">Lunchboxes count. Be honest: plans you can't keep don't save money.</span>
          <div class="stepper" role="group" aria-labelledby="${k("cooks-label")}">
            <button type="button" data-step="-1" aria-label="One fewer">−</button>
            <output id="${k("cooks")}" aria-live="polite">${p.cooks}</output>
            <button type="button" data-step="1" aria-label="One more">+</button>
          </div>
        </div>
      </fieldset>
      <fieldset class="field" data-part="rules">
        <legend>Food rules</legend>
        <label class="switch"><span>Halal only</span><input type="checkbox" id="${k("halal")}" ${p.diet.halal ? "checked" : ""}></label>
        <label class="switch"><span>Vegetarian<small>Eggs and dairy are fine</small></span><input type="checkbox" id="${k("veg")}" ${p.diet.vegetarian ? "checked" : ""}></label>
        <label class="switch"><span>No beef</span><input type="checkbox" id="${k("nobeef")}" ${p.diet.noBeef ? "checked" : ""}></label>
        <label class="switch"><span>I eat breakfast</span><input type="checkbox" id="${k("breakfast")}" ${p.breakfast ? "checked" : ""}></label>
        <label class="switch"><span>Weekday lunch is on campus<small>Picks for lunch are things to buy, unless you packed one</small></span><input type="checkbox" id="${k("campus")}" ${p.campusLunch ? "checked" : ""}></label>
      </fieldset>
      <fieldset class="field" data-part="allergies">
        <legend id="${k("allergy-label")}">Allergies or foods you must avoid</legend>
        <span class="hint">Meals that contain them, or often do (like sambal belacan or soy sauce), are never suggested. Stall food has no label, so still ask the seller.</span>
        <div class="chips wrap allergy-chips" role="group" aria-labelledby="${k("allergy-label")}">
          ${ALLERGENS.map(a => `<label class="chip"><input type="checkbox" class="allergy" value="${a.id}" ${(p.diet.allergies || []).includes(a.id) ? "checked" : ""}><span>${a.name}${a.hint ? `<small>${a.hint}</small>` : ""}</span></label>`).join("")}
        </div>
      </fieldset>
      <fieldset class="field" data-part="goal">
        <legend>What matters most this week</legend>
        <div class="choices">
          ${radio("goal", "money", p.goal, "Save money", "Cheapest week that still feeds you")}
          ${radio("goal", "health", p.goal, "Eat healthier", "More fruit and veg, less sugar and salt")}
          ${radio("goal", "planet", p.goal, "Lower footprint", "Less CO₂e per plate")}
        </div>
      </fieldset>`;
  }

  function readProfileForm(root, idPrefix) {
    const k = id => `${idPrefix}-${id}`;
    const q = sel => root.querySelector(sel);
    return validateProfile({
      budget: Number(q("#" + k("budget")).value),
      kitchen: (q(`input[name="${k("kitchen")}"]:checked`) || {}).value,
      goal: (q(`input[name="${k("goal")}"]:checked`) || {}).value,
      cooks: Number(q("#" + k("cooks")).textContent),
      diet: { halal: q("#" + k("halal")).checked, vegetarian: q("#" + k("veg")).checked, noBeef: q("#" + k("nobeef")).checked,
        allergies: [...root.querySelectorAll("input.allergy:checked")].map(i => i.value) },
      breakfast: q("#" + k("breakfast")).checked,
      campusLunch: q("#" + k("campus")).checked,
      rahmah: q("#" + k("rahmah")).checked,
      preset: root.dataset.preset === "tight" ? "tight" : "normal"
    });
  }

  function wireProfileForm(root, idPrefix, onChange) {
    const k = id => `${idPrefix}-${id}`;
    const range = root.querySelector("#" + k("budget-range"));
    const num = root.querySelector("#" + k("budget"));
    const out = root.querySelector("#" + k("cooks"));
    const cooksField = root.querySelector("#" + k("cooks-field"));
    const hint = root.querySelector("#" + k("budget-hint"));
    const sync = () => {
      const b = Number(num.value);
      const meals = root.querySelector("#" + k("breakfast")).checked ? 21 : 14;
      hint.textContent = Number.isFinite(b) && b >= BUDGET_MIN && b <= BUDGET_MAX
        ? `About ${rm(b / 7)} a day, ${rm(b / meals)} a meal across ${meals} meals.`
        : `Enter an amount between RM ${BUDGET_MIN} and RM ${BUDGET_MAX}.`;
      const hostel = (root.querySelector(`input[name="${k("kitchen")}"]:checked`) || {}).value === "hostel";
      cooksField.hidden = hostel;
      if (onChange) onChange();
    };
    range.addEventListener("input", () => { num.value = range.value; root.dataset.preset = ""; sync(); });
    num.addEventListener("input", () => { const v = Number(num.value); if (v >= BUDGET_MIN && v <= BUDGET_MAX) range.value = v; root.dataset.preset = ""; sync(); });
    root.querySelector("#" + k("tight")).addEventListener("click", () => {
      num.value = range.value = TIGHT_WEEK.budget;
      root.querySelector("#" + k("rahmah")).checked = true;
      const money = root.querySelector(`input[name="${k("goal")}"][value="money"]`);
      if (money) money.checked = true;
      root.dataset.preset = "tight";
      // RM 70 isn't possible for every kitchen and diet: use the cheapest week that is
      const cur = readProfileForm(root, idPrefix);
      const tw = cur ? tightWeek(cur, TIGHT_WEEK) : null;
      if (tw && tw.raised) num.value = range.value = tw.profile.budget;
      sync();
      say(tw && tw.raised
        ? `RM ${TIGHT_WEEK.budget} isn't possible with this kitchen and food rules. Budget set to the cheapest week, RM ${tw.profile.budget}. Menu Rahmah on, goal: save money`
        : `Budget set to RM ${TIGHT_WEEK.budget}, Menu Rahmah on, goal: save money`);
    });
    root.querySelectorAll("[data-step]").forEach(b => b.addEventListener("click", () => {
      const v = Math.max(0, Math.min(14, Number(out.textContent) + Number(b.dataset.step)));
      out.textContent = String(v);
      sync();
    }));
    root.querySelectorAll("input[type=radio], input[type=checkbox]").forEach(i => i.addEventListener("change", sync));
    if ((profile || {}).preset === "tight") root.dataset.preset = "tight";
    sync();
  }

  function setupSummary(pr) {
    if (!pr) return "Budget not set yet";
    return [rm0(pr.budget) + " a week", KITCHENS[pr.kitchen].name.split(",")[0], (pr.diet.vegetarian ? "Vegetarian" : "Meat and fish") + (pr.diet.halal ? ", halal" : "") + (pr.diet.noBeef ? ", no beef" : "")]
      .concat(pr.diet.allergies && pr.diet.allergies.length ? ["No " + pr.diet.allergies.map(allergenName).join(", ").toLowerCase()] : [], pr.rahmah ? ["Menu Rahmah"] : []).join(" · ");
  }

  // One question before the first meal. Food rules sit with the allergies because the question is the same.
  const CANT_EAT = [["halal", "Non-halal food"], ["noBeef", "Beef"], ["vegetarian", "Meat and fish"]];
  const SLOT_WORD = { B: "breakfast", L: "lunch", D: "dinner", S: "supper" };
  function renderSetup(next) {
    const p = profile || defaultProfile();
    const slot = SLOT_WORD[mkSlotForHour(new Date().getHours())];
    const toHome = String(next || "campus").split("?")[0] === "home";
    view.innerHTML = `
      <div class="page decide decide-rules">
        <div class="th-hero"><h1>${toHome ? `I'll decide<br>your ${slot}.` : "What can't<br>you eat?"}</h1>${FoodArt.kind("noodle")}</div>
        <p class="lead" id="cant-lead">${toHome ? "First, tap what you can't eat." : "Tap everything that applies, or nothing."} I only ask once.</p>
        <form id="setup-form" novalidate>
          <div class="cant-eat" role="group" aria-labelledby="cant-lead">
            ${CANT_EAT.map(([id, name]) => `<label class="chip"><input type="checkbox" data-rule="${id}" ${p.diet[id] ? "checked" : ""}><span>${name}</span></label>`).join("")}
            ${ALLERGENS.map(a => `<label class="chip"><input type="checkbox" class="allergy" value="${a.id}" ${p.diet.allergies.includes(a.id) ? "checked" : ""}><span>${esc(a.name)}</span></label>`).join("")}
          </div>
          <p class="small muted">I leave out meals that often contain it too, like belacan in sambal. Saved on this device only.</p>
          <button class="btn decide-go" type="submit">${toHome ? `Done. Decide my ${slot}` : "Done"}</button>
        </form>
      </div>`;
    const form = document.getElementById("setup-form");
    form.addEventListener("submit", e => {
      e.preventDefault();
      if (busy) return;
      const diet = { allergies: [...form.querySelectorAll("input.allergy:checked")].map(i => i.value) };
      form.querySelectorAll("[data-rule]").forEach(i => { diet[i.dataset.rule] = i.checked; });
      const pr = validateProfile({ ...p, diet });
      const first = !profile;
      const changed = first || JSON.stringify(profile) !== JSON.stringify(pr);
      profile = pr;
      storeSet(KEYS.profile, profile);
      // The budget is still our guess, so it doesn't limit the first screen's answers until it's set
      if (first) markBudget(false);
      if (changed && !first) dropPlan("setup changed");
      go(next || "campus");
    });
  }
  // Whether the weekly budget is the student's own number (profiles from before this flag had to set one)
  function markBudget(set) {
    const raw = storeGet(KEYS.picks, null);
    storeSet(KEYS.picks, { ...(raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}), budgetSet: set });
  }
  const budgetIsSet = () => (storeGet(KEYS.picks, null) || {}).budgetSet !== false;

  // The one way into everything else
  function openMenu() {
    const item = (href, ic, name, desc) => `<li><a class="menu-item" href="${href}">${icon(ic)}<span><strong>${name}</strong><small>${desc}</small></span></a></li>`;
    openSheet("Menu", `<ul class="menu-list">
        ${item("#box", "pot", "Masak Apa", "What to cook from a donated box")}
        ${item("#jom", "clock", "Jom Habis", "Share food left over, or go and get some")}
        ${item("#dapur", "home", "Dapur", "Free food cupboards, and how to run one")}
        ${item("#campus", "store", "APU cafeteria", "What's there now, for the money you have")}
        ${item("#tahan", "wallet", "Tahan", "Make your money last until more comes in")}
        ${item("#home", "plate", "Decide for me", "One meal from a craving, anywhere")}
        ${item("#day", "today", "My day", "What you've eaten and spent")}
        ${item("#cook", "pot", "Cook what I have", "Tick your ingredients, get one dish and its steps")}
        ${item("#usuals", "pin", "My usual places", "Meals you really buy, so I pick those")}
        ${item("#friends", "users", "Eating with friends", "One place that works for everyone")}
        ${item("#plan", "calendar", "Plan my week", "Seven days, with a shopping list")}
        ${item("#collection", "search", "Browse meals", "About 60 meals and your saved ones")}
        <li><button type="button" class="menu-item" data-open-settings>${icon("settings")}<span><strong>Setup</strong><small>What you can't eat, budget, kitchen</small></span></button></li>
        <li><button type="button" class="menu-item" data-replay-tour>${icon("info")}<span><strong>Show me around</strong><small>Five quick stops</small></span></button></li>
      </ul>`, root => {
      // A link to the screen you're already on changes nothing in the address, so close the menu by hand
      root.querySelectorAll("a").forEach(a => a.addEventListener("click", () => { if (a.getAttribute("href") === location.hash) closeSheet(); }));
    });
  }
  document.getElementById("open-menu").addEventListener("click", openMenu);

  function openSettings() {
    const p = profile || defaultProfile();
    openSheet("My setup", `
      <p class="settings-tour-link"><button type="button" class="btn btn-quiet" data-replay-tour>Show me around ${icon("arrow")}</button></p><form id="settings-form" novalidate>
        ${profileFormHtml(p, "st")}
        <div id="settings-error" role="alert"></div>
        <div class="banner" id="settings-note">${icon("info")}<p>Saving a change restarts the week simulation and remakes your plan, so both fit your new setup.${logHasEntries(validateLog(storeGet(KEYS.checkin, null))) ? " This week's check-in ticks move to Past weeks on the Today tab." : ""}</p></div>
        <div class="sheet-actions"><button class="btn" type="submit">${icon("check")} Save setup</button>
          <button class="btn btn-quiet" type="button" id="st-prices">${icon("tag")} My prices</button></div>
      </form>`, root => {
      const form = root.querySelector("#settings-form");
      // What this budget can buy, worked out shortly after the last change
      let t = null;
      wireProfileForm(form, "st", () => {
        clearTimeout(t);
        t = setTimeout(() => {
          const pr = form.isConnected && readProfileForm(form, "st"), cmp = form.querySelector("#st-budget-compare");
          if (!pr || !cmp) return;
          const r = planFor(pr);
          cmp.textContent = r.feasible ? `Buying every meal: ${rm(r.baseline.outlay)} a week. Cheapest realistic week for you: ${rm(r.minOutlay)}.` : `Even the cheapest week with this setup costs ${rm(r.minOutlay)}.`;
        }, 350);
      });
      root.querySelector("#st-prices").addEventListener("click", openPrices);
      form.addEventListener("submit", e => {
        e.preventDefault();
        const pr = readProfileForm(form, "st");
        if (!pr) { showError(root.querySelector("#settings-error"), `Enter a weekly budget between RM ${BUDGET_MIN} and RM ${BUDGET_MAX}.`, form); return; }
        const changed = JSON.stringify(profile) !== JSON.stringify(pr);
        profile = pr;
        storeSet(KEYS.profile, profile);
        markBudget(true);
        if (changed) dropPlan("setup changed");
        closeSheet();
        render();
        say(changed ? "Setup saved" : "Nothing changed");
      });
    });
  }
  document.addEventListener("click", e => {
    if (!e.target.closest || !e.target.closest("[data-open-settings]")) return;
    if (!profile) { go("setup"); return; }
    openSettings();
  });

  // ---------- My prices ----------
  function openPrices() {
    const saved = cleanPriceOverrides(storeGet(KEYS.prices, null));
    const diet = profile ? profile.diet : { halal: true, vegetarian: false };
    const meals = MEALS.filter(m => m.source === "buy" && m.id !== "skip" && m.id !== "water" && fitsDiet(m, diet))
      .sort((a, b) => a.price - b.price);
    const row = (kind, id, name, base) => `<li class="price-row"><label for="pr-${kind}-${id}">${esc(name)}</label>
      <span class="money-input"><span>RM</span><input id="pr-${kind}-${id}" data-kind="${kind}" data-id="${id}" type="number" inputmode="decimal" min="${PRICE_MIN}" max="${PRICE_MAX}" step="0.1"
        placeholder="${base.toFixed(2)}" value="${saved[kind][id] !== undefined ? saved[kind][id] : ""}"></span></li>`;
    openSheet("My prices", `
      <p class="small">Type what things cost where you shop. Leave a box empty to use our estimate (shown greyed out). Your prices stay on this device and are used in the week, your plan and the check-in.</p>
      <form id="prices-form" novalidate>
        <h3 class="sheet-sub">Groceries</h3>
        <ul class="price-list">${Object.keys(PACKS).filter(id => !["oil", "sugar"].includes(id)).map(id => row("packs", id, PACKS[id].name, PACKS[id].rm)).join("")}</ul>
        <h3 class="sheet-sub">Bought meals</h3>
        <ul class="price-list">${meals.map(m => row("meals", m.id, m.name, m.price)).join("")}</ul>
        <div id="prices-error" role="alert"></div>
        <div class="sheet-actions"><button class="btn" type="submit">${icon("check")} Save my prices</button>
          <button class="btn btn-quiet" type="button" id="prices-reset">${icon("refresh")} Use estimates</button></div>
      </form>`, root => {
      const form = root.querySelector("#prices-form");
      form.addEventListener("submit", e => {
        e.preventDefault();
        const raw = { meals: {}, packs: {} };
        let bad = null;
        form.querySelectorAll("input[data-id]").forEach(inp => {
          if (inp.value.trim() === "") return;
          const v = Number(inp.value);
          if (!Number.isFinite(v) || v < PRICE_MIN || v > PRICE_MAX) { bad = bad || inp; return; }
          raw[inp.dataset.kind][inp.dataset.id] = v;
        });
        if (bad) {
          showError(root.querySelector("#prices-error"), `Prices need to be between RM ${PRICE_MIN.toFixed(2)} and RM ${PRICE_MAX}. Check “${esc(bad.closest("li").querySelector("label").textContent)}”.`, form);
          bad.focus();
          return;
        }
        const clean = setPriceOverrides(raw);
        storeSet(KEYS.prices, clean);
        closeSheet(); render();
        say(`Saved ${Object.keys(clean.meals).length + Object.keys(clean.packs).length} prices`);
      });
      root.querySelector("#prices-reset").addEventListener("click", () => {
        setPriceOverrides({}); storeRemove(KEYS.prices); closeSheet(); render(); say("Back to estimated prices");
      });
    });
  }

  // =============================================================
  // PLAN MY REAL WEEK
  // =============================================================
  function nextMonday() {
    const d = new Date();
    const add = (8 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + add);
    return toKey(d);
  }
  function loadPlan() {
    const saved = storeGet(KEYS.plan, null);
    // Compare the saved profile in today's shape, so a plan saved by an older version (no allergies field) survives an update
    if (!saved || saved.budget !== profile.budget || JSON.stringify(validateProfile(saved.profile)) !== JSON.stringify(profile)) return null;
    const v = validatePlan(saved, profile);
    if (!v) return null;
    const num = n => typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 10000;
    return { ...v, started: saved.started === true, ticks: Array.isArray(saved.ticks) ? saved.ticks.filter(x => typeof x === "string") : [],
      feasible: saved.feasible === false ? false : true, minOutlay: num(saved.minOutlay) ? saved.minOutlay : null,
      startMode: saved.startMode === "today" ? "today" : "monday", swaps: Number.isInteger(saved.swaps) && saved.swaps >= 0 && saved.swaps < 1000 ? saved.swaps : 0,
      cause: saved.cause === "start-today" ? "start-today" : null, startExtra: saved.cause === "start-today" && num(saved.startExtra) ? saved.startExtra : null };
  }
  function savePlan(p) {
    storeSet(KEYS.plan, { plan: p.plan, start: p.start, started: !!p.started, ticks: p.ticks || [], budget: profile.budget, profile,
      feasible: p.feasible !== false, minOutlay: p.minOutlay === undefined ? null : p.minOutlay, startMode: p.startMode || "monday", swaps: p.swaps || 0,
      cause: p.cause === "start-today" ? "start-today" : null, startExtra: p.cause === "start-today" ? p.startExtra : null });
  }
  // The planner takes a few hundred ms on a slow phone: remember results for the same setup
  const planCache = new Map();
  function planFor(pr, have = {}) {
    const key = JSON.stringify([pr, have, storeGet(KEYS.prices, null)]);
    if (!planCache.has(key)) {
      if (planCache.size > 24) planCache.delete(planCache.keys().next().value);
      planCache.set(key, planWeek(pr, have));
    }
    return planCache.get(key);
  }

  // ---------- keeping the check-in history safe ----------
  // Anything that throws away a plan first files its check-in ticks under "Past weeks".
  function logHasEntries(log) {
    return !!log && Object.keys(log.days || {}).some(d => Object.keys(log.days[d]).length > 0);
  }
  function archiveWeek(reason) {
    const saved = storeGet(KEYS.plan, null);
    const log = validateLog(storeGet(KEYS.checkin, null));
    if (!saved || !saved.started || !logHasEntries(log) || !Array.isArray(saved.plan)) return false;
    const hist = validateHistory(storeGet(KEYS.history, null));
    const plan = saved.plan.map(d => ({ B: d && d.B || null, L: d && d.L || null, D: d && d.D || null, S: d && d.S || null }));
    let sums = null;
    try { if (!plan.some(d => Object.values(d).some(id => id && !mealById(id)))) sums = weekSums(plan, log, loadHave()); } catch (e) { sums = null; }
    hist.unshift({ start: saved.start, plan: saved.plan, log, budget: saved.budget, reason, at: Date.now(), ...(sums ? { sums } : {}) });
    storeSet(KEYS.history, hist.slice(0, HISTORY_MAX));
    return true;
  }
  function dropPlan(reason) {
    archiveWeek(reason);
    storeRemove(KEYS.plan);
    storeRemove(KEYS.checkin);
  }
  // Ask in the page before an action that would remove logged ticks; runs `yes` straight away when there are none.
  function confirmDrop(actionLabel, yes) {
    const log = validateLog(storeGet(KEYS.checkin, null));
    if (!logHasEntries(log)) { yes(); return; }
    const n = Object.keys(log.days).reduce((a, d) => a + Object.keys(log.days[d]).length, 0);
    const old = document.getElementById("confirm-drop");
    if (old) old.remove();
    const box = document.createElement("div");
    box.id = "confirm-drop";
    box.className = "banner warn confirm";
    box.setAttribute("role", "alert");
    box.innerHTML = `${icon("alert")}<div><p><strong>This starts a new plan.</strong> Your ${n} check-in tick${n > 1 ? "s" : ""} for this week move to Past weeks on the Today tab, so nothing is lost, but the new plan starts with an empty check-in.</p>
      <div class="banner-actions"><button type="button" class="btn" id="confirm-yes">${esc(actionLabel)}</button><button type="button" class="btn btn-quiet" id="confirm-no">Keep my plan</button></div></div>`;
    const page = view.querySelector(".page") || view;
    page.insertBefore(box, page.firstChild);
    box.scrollIntoView({ block: "nearest" });
    box.querySelector("#confirm-yes").addEventListener("click", yes);
    box.querySelector("#confirm-no").addEventListener("click", () => { box.remove(); say("Kept your plan"); focusHeading(); });
    box.querySelector("#confirm-yes").focus();
  }

  // Why a plan made within budget is now over it: say the real cause, not always "your swaps"
  function overCause(p) {
    const pr = cleanPriceOverrides(storeGet(KEYS.prices, null));
    const prices = Object.keys(pr.meals).length + Object.keys(pr.packs).length > 0;
    const swaps = p.swaps || 0;
    if (p.cause === "start-today") {
      const extra = p.startExtra ? `${rm(p.startExtra)} over` : "over budget";
      return `Starting today put the plan ${extra}: day-1 breakfast and lunch come before today's shop, so they are bought, and no week started today fits the budget.${swaps ? ` Your swap${swaps > 1 ? "s" : ""} changed it after that.` : ""}${prices ? " Your own prices (My prices) may add to it." : ""}`;
    }
    if (swaps && prices) return "Your swaps or your own prices (My prices) took the plan over.";
    if (swaps) return `Your swap${swaps > 1 ? "s" : ""} took the plan over.`;
    if (prices) return "Prices changed after this plan was made (My prices or stall prices), and that took it over.";
    return "The plan costs more now than when it was made.";
  }
  function renderPlan() {
    let p = loadPlan();
    let result = null;
    const have = loadHave();
    if (!p) {
      result = planFor(profile, have);
      p = { plan: result.plan, start: nextMonday(), started: false, ticks: [], feasible: result.feasible, minOutlay: result.minOutlay, startMode: "monday", swaps: 0 };
      savePlan(p);
    }
    const ev = evaluate(p.plan, have);
    // Whether a plan within budget exists is saved with the plan, so a swap or a reload never loses the fix
    if (!result) result = { feasible: p.feasible, minOutlay: p.minOutlay, baseline: baselineBuyAll(profile) };
    const baseline = result.baseline;
    const saving = round2(baseline.outlay - ev.outlay);
    const over = ev.outlay > profile.budget;
    const slots = ["B", "L", "D"].filter(s => s !== "B" || profile.breakfast).concat(p.plan.some(d => d.S) ? ["S"] : []);
    const sessions = prepSessions(p.plan, p.startMode === "today" ? 0 : -1);
    const ifThen = validateIfThen(storeGet(KEYS.ifthen, null));
    const carried = Object.keys(have);
    // One part of the plan per screen: the week, cooking ahead, the shopping list, a plan for a weak moment
    const pv = ["week", "cook", "shop", "weak"].includes(new URLSearchParams(location.hash.split("?")[1] || "").get("view")) ? new URLSearchParams(location.hash.split("?")[1]).get("view") : "week";
    const pvClass = v => `pv${v === pv ? "" : " pv-off"}`;
    const todayIdx = p.started ? Math.max(0, Math.min(6, planDay(p.start, new Date()))) : 0;
    view.innerHTML = `
      <div class="page plan" data-view="${pv}">
        <nav class="tabs-inline plan-views" aria-label="Parts of the plan">
          <a href="#plan" ${pv === "week" ? 'aria-current="page"' : ""}>${icon("calendar")} Week</a>
          ${sessions.length ? `<a href="#plan?view=cook" ${pv === "cook" ? 'aria-current="page"' : ""}>${icon("pot")} Cook ahead</a>` : ""}
          <a href="#plan?view=shop" ${pv === "shop" ? 'aria-current="page"' : ""}>${icon("cart")} Shopping list</a>
          <a href="#plan?view=weak" ${pv === "weak" ? 'aria-current="page"' : ""}>${icon("bolt")} Weak moment</a>
        </nav>

        <header class="plan-head">
          <div class="plan-title">
            <h1>Your plan for the week</h1>
            <p class="setup-line small"><span>${esc(setupSummary(profile))}</span> <button type="button" class="btn btn-ghost" id="plan-setup">Change</button></p>
            ${budgetIsSet() ? "" : `<p class="small budget-guess">${icon("info")}<span>${rm0(profile.budget)} is my guess. <button type="button" class="btn btn-ghost inline" data-open-settings>Set your budget</button></span></p>`}
            <p class="lead">${planLead(ev, saving, over)}</p>
          </div>
          <div class="plan-actions">
            <button class="btn" type="button" id="plan-start">${icon(p.started ? "today" : "check")} ${p.started ? "Go to today's check-in" : "Start this plan"}</button>
            <details class="more">
              <summary class="btn btn-quiet">${icon("more")} More</summary>
              <div class="more-menu">
                <button class="btn btn-quiet" type="button" id="plan-ics">${icon("calendar")} Add reminders to calendar</button>
                <button class="btn btn-quiet" type="button" id="plan-print">${icon("print")} Print plan and list</button>
                <button class="btn btn-quiet" type="button" id="plan-prices">${icon("tag")} My prices</button>
                <button class="btn btn-quiet" type="button" id="plan-redo">${icon("refresh")} Remake plan</button>
              </div>
            </details>
          </div>
        </header>
        ${over || result.feasible === false ? `<div class="banner bad fix" id="over-banner" role="alert">${icon("alert")}<div><p><strong>${rm(ev.outlay - profile.budget)} over your ${rm0(profile.budget)} budget.</strong> ${result.feasible === false ? `${result.minOutlay ? `The cheapest plan for ${slots.filter(s => s !== "S").length * 7} meals with this setup costs ${rm(result.minOutlay)}.` : "No plan with this setup fits the budget."}` : `${overCause(p)} A plan within budget is possible.`} Fix it:</p>
          <div class="banner-actions">
            ${result.feasible !== false ? `<button class="btn btn-quiet" type="button" id="fix-remake">${icon("refresh")} Remake within budget</button>` : ""}
            ${!profile.rahmah ? `<button class="btn btn-quiet" type="button" id="fix-rahmah">${icon("store")} Use Menu Rahmah meals</button>` : ""}
            <button class="btn btn-quiet" type="button" id="fix-setup">${icon("settings")} Cook more or change budget</button>
          </div></div></div>` : ""}
        <div class="${pvClass("week")}">
        <section class="totals" aria-label="Week totals">
          <div class="total ${over ? "bad" : ""}"><span class="t-label">${icon("wallet")} Week cost</span><span class="t-value num">${rm(ev.outlay)}</span><span class="t-sub">${over ? `${rm(ev.outlay - profile.budget)} over budget` : `${rm(profile.budget - ev.outlay)} under budget`}</span></div>
          <div class="total"><span class="t-label">${icon("store")} ${saving >= 0 ? "Saved" : "Extra"} vs buying</span><span class="t-value num">${rm(Math.abs(saving))}</span><span class="t-sub">buying every meal: ${rm(baseline.outlay)}</span></div>
          <div class="total"><span class="t-label">${icon("leaf")} Fruit &amp; veg</span><span class="t-value num">${ev.fvDaysMet} of 7 days</span><span class="t-sub">at WHO's 400 g · ${ev.fvPerDay} g a day</span></div>
          <div class="total"><span class="t-label">${icon("plate")} Healthy Plate</span><span class="t-value num">${ev.plateMeals} of ${ev.mainMeals}</span><span class="t-sub">meals, suku-suku separuh${srcShort("PLATE", "· source")}</span></div>
          <div class="total"><span class="t-label">${icon("cloud")} Footprint</span><span class="t-value num">${kg(ev.co2)}</span><span class="t-sub">CO₂e, vs ${kg(baseline.co2)} buying</span></div>
        </section>
        <section class="plan-grid-wrap" aria-labelledby="grid-title">
          <h2 id="grid-title" class="section-title">Meals</h2>
          <p class="small muted">Select a meal to swap it. Swaps show exactly what changes for the week.</p>
          <div class="plan-grid" style="--rows:${slots.length}">
            <div class="pg-corner" aria-hidden="true"></div>
            ${DAY_SHORT.map((d, i) => `<div class="pg-day" role="heading" aria-level="3"><span class="pg-day-name">${planDayName(p.start, i)}</span><span class="pg-date tiny muted">${dateLabel(addDays(p.start, i))}</span></div>`).join("")}
            ${slots.map(s => `<div class="pg-slot">${SLOT_ALL[s]}</div>${DAY_SHORT.map((_, d) => mealCellHtml(p, d, s)).join("")}`).join("")}
          </div>
          <div class="day-chips screen-only" role="group" aria-label="Day">${DAY_SHORT.map((_, d) => `<button type="button" class="day-chip" data-daychip="${d}" aria-pressed="${d === todayIdx}">${planDayName(p.start, d, true)}</button>`).join("")}</div>
          <div class="plan-days">
            ${DAY_SHORT.map((_, d) => `<section class="pd-day ${d === todayIdx ? "on" : ""}" data-pd="${d}" aria-labelledby="pd-${d}"><h3 id="pd-${d}">${planDayName(p.start, d)} <span class="tiny muted">${dateLabel(addDays(p.start, d))}</span></h3>
              ${slots.map(s => `<div class="pd-row"><span class="pd-slot">${SLOT_ALL[s]}</span>${mealCellHtml(p, d, s)}</div>`).join("")}</section>`).join("")}
          </div>
        </section>
        </div>
        <div class="${pvClass("cook")}">${sessions.length ? prepHtml(p, sessions) : `<p class="muted">Nothing to cook ahead in this plan.</p>`}</div>
        <div class="${pvClass("weak")}">${ifThenHtml(ifThen)}</div>
        <div class="${pvClass("shop")}">
        <section class="shopping" aria-labelledby="shop-title">
          <h2 id="shop-title" class="section-title">${icon("cart")} Shopping list <span class="muted num">${rm(ev.grocery)}</span></h2>
          ${carried.length ? `<p class="small">${icon("check")} Using what you already have: ${carried.map(id => `${have[id]} g ${esc(PACKS[id].name.split(",")[0].toLowerCase())}`).join(", ")}.</p>` : ""}
          ${ev.shopping.length ? shoppingHtml(ev, p, have) : `<p class="muted">Nothing to buy: every meal in this plan is bought ready to eat.</p>`}
          <p class="tiny muted screen-only">Assumes you have cooking oil and sugar. Tap “I have it” for anything already in your kitchen and the list and costs update. Long-keeping leftovers (rice, oats, dhal) carry into next week's plan.</p>
        </section>
        </div>
        <section class="print-only print-sources"><p>Prices: Klang Valley estimates 2026${Object.keys(cleanPriceOverrides(storeGet(KEYS.prices, null)).packs).length ? " and your own prices" : ""}; local white rice RM 2.60/kg (controlled price); nasi lemak, satay and beef: DOSM 2024 averages. Footprints: Poore &amp; Nemecek 2018 global averages.</p></section>
      </div>`;
    wirePlan(p, have);
    // Phones and tablets: one day of the plan at a time
    // …and one aisle / one cooking session at a time
    view.querySelectorAll("[data-partchip]").forEach(b => b.addEventListener("click", () => {
      const group = b.closest(".part-chips");
      group.querySelectorAll("[data-partchip]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      const prefix = b.dataset.partchip.split("-")[0];
      view.querySelectorAll(`[data-part^="${prefix}-"]`).forEach(x => x.classList.toggle("on", x.dataset.part === b.dataset.partchip));
    }));
    view.querySelectorAll("[data-daychip]").forEach(b => b.addEventListener("click", () => {
      view.querySelectorAll("[data-daychip]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      view.querySelectorAll("[data-pd]").forEach(x => x.classList.toggle("on", x.dataset.pd === b.dataset.daychip));
    }));
  }

  function planLead(ev, saving, over) {
    return over
      ? `This plan costs ${rm(ev.outlay)}, more than your budget. Use one of the fixes below.`
      : `${rm(ev.outlay)} for the whole week, groceries included${saving > 0 ? `: ${rm(saving)} less than buying every meal` : ""}. No meal more than three times; every one fits your kitchen and food rules.`;
  }
  // Weekday names follow the plan's real start date (a plan can start on any day)
  function planDayName(start, i, short) {
    return fromKey(addDays(start, i)).toLocaleDateString("en-MY", { weekday: short ? "short" : "long" });
  }
  function dateLabel(key) {
    return fromKey(key).toLocaleDateString("en-MY", { day: "numeric", month: "short" });
  }
  function mealCellHtml(p, d, s) {
    const id = p.plan[d][s];
    if (!id) return `<div class="pg-cell empty">${s === "S" ? "No snack" : "–"}</div>`;
    const m = mealById(id);
    const st = mealStats(m);
    const plate = !m.snack && healthyPlate(m);
    return `<button type="button" class="pg-cell" data-day="${d}" data-slot="${s}" aria-label="${planDayName(p.start, d)} ${SLOT_ALL[s]}: ${esc(m.name)}, ${m.source === "buy" ? rm(st.rm) : "about " + rm(st.rm) + " in groceries"}${plate ? ", Healthy Plate" : ""}. Swap">
        <span class="pg-name">${esc(m.name)}</span>
        <span class="pg-meta"><span class="pg-tags"><span class="tag ${m.source}">${SOURCE_TAG[m.source]}</span>${plate ? `<span class="tag plate">Healthy Plate</span>` : ""}</span><span class="num pg-price">${rm(st.rm)}</span></span>
      </button>`;
  }
  function prepHtml(p, sessions) {
    const total = sessions.reduce((a, x) => a + x.minutes, 0);
    const day = d => d < 0 ? `${planDayName(p.start, -1)} evening, after the shop` : d === 0 && p.startMode === "today" ? `${planDayName(p.start, 0)} ${dateLabel(p.start)}, after the shop` : planDayName(p.start, d); // a date, not "today": the plan gets printed
    return `<section class="card prep" aria-labelledby="prep-title">
      <h2 id="prep-title" class="card-title">${icon("pot")} Cook-ahead plan</h2>
      <p class="small muted">${sessions.length} cooking session${sessions.length > 1 ? "s" : ""}, about ${total} minutes in all. Cooked food keeps 2–3 days in the fridge.</p>
      ${sessions.length > 1 ? `<div class="part-chips screen-only" role="group" aria-label="Cooking session">${sessions.map((x, k) => `<button type="button" class="day-chip" data-partchip="prep-${k}" aria-pressed="${k === 0}">${k + 1}. ${esc(planDayName(p.start, Math.max(0, x.cookOn), true))}</button>`).join("")}</div>` : ""}
      <ol class="prep-list">${sessions.map((x, k) => `<li class="part ${k === 0 ? "on" : ""}" data-part="prep-${k}">
        <p class="prep-when"><strong>${esc(day(x.cookOn))}</strong> · ${x.minutes} min · ${x.portions} portion${x.portions > 1 ? "s" : ""}</p>
        <p class="prep-what">${esc(x.name)} <span class="muted small">for ${x.days.map(d => planDayName(p.start, d, true)).join(", ")}</span></p>
        ${x.freeze ? `<p class="tiny">${icon("info")} Freeze the ${x.mealId === "fishcurry" ? "fish" : "chicken"} on shopping day and move it to the fridge the night before you cook.</p>` : ""}
        ${x.steps.length ? `<ol class="steps small">${x.steps.map(st => `<li>${esc(st)}</li>`).join("")}</ol>` : ""}</li>`).join("")}</ol>
    </section>`;
  }
  function ifThenHtml(it) {
    return `<section class="card ifthen" aria-labelledby="if-title">
      <h2 id="if-title" class="card-title">${icon("bolt")} Plan for a weak moment</h2>
      ${it ? `<p class="if-line">If <strong>${esc(it.when)}</strong>, then <strong>${esc(it.then)}</strong>.</p>
        <p class="tiny muted">It's in your calendar reminders too. Expect a small nudge, not a fix: if-then plans add about a quarter of a portion of fruit and veg a day on average.${sourceLink("IFTHEN")}</p>
        <button type="button" class="btn btn-quiet" id="if-edit">Change it</button>`
      : `<p class="small">Pick the moment your plan usually breaks and decide now what you'll do instead.</p>
        <form id="if-form" class="if-form" novalidate>
          <label class="field-label" for="if-when">If…</label>
          <input id="if-when" class="text-input" type="text" maxlength="80" placeholder="it's 11 pm and I want to order food">
          <label class="field-label" for="if-then">then I…</label>
          <input id="if-then" class="text-input" type="text" maxlength="80" placeholder="have the instant noodles and a banana in my room">
          <div id="if-error" role="alert"></div>
          <button class="btn btn-quiet" type="submit">${icon("check")} Save my plan</button>
        </form>
        <p class="tiny muted">Small, honest effect: about a quarter of a portion of fruit and veg a day on average.${sourceLink("IFTHEN")}</p>`}
    </section>`;
  }
  function shoppingHtml(ev, p, have) {
    const byAisle = {};
    ev.shopping.forEach(i => { (byAisle[i.aisle] = byAisle[i.aisle] || []).push(i); });
    const keys = Object.keys(byAisle);
    return `${keys.length > 1 ? `<div class="part-chips screen-only" role="group" aria-label="Aisle">${keys.map((a, k) => `<button type="button" class="day-chip" data-partchip="aisle-${a}" aria-pressed="${k === 0}">${["Fruit & veg", "Eggs & tofu", "Meat & fish", "Dry goods", "Bakery"][a] || esc(AISLES[a])}</button>`).join("")}</div>` : ""}
      <div class="aisles">${keys.map((a, k) => `
      <div class="aisle part ${k === 0 ? "on" : ""}" data-part="aisle-${a}"><h3>${esc(AISLES[a])}</h3><ul>
        ${byAisle[a].map(i => i.packs > 0 ? `<li><div class="tick-line"><label class="tick-row"><input type="checkbox" data-item="${i.id}" ${p.ticks.includes(i.id) ? "checked" : ""}>
          <span class="tick-box print-only" aria-hidden="true"></span>
          <span class="tick-name">${i.packs} × ${esc(i.name)}</span><span class="num tick-cost">${rm(i.cost)}</span></label>
          <button type="button" class="btn btn-ghost have-btn screen-only" data-have="${i.id}" data-g="${i.needG}" aria-label="I already have ${esc(i.name)}">I have it</button></div>
          ${i.leftG > 0 ? `<span class="tiny muted tick-left">Left over after the week: ${i.leftG} g (${rm(i.leftRm)})</span>` : ""}</li>`
        : `<li><div class="tick-line have"><span class="tick-name">${esc(i.name)} <span class="muted small">already in your kitchen (${i.haveG} g used)</span></span>
          <button type="button" class="btn btn-ghost have-btn screen-only" data-need="${i.id}" aria-label="I need to buy ${esc(i.name)}">I need it</button></div></li>`).join("")}
      </ul></div>`).join("")}</div>`;
  }

  function downloadIcs(p, have) {
    const url = /^https?:$/.test(location.protocol) ? location.href.split("#")[0] + "#today" : "";
    const it = validateIfThen(storeGet(KEYS.ifthen, null));
    const today = p.startMode === "today";
    const shopHour = Math.min(21, Math.max(8, new Date().getHours() + 1));
    const ics = buildIcs(p.plan, p.start, url, new Date(), { have, ifThen: it ? `If ${it.when}, then ${it.then}` : "", shopDay: today ? 0 : -1, shopHour: today ? shopHour : 10 });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "food-week-reminders.ics";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    say("Calendar file downloaded");
  }

  function wirePlan(p, have) {
    const remake = msg => { dropPlan("remade"); renderPlan(); focusHeading(); say(msg); };
    document.getElementById("plan-setup").addEventListener("click", openSettings);
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener("click", fn); };
    on("fix-setup", openSettings);
    on("fix-remake", () => confirmDrop("Remake within budget", () => remake("Plan remade within budget")));
    on("fix-rahmah", () => confirmDrop("Add Menu Rahmah and remake", () => { profile = { ...profile, rahmah: true }; storeSet(KEYS.profile, profile); remake("Menu Rahmah meals added to your options"); }));
    on("plan-redo", () => { const m = document.querySelector(".more[open]"); if (m) m.open = false; confirmDrop("Remake the plan", () => remake("Plan remade")); });
    on("plan-print", () => window.print());
    on("plan-prices", openPrices);
    on("plan-ics", () => downloadIcs(p, have));
    on("if-edit", () => { storeRemove(KEYS.ifthen); renderPlan(); const f = document.getElementById("if-when"); if (f) f.focus(); });
    const ifForm = document.getElementById("if-form");
    if (ifForm) ifForm.addEventListener("submit", e => {
      e.preventDefault();
      const it = validateIfThen({ when: ifForm.querySelector("#if-when").value, then: ifForm.querySelector("#if-then").value });
      if (!it) { showError(ifForm.querySelector("#if-error"), "Fill in both parts: the moment, and what you'll do.", ifForm); return; }
      storeSet(KEYS.ifthen, it); renderPlan(); say("Saved your plan for a weak moment");
      const b = document.getElementById("if-edit"); if (b) b.focus();
    });
    document.getElementById("plan-start").addEventListener("click", () => {
      if (p.started) { go("today"); return; }
      const today = toKey(new Date());
      const wd = weekdayIndex(new Date());
      // Starting today never quietly costs more: work out the day-1 version first and say what it costs
      const st = startToday(p.plan, profile, wd, have);
      const wasWithin = evaluate(p.plan, have).outlay <= profile.budget + 1e-9;
      const extra = wasWithin ? st.overBy : 0;
      openSheet("Start this plan", `
        <form id="start-form" novalidate>
          <fieldset class="field"><legend>When does your week start?</legend>
            <div class="choices">
              <label class="choice"><input type="radio" name="start" value="monday" ${extra > 0 ? "checked" : ""}><span>Next Monday${extra > 0 ? ` <span class="tag plate">Recommended</span>` : ""}<small>${dateLabel(nextMonday())}${extra > 0 ? ", the plan stays within your budget" : ""}</small></span></label>
              <label class="choice"><input type="radio" name="start" value="today" ${extra > 0 ? "" : "checked"}><span>Today<small>${dateLabel(today)}, plan shifts so weekdays still line up</small></span></label>
            </div></fieldset>
          ${extra > 0 ? `<div class="banner warn" id="start-warn" role="note">${icon("alert")}<p class="small"><strong>Starting today costs ${rm(extra)} more than your ${rm0(profile.budget)} budget.</strong> Today's breakfast and lunch come before the shop, so they have to be bought, and no week started today fits ${rm0(profile.budget)}. Next Monday keeps it within budget.</p></div>`
            : st.changed ? `<p class="small muted" id="start-note">Starting today, breakfast and lunch come before the shop, so a few meals change to keep the week within ${rm0(profile.budget)} (${rm(st.outlay)}).</p>` : ""}
          <p class="small muted">Each evening, tick off what you actually ate. Your check-in stays on this device.</p>
          <div class="sheet-actions"><button class="btn" type="submit">${icon("check")} Start the plan</button></div>
        </form>`, root => {
        root.querySelector("#start-form").addEventListener("submit", e => {
          e.preventDefault();
          const choice = root.querySelector('input[name="start"]:checked').value;
          if (choice === "today") {
            // Rotated so weekdays line up, nothing cooked before today's shop, fresh food first,
            // and re-planned under the same budget where the rotated week would cost more
            p.plan = st.plan;
            p.start = today;
            p.startMode = "today";
            p.cause = extra > 0 ? "start-today" : null;
            p.startExtra = extra > 0 ? extra : null;
          } else { p.start = nextMonday(); p.startMode = "monday"; p.cause = null; p.startExtra = null; }
          p.started = true;
          savePlan(p);
          storeSet(KEYS.checkin, validateLog(null));
          todayDayOverride = null;
          closeSheet();
          go("today");
        });
      });
    });
    view.querySelectorAll(".pg-cell[data-day]").forEach(btn => btn.addEventListener("click", () => openSwap(p, Number(btn.dataset.day), btn.dataset.slot, have)));
    view.querySelectorAll("input[data-item]").forEach(cb => cb.addEventListener("change", () => {
      const set = new Set(p.ticks);
      if (cb.checked) set.add(cb.dataset.item); else set.delete(cb.dataset.item);
      p.ticks = [...set]; savePlan(p);
    }));
    view.querySelectorAll("[data-have]").forEach(b => b.addEventListener("click", () => {
      const h = loadHave(); h[b.dataset.have] = (h[b.dataset.have] || 0) + Number(b.dataset.g);
      storeSet(KEYS.have, cleanHave(h)); renderPlan(); say("Taken off the list");
      const back = view.querySelector(`[data-need="${b.dataset.have}"]`); if (back) back.focus();
    }));
    view.querySelectorAll("[data-need]").forEach(b => b.addEventListener("click", () => {
      const h = loadHave(); delete h[b.dataset.need];
      storeSet(KEYS.have, h); renderPlan(); say("Back on the list");
      const back = view.querySelector(`[data-have="${b.dataset.need}"]`); if (back) back.focus();
    }));
  }

  function openSwap(p, day, slot, have) {
    const current = p.plan[day][slot] ? mealById(p.plan[day][slot]) : null;
    const opts = swapOptions(profile, p.plan, day, slot, have).slice(0, 10);
    const uses = current ? usesOf(p.plan, current.id) : 0;
    const delta = (label, val, text, worse) => `<span class="d ${worse ? "worse" : val === 0 ? "" : "better"}"><span class="d-k">${label}</span> ${text}</span>`;
    openSheet(`Swap ${planDayName(p.start, day)} ${SLOT_ALL[slot].toLowerCase()}`, `
      <p class="small">Now: <strong>${current ? esc(current.name) : "nothing"}</strong>${uses > 1 ? ` (${uses} times this week)` : ""}. Sorted by what helps your goal (${GOAL_NAME[profile.goal].toLowerCase()}) most. Changes are for the whole week.</p>
      ${opts.length ? `<ul class="swap-list">${opts.map(o => `<li class="swap-item">
        <div class="swap-info"><span class="swap-name">${o.meal ? esc(o.meal.name) : "No snack"}</span>
          <span class="swap-deltas small">${delta("Cost", o.dOutlay, signedRm(o.dOutlay), o.dOutlay > 0)}${delta("CO₂e", o.dCo2, signedKg(o.dCo2), o.dCo2 > 0)}${delta("Fruit & veg", o.dFv, signedG(o.dFv), o.dFv < 0)}</span>
          ${o.withinBudget ? "" : `<span class="tag bad">Goes over budget</span>`}${o.meal && !o.meal.snack && healthyPlate(o.meal) ? `<span class="tag plate">Healthy Plate</span>` : ""}</div>
        <div class="swap-btns"><button type="button" class="btn btn-quiet" data-meal="${o.meal ? o.meal.id : ""}">Use this</button>
          ${uses > 1 && o.meal && applySwapAll(profile, p.plan, slot, current.id, o.meal.id) ? `<button type="button" class="btn btn-ghost" data-all="${o.meal.id}">Use for all ${uses}</button>` : ""}</div></li>`).join("")}</ul>`
        : `<p class="muted">No other meal fits this slot with your kitchen, food rules and variety limits.</p>`}`, root => {
      const done = (plan, name) => {
        // A meal already ticked "Ate this" stays what was eaten: it becomes "something else" with its name and price
        let log = validateLog(storeGet(KEYS.checkin, null)), touched = false;
        plan.forEach((dayPlan, d) => PLAN_SLOTS.forEach(s => {
          const e = log.days[String(d)] && log.days[String(d)][s];
          if (e && e.status === "planned" && p.plan[d][s] !== dayPlan[s]) {
            const old = mealById(p.plan[d][s]);
            // A home meal was paid for with the groceries (already counted): only a bought meal's price is extra cash
            const paid = old && old.source === "buy" ? (e.rm !== undefined ? e.rm : mealStats(old).rm) : 0;
            log = record(log, d, s, { status: "other", rm: paid, label: old ? old.name : "Planned meal" });
            touched = true;
          }
        }));
        if (touched) storeSet(KEYS.checkin, log);
        p.plan = plan; p.swaps = (p.swaps || 0) + 1; savePlan(p); closeSheet(); renderPlan();
        const banner = document.getElementById("over-banner");
        if (banner) {
          // The swap took the week over budget: say so, and show the fixes rather than the cell
          say(`Swapped to ${name}. The plan is now over budget.`);
          banner.setAttribute("tabindex", "-1"); banner.focus(); banner.scrollIntoView({ block: "start" });
          return;
        }
        say(`Swapped to ${name}`);
        const cell = view.querySelector(`.pg-cell[data-day="${day}"][data-slot="${slot}"]`);
        if (cell && cell.offsetParent) cell.focus();
      };
      root.querySelectorAll("button[data-meal]").forEach(b => b.addEventListener("click", () => {
        done(applySwap(p.plan, day, slot, b.dataset.meal || null), b.dataset.meal ? mealById(b.dataset.meal).name : "no snack");
      }));
      root.querySelectorAll("button[data-all]").forEach(b => b.addEventListener("click", () => {
        const plan = applySwapAll(profile, p.plan, slot, current.id, b.dataset.all);
        if (plan) done(plan, `${mealById(b.dataset.all).name} for all ${uses}`);
      }));
    });
  }

  // =============================================================
  // TODAY (daily check-in)
  // =============================================================

  function renderToday() {
    const p = loadPlan();
    if (!p || !p.started) {
      view.innerHTML = `<div class="page narrow empty">
        <h1>No plan running yet</h1>
        <p class="lead">${p ? "Your plan is ready. Start it, do the shop, and check in here each evening: about 20 seconds a day." : "Make a plan for your real week, start it, and check in here each evening: about 20 seconds a day."}</p>
        <ul class="empty-points small"><li>See money spent against the plan, meal by meal</li><li>Get a reminder of what's in your fridge for tomorrow</li><li>Leftovers carry into next week's plan</li></ul>
        <a class="btn" href="#plan">${icon("calendar")} ${p ? "Open my plan" : "Make my plan"}</a>${pastWeeksHtml()}</div>`;
      return;
    }
    const have = loadHave();
    const idx = planDay(p.start, new Date());
    let log = validateLog(storeGet(KEYS.checkin, null));
    if (idx < 0) {
      const ev = evaluate(p.plan, have);
      view.innerHTML = `<div class="page narrow empty"><h1>Your plan starts ${esc(dateLabel(p.start))}</h1>
        <p class="lead">${log.groceries && log.groceryRm !== undefined
          ? `Shop done: ${rm(log.groceryRm)} of groceries from your receipt${log.groceryRids && log.groceryRids.length > 1 ? "s" : ""}, counted in your plan's week.${prepSessions(p.plan).length ? " Next: the first cook-ahead session." : ""}`
          : `Before then: do the shop (${ev.shopping.filter(i => i.packs > 0).length} items, about ${rm(ev.grocery)})${prepSessions(p.plan).length ? " and the first cook-ahead session" : ""}. Scan the grocery receipt in Tools and it counts in your plan's week.`} Your first check-in opens on ${esc(planDayName(p.start, 0))}.</p>
        <a class="btn" href="#plan">${icon("cart")} Open the shopping list</a></div>`;
      return;
    }
    const sumAll = summary(p.plan, log, Math.min(6, idx), have);
    if (idx > 6 && todayDayOverride === null) {
      const carry = carryOver(evaluate(p.plan, have), p.plan, log);
      const carryText = Object.keys(carry).map(id => `${carry[id]} g ${PACKS[id].name.split(",")[0].toLowerCase()}`).join(", ");
      view.innerHTML = `<div class="page narrow empty"><h1>Your week is done</h1>
        <p class="lead">You kept ${sumAll.kept} of ${sumAll.logged} logged meals (${sumAll.adherence}%). For those meals you spent ${rm(sumAll.spentToDate)} against ${rm(sumAll.plannedToDate)} planned.</p>
        ${carryText ? `<p>${icon("check")} Next week's plan will use what's left: ${esc(carryText)}.</p>` : ""}
        <div class="btn-row"><button class="btn" type="button" id="next-week">${icon("refresh")} Plan next week</button>
        <button class="btn btn-quiet" type="button" id="review">Review the week</button></div></div>`;
      document.getElementById("next-week").addEventListener("click", () => {
        dropPlan("finished"); storeSet(KEYS.have, carry); go("plan");
      });
      document.getElementById("review").addEventListener("click", () => { todayDayOverride = 6; renderToday(); focusHeading(); });
      return;
    }
    const day = todayDayOverride !== null ? todayDayOverride : Math.min(6, idx);
    const meals = PLAN_SLOTS.filter(s => p.plan[day][s]);
    const dayLog = log.days[String(day)] || {};
    const diff = sumAll.difference;
    const ev = evaluate(p.plan, have);
    const first = useFirst(p.plan, day);
    const isToday = day === Math.min(6, idx);
    const tomorrow = isToday && sumAll.tomorrow.length ? sumAll.tomorrow : [];
    view.innerHTML = `
      <div class="page today">
        <header class="today-head">
          <h1>${isToday ? "Today" : planDayName(p.start, day)}, day ${day + 1} of 7</h1>
          <p class="lead">${esc(dateLabel(addDays(p.start, day)))}. Tick off what you actually ate. Skipped home meals leave their rice, oats or dhal in the cupboard, and next week's plan uses them.</p>
        </header>
        <ol class="weekdots" aria-label="Days of this plan">
          ${DAY_SHORT.map((_, d) => {
            const logged = PLAN_SLOTS.filter(s => p.plan[d][s] && log.days[String(d)] && log.days[String(d)][s]).length;
            const due = PLAN_SLOTS.filter(s => p.plan[d][s]).length;
            return `<li><button type="button" class="wd ${d === day ? "on" : ""} ${logged === due ? "full" : ""}" data-day="${d}" ${d > idx ? "disabled" : ""} ${d === day ? 'aria-current="date"' : ""}>
              <span>${planDayName(p.start, d, true)}</span><span class="tiny num">${logged}/${due}</span></button></li>`;
          }).join("")}
        </ol>
        <div class="today-grid">
          <section class="today-meals" aria-label="Meals">
            ${ev.shopping.some(i => i.packs > 0) ? `<label class="switch groceries"><span>${icon("cart")} I bought this week's groceries (${log.groceries && log.groceryRm !== undefined ? `${rm(log.groceryRm)} paid, from ${log.groceryRids && log.groceryRids.length > 1 ? `${log.groceryRids.length} receipts` : "your receipt"}` : `about ${rm(ev.grocery)}`})</span><input type="checkbox" id="groc" ${log.groceries ? "checked" : ""}></label>` : ""}
            ${first.length ? `<p class="use-first small">${icon("leaf")} Use first today: ${esc(first.join(", "))}.</p>` : ""}
            ${meals.map(s => checkCardHtml(p, day, s, dayLog[s])).join("")}
          </section>
          <aside class="today-side" aria-labelledby="sofar">
            <h2 id="sofar" class="rail-title">So far</h2>
            <dl class="kv big-kv">
              <div><dt>Meals as planned</dt><dd class="num">${sumAll.kept} of ${sumAll.logged} logged</dd></div>
              <div><dt>Planned cost of those meals</dt><dd class="num">${rm(sumAll.plannedToDate)}</dd></div>
              <div><dt>What they really cost</dt><dd class="num">${rm(sumAll.spentToDate)}</dd></div>
              <div><dt>Cash out, groceries included</dt><dd class="num">${rm(sumAll.cashOut)}</dd></div>
            </dl>
            ${!sumAll.logged ? `<p class="small muted">Nothing logged yet. Mark a meal and this compares its real cost with the plan. Home meals count at their ingredient cost.</p>` : ""}
            ${sumAll.logged ? `<div class="banner ${diff > 0.5 ? "warn" : ""}">${icon(diff > 0.5 ? "alert" : "check")}<p>${diff > 0.5 ? `${rm(diff)} over plan so far.${tomorrow.length ? ` Tomorrow's ${esc(tomorrow[0])} is already in your kitchen, so it costs nothing extra.` : " One home meal tomorrow wins most of it back."}` : diff < -0.5 ? `${rm(-diff)} under plan so far.` : "Right on plan."}</p></div>` : ""}
            ${tomorrow.length && !(diff > 0.5) ? `<p class="small">${icon("calendar")} Tomorrow: ${esc(tomorrow.join(" and "))}, already bought.</p>` : ""}
            ${sumAll.foodAid ? `<div class="banner aid">${icon("info")}<div><p><strong>${sumAll.skipped} meals skipped this week.</strong> If that's about money, you're far from the only one: running short of food is common among Malaysian university students.${sourceLink("FOODINSEC")} Your student affairs office can usually help quietly, and surplus-food groups give away good food.${sourceLink("SURPLUS")}</p>
              ${aidTightHtml()}</div></div>` : ""}
          </aside>
        </div>
        ${pastWeeksHtml()}
      </div>`;
    wireToday(p, day, log);
  }

  // Weeks whose plan was remade or finished: their check-ins are kept here, read-only
  function pastWeeksHtml() {
    const hist = validateHistory(storeGet(KEYS.history, null));
    if (!hist.length) return "";
    const rows = hist.map(h => {
      const log = validateLog(h.log);
      const plan = h.plan.map(d => ({ B: d && d.B || null, L: d && d.L || null, D: d && d.D || null, S: d && d.S || null }));
      if (plan.some(d => Object.values(d).some(id => id && !mealById(id)))) return null;
      const sm = h.sums || weekSums(plan, log, {});
      return `<li><span><strong>Week of ${esc(dateLabel(h.start))}</strong><span class="tiny muted">${esc(h.reason || "")}</span></span>
        <span class="small">${sm.kept} of ${sm.logged} meals as planned${sm.skipped ? `, ${sm.skipped} skipped` : ""} · ${rm(sm.spent)} against ${rm(sm.planned)} planned · ${rm(sm.cashOut)} cash out</span></li>`;
    }).filter(Boolean);
    return rows.length ? `<details class="past-weeks"><summary class="btn btn-quiet">${icon("clock")} Past weeks (${rows.length})</summary><ul class="past-list">${rows.join("")}</ul></details>` : "";
  }

  // The food-aid box offers the cheapest week only when it really costs less than this one
  function aidTightHtml() {
    const tw = tightWeek(profile, TIGHT_WEEK);
    const cheaper = tw.profile.budget < profile.budget;
    return `<p class="small">${tw.raised
      ? `With your kitchen and food rules the cheapest possible week is ${rm(tw.minOutlay)}, so RM ${TIGHT_WEEK.budget} isn't reachable. If even that is too much, food aid is the better step: it's what it's for.`
      : `A tight-week plan costs about ${rm(tw.result.totals.outlay)} with Menu Rahmah meals.`}</p>
      ${cheaper ? `<div class="banner-actions"><button type="button" class="btn btn-quiet" id="aid-tight">${icon("bolt")} Switch to the RM ${tw.profile.budget} plan</button></div>` : ""}`;
  }

  function checkCardHtml(p, day, slot, entry) {
    const m = mealById(p.plan[day][slot]);
    const st = mealStats(m);
    const status = entry ? entry.status : null;
    const btn = (val, label) => `<button type="button" class="seg ${status === val ? "on" : ""}" data-slot="${slot}" data-status="${val}" aria-pressed="${status === val}">${label}</button>`;
    return `<article class="check-card ${status ? "done" : ""}">
        <div class="cc-head"><span class="cc-slot">${SLOT_ALL[slot]}</span><span class="tag ${m.source}">${SOURCE_TAG[m.source]}</span></div>
        <p class="cc-meal">${esc(m.name)}</p>
        <p class="tiny muted num">${m.source === "buy" ? rm(st.rm) : `About ${rm(st.rm)} of your groceries`} · ${st.co2.toFixed(2)} kg CO₂e · ${st.fv} g fruit &amp; veg</p>
        ${m.steps && m.source !== "buy" ? `<details class="cc-steps"><summary>How to make it</summary><ol class="steps small">${m.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol></details>` : ""}
        <div class="segs" role="group" aria-label="${SLOT_ALL[slot]}: what happened">
          ${btn("planned", "Ate this")}${btn("other", "Something else")}${btn("skipped", "Skipped")}
        </div>
        ${status === "other" ? `<p class="small cc-other">${esc(entry.label)}: ${rm(entry.rm)}${entry.src === "receipt" ? ` <span class="tiny muted">${icon("receipt")} from a receipt</span>` : ""}</p>` : ""}
      </article>`;
  }

  function wireToday(p, day, log) {
    const groc = document.getElementById("groc");
    if (groc) groc.addEventListener("change", () => { log.groceries = groc.checked; storeSet(KEYS.checkin, log); renderToday(); const g = document.getElementById("groc"); if (g) g.focus(); });
    const aid = document.getElementById("aid-tight");
    if (aid) aid.addEventListener("click", () => {
      const tw = tightWeek(profile, TIGHT_WEEK);
      confirmDrop(`Switch to the RM ${tw.profile.budget} plan`, () => {
        dropPlan("tight week");
        profile = validateProfile(tw.profile);
        storeSet(KEYS.profile, profile); go("plan");
      });
    });
    view.querySelectorAll(".wd[data-day]").forEach(b => b.addEventListener("click", () => { todayDayOverride = Number(b.dataset.day); renderToday(); focusHeading(); }));
    view.querySelectorAll(".seg").forEach(b => b.addEventListener("click", () => {
      const slot = b.dataset.slot, status = b.dataset.status;
      const current = log.days[String(day)] && log.days[String(day)][slot];
      // A meal logged from a receipt: say what changing it does before changing it
      if (current && current.src === "receipt" && !b.dataset.sure) {
        const card = b.closest(".check-card");
        const old = card.querySelector(".confirm"); if (old) old.remove();
        const box = document.createElement("div");
        box.className = "banner warn confirm"; box.setAttribute("role", "alert");
        box.innerHTML = `${icon("alert")}<div><p>This meal came from a receipt (${esc(current.label)}, ${rm(current.rm)}). Changing it takes the receipt off this meal: the receipt stays in My real week as a spend of its own, and this meal counts as you mark it. If the receipt was a mistake, delete it in Tools → My real week instead.</p>
          <div class="banner-actions"><button type="button" class="btn" data-yes>Change it anyway</button><button type="button" class="btn btn-quiet" data-no>Keep the receipt's meal</button></div></div>`;
        card.appendChild(box);
        box.querySelector("[data-yes]").addEventListener("click", () => {
          // the receipt's lines stop standing for this meal (so the meal and the receipt are never the same money)
          storeSet(KEYS.spend, unslotSpends(storeGet(KEYS.spend, null), (current.rids || []).map(x => x.id), addDays(p.start, day), slot));
          log = record(log, day, slot, null);
          b.dataset.sure = "1"; box.remove(); b.click();
        });
        box.querySelector("[data-no]").addEventListener("click", () => { box.remove(); b.focus(); });
        box.querySelector("[data-no]").focus();
        return;
      }
      if (status === "other") { openOther(p, day, slot, log); return; }
      // "Ate this" keeps today's price with the tick, so a later price change doesn't rewrite the week
      const next = current && current.status === status ? null : status === "planned" ? { status, rm: mealStats(mealById(p.plan[day][slot])).rm } : { status };
      log = record(log, day, slot, next);
      storeSet(KEYS.checkin, log);
      renderToday();
      say(next ? "Saved" : "Cleared");
      const again = view.querySelector(`.seg[data-slot="${slot}"][data-status="${status}"]`);
      if (again) again.focus();
    }));
  }

  function openOther(p, day, slot, log) {
    const s = slot === "S" ? "L" : slot;
    const common = MEALS.filter(m => m.slots.includes(s) && m.source === "buy" && m.id !== "skip" && m.id !== "water" && fitsDiet(m, profile.diet) && (!m.rahmah || profile.rahmah))
      .sort((a, b) => mealPrice(a) - mealPrice(b)).slice(0, 8);
    openSheet(`What did you have for ${SLOT_ALL[slot].toLowerCase()}?`, `
      <ul class="pick-list">${common.map(m => `<li><button type="button" class="btn btn-quiet pick" data-meal="${m.id}"><span class="pick-name">${esc(m.name)}</span><span class="num pick-price">${rm(mealPrice(m))}</span></button></li>`).join("")}</ul>
      <form id="other-form" class="other-form" novalidate>
        <h3 class="sheet-sub">Or type it in</h3>
        <label class="field-label" for="other-name">What was it?</label>
        <input id="other-name" class="text-input" type="text" maxlength="80" placeholder="e.g. Nasi kandar">
        <label class="field-label" for="other-rm">How much did it cost?</label>
        <span class="money-input"><span>RM</span><input id="other-rm" type="number" inputmode="decimal" min="0" max="500" step="0.1"></span>
        <div id="other-error" role="alert"></div>
        <div class="sheet-actions"><button class="btn" type="submit">${icon("check")} Save</button></div>
      </form>`, root => {
      const save = (label, amount) => {
        log = record(log, day, slot, { status: "other", rm: amount, label });
        storeSet(KEYS.checkin, log);
        closeSheet(); renderToday(); say("Saved");
      };
      root.querySelectorAll("button.pick").forEach(b => b.addEventListener("click", () => { const m = mealById(b.dataset.meal); save(m.name, mealPrice(m)); }));
      const form = root.querySelector("#other-form");
      form.addEventListener("submit", e => {
        e.preventDefault();
        const name = root.querySelector("#other-name").value.trim();
        const raw = root.querySelector("#other-rm").value;
        const amount = Number(raw);
        if (!name) { showError(root.querySelector("#other-error"), "Add what you ate.", form); root.querySelector("#other-name").focus(); return; }
        if (raw.trim() === "" || !Number.isFinite(amount) || amount < 0 || amount > 500) { showError(root.querySelector("#other-error"), "Add a price between RM 0 and RM 500.", form); root.querySelector("#other-rm").focus(); return; }
        save(name, amount);
      });
    });
  }

  // Helpers the Makan Apa screens (makanui.js) use
  function toolsUi() {
    return { view, esc, rm, rm0, icon, say, showError, openSheet, closeSheet, focusHeading, guard, busy: () => busy, go,
      profile: () => profile, loadPlan, loadHave, dateLabel, planDayName,
      fitsAll: m => !!profile && fitsDiet(m, profile.diet) && fitsKitchen(m, profile.kitchen), rerender: render };
  }

  // ---------- go ----------
  render();
})();
