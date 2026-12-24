// =============================================================
// giveui.js: the first screen, and the screens for Masak Apa (#box), Jom Habis (#jom) and Dapur (#dapur).
// The step is in the address (#box?v=cook&d=id), so Back works. What's in a link is checked in give.js and escaped here.
// The first screen and Masak Apa are in Malay and English; the rest is for students and is in English.
// =============================================================
/* global GiveArt, FoodArt, BOX_FOODS, BOX_KITCHEN, BOX_DISHES, planBox, boxSteps, boxContains, BOX_OTHER, BOX_CARE, loadBox, saveBox, allergenName, JOM_HOURS, JOM_ALLERGENS, packPost, readPost, jomTimes, jomWarnings,
   giveNow, loadJom, saveJom, loadDapur, saveDapur, validateCupboard, packCupboard, readCupboard, packGive, readGive, takeOff, givePhone, giveText, giveQr, DAPUR_ITEMS, toKey */
const GIVE_ROUTES = ["start", "box", "jom", "dapur", "about"];
const GIVE_UI = (function () {
  "use strict";
  let ui = null, timer = null, box = null, fresh = false, undo = null;
  const $ = sel => ui.view.querySelector(sel);
  const $$ = sel => [...ui.view.querySelectorAll(sel)];
  const query = () => new URLSearchParams(location.hash.split("?")[1] || "");
  const t = (ms, en) => (box.lang ? en : ms);
  const plain = s => s[0].toLowerCase() + s.slice(1);
  const nameOf = id => (BOX_FOODS[id] || BOX_KITCHEN[id])[box.lang];
  const list = a => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")}${t(" dan ", " and ")}${a[a.length - 1]}`);
  const enList = a => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
  const on = (sel, fn) => $$(sel).forEach(el => el.addEventListener("click", () => fn(el)));
  const once = fn => el => { if (ui.busy()) return; ui.guard(); fn(el); };
  const show = (cls, html, malay) => { ui.view.innerHTML = `<div class="page decide gv ${cls}"${malay ? ' lang="ms"' : ""}>${html}</div>`; };
  const back = (href, label) => `<a class="decide-back" href="${href}">${ui.icon("back")} ${label}</a>`;
  const link = hash => `${location.origin}${location.pathname}#${hash}`;
  function refocus(msg) { ui.view.scrollTo(0, 0); const h = $("h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } if (msg) ui.say(msg); }
  const langNav = () => `<div class="gv-lang" role="group" aria-label="${t("Bahasa", "Language")}"><button type="button" data-lang="0" lang="ms" aria-pressed="${!box.lang}">Bahasa Melayu</button><button type="button" data-lang="1" lang="en" aria-pressed="${!!box.lang}">English</button></div>`;
  // Says what's wrong right under the question it's about, and brings both onto the screen
  function wrong(box, msg, form, near) {
    const el = $(near), typed = !["radio", "checkbox"].includes(el.type);
    form.querySelectorAll("[aria-invalid]").forEach(x => { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-describedby"); });
    (el.closest(".gv-two, .gv-add") || el.closest(".gv-field, .gv-set")).after(box);
    ui.showError(box, msg, form);
    if (typed) { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", box.id); }
    form.addEventListener("input", () => { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); }, { once: true });
    el.focus({ preventScroll: true }); (typed ? el : box).scrollIntoView({ block: "center" });
  }
  const wireLang = () => on("[data-lang]", el => { box.lang = Number(el.dataset.lang); saveBox(box); render(ui); const b = $(`[data-lang="${box.lang}"]`); if (b) b.focus(); });

  function render(u, route = document.body.dataset.route) {
    ui = u; clearInterval(timer); box = loadBox();
    if (route === "box") boxRoute(); else if (route === "jom") jomRoute(); else if (route === "dapur") dapurRoute(); else if (route === "about") about(); else start();
  }

  // ---------- the first screen ----------
  function start() {
    const row = (href, cls, art, title, text) => `<li><a class="gv-door ${cls}" href="${href}"><span class="gv-door-art">${art}</span><span><strong>${title}</strong><small>${text}</small></span></a></li>`;
    show("gv-start", `${langNav()}
      <h1>${t("Makanan apa yang anda ada, atau perlukan?", "What food do you have, or need?")}</h1>
      <ul class="gv-doors">
        ${row("#box", "d-box", GiveArt.crate(["bayam", "tomato", "labu", "terung"]), t("Saya dapat sekotak sayur", "I got a box of vegetables"), t("Lihat apa boleh dimasak, sebelum ia rosak", "See what to cook before it spoils"))}
        ${row("#jom", "d-jom", FoodArt.plate({ id: "nasilemak" }), t("Ada makanan lebih", "There's food left over"), t("Beritahu orang lain, atau pergi ambil", "Tell people, or go and get some"))}
        ${row("#dapur", "d-dapur", GiveArt.shelf(9), t("Saya perlukan barang makanan", "I need groceries"), t("Almari makanan percuma di kampus", "Free food cupboards on campus"))}
        ${row("#campus", "d-cafe", FoodArt.plate({ id: "chickenrice" }), t("Saya lapar di APU", "I'm hungry at APU"), t("Apa ada di kafeteria untuk duit anda", "What the cafeteria has for your money"))}
        ${row("#tahan", "d-tahan", FoodArt.plate({ id: "ecoriceegg" }), t("Duit saya hampir habis", "My money is running out"), t("Makan setiap hari hingga duit masuk", "Eat every day until more comes in"))}
      </ul>
      <p class="gv-links"><a href="#about">${ui.icon("info")} ${t("Tentang aplikasi ini", "About this app")}</a></p>`, !box.lang);
    wireLang();
  }
  function about() {
    const out = (href, label) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    show("gv-start gv-about", `${back("#start", t("Mula", "Start"))}${langNav()}<h1>${t("Tentang aplikasi ini", "About this app")}</h1>
      <h2>${t("Siapa yang buat", "Who made it")}</h2><p>${t("Seorang pelajar, Low Wei Ling. Ia percuma. Ia bukan perkhidmatan rasmi APU atau mana-mana bank makanan.", "A student, Low Wei Ling. It's free. It isn't an official service of APU or any food bank.")}</p>
      <h2>${t("Apa yang disimpan", "What it keeps")}</h2><p>${t("Semuanya kekal dalam telefon anda. Tiada akaun dan tiada penjejakan. Pautan yang anda kongsi membawa apa yang anda taip, jadi sesiapa yang ada pautan itu boleh membacanya.", "Everything stays on your phone. There's no account and no tracking. A link you share carries what you typed, so anyone who has it can read it.")}</p>
      <h2>${t("Keselamatan makanan", "Food safety")}</h2><p>${t(`Makanan yang dimasak tidak patut berada pada suhu bilik lebih daripada ${JOM_HOURS} jam. Dua jam lebih selamat. Jika ragu, buang.`, `Cooked food shouldn't be at room temperature for more than ${JOM_HOURS} hours, and two is safer. If you aren't sure about it, throw it away.`)} ${out("https://www.utusan.com.my/gaya/kesihatan/2026/03/keselamatan-makanan-tanggungjawab-bersama-di-aidilfitri/", t("Kementerian Kesihatan Malaysia", "Ministry of Health Malaysia"))}, ${out("https://www.who.int/europe/news-room/fact-sheets/item/public-health-advice-on-food-safety-during-summer", "WHO")}</p>
      <p>${t("Maklumat halal dan alahan datang daripada orang yang berkongsi makanan. Tanya mereka jika ia penting bagi anda.", "Halal and allergy details come from the person sharing the food. Ask them if it matters to you.")}</p>
      <h2>${t("Resipi", "Recipes")}</h2><p>${t("Masakan rumah yang ringkas, bukan nasihat perubatan.", "Simple home cooking, not medical advice.")}</p>
      <h2>${t("Ada yang salah?", "Something wrong?")}</h2><p>${out("https://github.com/Ling2609/makan-apa/issues", t("Beritahu di GitHub", "Report it on GitHub"))}</p>`, !box.lang);
    wireLang();
  }

  // =============================================================
  // MASAK APA
  // =============================================================
  const meals = () => planBox(box.box, box.soft, box.home, box.skip).meals;
  const panArt = m => m.d.art || m.use.concat(m.extra.filter(h => ["telur", "bilis", "sardin"].includes(h)));
  const pan = (m, drop) => GiveArt.pan(panArt(m), m.d.base, drop);
  const drops = () => { const f = fresh; fresh = false; return f; };
  function boxRoute() {
    const q = query(), f = q.get("f");
    // The QR code on a printed card: start with what that box had in it
    if (f !== null) {
      const ids = [...new Set(f.split(","))].filter(id => Object.prototype.hasOwnProperty.call(BOX_FOODS, id));
      if (ids.length) { box = { ...box, box: ids, soft: [], skip: [], total: ids.length }; saveBox(box); }
      try { history.replaceState(null, "", "#box"); } catch (e) { /* the address keeps the list, which does no harm */ }
      return pick();
    }
    const v = q.get("v");
    if (v === "card") return card();
    if (v === "other") return other();
    if (v === "done" && undo) return cooked();
    if (!box.box.length || !v) return pick();
    if (v === "kitchen") return kitchen();
    const all = meals();
    if (v === "cook") { const m = all.find(x => x.d.id === q.get("d")); if (m) return cook(m); }
    dishes(all);
  }
  function pick() {
    show("gv-dark gv-pick", `${back("#start", t("Mula", "Start"))}
      <h1>${t("Apa ada dalam kotak?", "What came in your box?")}</h1>
      <div class="gv-crate-wrap" id="crate">${GiveArt.crate(box.box)}</div>
      <div class="gv-tiles">${Object.keys(BOX_FOODS).map(id => `<button type="button" class="gv-tile" data-food="${id}" aria-pressed="${box.box.includes(id)}">${GiveArt.icon(id)}<span>${nameOf(id)}</span></button>`).join("")}</div>
      <button type="button" class="gv-go" id="gv-next"></button>
      <p class="gv-links"><a href="#box?v=other">${ui.icon("search")} ${t("Ada yang tiada dalam senarai", "Something that isn't here")}</a><br><a href="#box?v=card">${ui.icon("print")} ${t("Sukarelawan? Buat kad untuk kotak", "Volunteer? Make cards for the boxes")}</a></p>`, !box.lang);
    const next = $("#gv-next"), label = () => { const n = box.box.length; next.disabled = !n; next.textContent = n ? t(`Masak ${n} bahan ini`, n > 1 ? `Cook these ${n}` : "Cook this") : t("Tekan apa yang anda dapat", "Tap what you got"); };
    label();
    on("[data-food]", el => {
      const id = el.dataset.food, add = !box.box.includes(id);
      box.box = add ? box.box.concat(id) : box.box.filter(x => x !== id); box.soft = box.soft.filter(x => box.box.includes(x)); box.skip = []; box.total = box.box.length; saveBox(box);
      el.setAttribute("aria-pressed", add); $("#crate").innerHTML = GiveArt.crate(box.box);
      const put = add && $(`[data-in="${id}"]`); if (put) put.classList.add("new");
      label();
    });
    next.addEventListener("click", () => { location.hash = "#box?v=kitchen"; });
  }
  function other() {
    show("gv-leaf", `${back("#box", t("Kembali ke kotak", "Back to the box"))}
      <h1>${t("Tiada dalam senarai?", "Not on the list?")}</h1><p class="lead">${t("Masak mengikut jenisnya.", "Cook it by what kind of thing it is.")}</p>
      <ul class="gv-kinds">${BOX_OTHER.map(o => `<li>${GiveArt.icon(o.art)}<div><h2>${o.n[box.lang]}</h2><p>${o.s[box.lang]}</p></div></li>`).join("")}</ul>
      <h2>${t("Masak betul-betul", "Cook these properly")}</h2><ul class="gv-care">${BOX_CARE.map(c => `<li>${c[box.lang]}</li>`).join("")}</ul>`, !box.lang);
  }
  function kitchen() {
    const opt = (kind, id, on1, art) => `<button type="button" class="gv-opt" data-${kind}="${id}" aria-pressed="${on1}">${art}<span>${nameOf(id)}</span></button>`;
    show("gv-leaf", `${back("#box", t("Kembali ke kotak", "Back to the box"))}
      <h1>${t("Mana yang sudah lembut?", "Which are already soft?")}</h1><p class="lead">${t("Itu kita masak dahulu.", "Those get cooked first.")}</p>
      <div class="gv-opts">${box.box.map(id => opt("soft", id, box.soft.includes(id), GiveArt.icon(id))).join("")}</div>
      <p class="gv-note">${t("Lembut atau kecut masih boleh dimasak. Buang jika berlendir, berkulat atau berbau busuk, atau jika kentang sudah hijau.", "Soft or wrinkled is fine to cook. Throw it away if it is slimy, mouldy or smells bad, or if a potato has turned green.")}${box.box.includes("roti") ? t(" Jika satu keping roti berkulat, buang semuanya.", " If one slice of bread is mouldy, throw away the whole loaf.") : ""}</p>
      <h2>${t("Apa ada di dapur?", "What is in your kitchen?")}</h2><p>${t("Jangan pilih apa yang keluarga anda tidak boleh makan. Tiada pun tidak mengapa.", "Leave out anything your family can't eat. None of these is fine too.")}</p>
      <div class="gv-opts">${Object.keys(BOX_KITCHEN).map(id => opt("home", id, box.home.includes(id), "")).join("")}</div>
      <button type="button" class="gv-go" id="gv-next">${t("Apa boleh masak?", "What can I cook?")}</button>`, !box.lang);
    ["soft", "home"].forEach(k => on(`[data-${k}]`, el => { const id = el.dataset[k]; box[k] = box[k].includes(id) ? box[k].filter(x => x !== id) : box[k].concat(id); box.skip = []; saveBox(box); el.setAttribute("aria-pressed", box[k].includes(id)); }));
    $("#gv-next").addEventListener("click", () => { fresh = true; location.hash = "#box?v=dishes"; });
  }
  function why(m) {
    const soft = m.use.filter(v => box.soft.includes(v)), k = Math.max(...m.use.map(v => BOX_FOODS[v][2]));
    return soft.length ? t(`${list(soft.map(nameOf))} sudah lembut`, `Uses the soft ${list(soft.map(nameOf).map(plain))}`) : k === 3 ? t("Cepat rosak, masak dahulu", "Spoils fast, so cook it first") : k === 2 ? t("Dalam beberapa hari", "Within a few days") : t("Tahan lama, boleh tunggu", "Keeps well, so it can wait");
  }
  const cookHref = m => `#box?v=cook&d=${m.d.id}`;
  function dishes(all) {
    const [a, ...rest] = all, n = all.length;
    show("gv-gold", `${back("#box", t("Ubah kotak", "Change the box"))}
      <h1>${n > 1 ? t(`${n} hidangan daripada kotak ini.`, `${n} dishes from this box.`) : t("Satu hidangan daripada kotak ini.", "One dish from this box.")}</h1>
      <div class="gv-meals"><a class="gv-first" href="${cookHref(a)}">${pan(a, drops())}<span><strong>${a.d.n[box.lang]}</strong><small>${why(a)}. ${a.d.min} ${t("minit", "minutes")}.</small></span></a>
      ${rest.length ? `<ul class="gv-rows">${rest.map(m => `<li><a class="gv-row" href="${cookHref(m)}">${pan(m)}<span><em>${why(m)}</em><strong>${m.d.n[box.lang]}</strong><small>${list(m.use.map(nameOf).map(plain))}</small></span></a></li>`).join("")}</ul>` : ""}</div>
      <p class="gv-small">${t("Susunan ini panduan umum. Periksa sayur anda sebelum memasak.", "The order is a general guide. Check your vegetables before you cook.")}</p>
      ${box.skip.length ? `<p class="gv-links"><button type="button" id="gv-unskip">${ui.icon("back")} ${t("Tunjuk semula hidangan yang ditolak", "Bring back the dishes I turned down")}</button></p>` : ""}`, !box.lang);
    const un = $("#gv-unskip"); if (un) un.addEventListener("click", once(() => { box.skip = []; saveBox(box); render(ui); refocus(); }));
  }
  function cook(m) {
    // Offered only while everything in the box can still be cooked without this dish
    const has = boxContains(m), others = planBox(box.box, box.soft, box.home, box.skip.concat(m.d.id)), swap = others.left.length ? null : others.meals.find(x => x.use.includes(m.use[0]));
    show("gv-gold gv-cook", `${back("#box?v=dishes", t("Semua hidangan", "All the dishes"))}
      <div class="gv-cook-pan">${pan(m, true)}</div>
      <div class="gv-cook-how"><h1>${m.d.n[box.lang]}</h1>
      <ul class="gv-with">${m.use.map(id => `<li>${GiveArt.icon(id)}${nameOf(id)}</li>`).join("")}${m.extra.map(id => `<li class="text">${nameOf(id)}</li>`).join("")}</ul>
      <ol class="cook-steps">${boxSteps(m, box.lang).map(s => `<li>${s}</li>`).join("")}</ol>
      ${has.length ? `<p class="gv-small">${t("Mengandungi", "Contains")}: ${has.map(a => ui.esc(t({ egg: "telur", fish: "ikan", gluten: "gandum", soy: "soya" }[a], allergenName(a).toLowerCase()))).join(", ")}.</p>` : ""}
      <button type="button" class="gv-go" id="gv-cooked">${t("Sudah masak", "We cooked it")}</button>
      ${swap ? `<button type="button" class="gv-quiet" id="gv-swap">${t("Hidangan lain", "Something else instead")}</button>` : ""}</div>`, !box.lang);
    if (swap) $("#gv-swap").addEventListener("click", once(() => { box.skip = box.skip.concat(m.d.id); saveBox(box); location.replace(cookHref(swap)); }));
    $("#gv-cooked").addEventListener("click", once(() => {
      undo = { box: box.box.slice(), soft: box.soft.slice() };
      box.box = box.box.filter(v => !m.use.includes(v)); box.soft = box.soft.filter(v => box.box.includes(v)); saveBox(box);
      location.hash = "#box?v=done";
    }));
  }
  function cooked() {
    const n = meals()[0], total = Math.max(box.total, undo.box.length);
    show("gv-dark gv-end", `<div class="gv-crate-wrap">${GiveArt.crate(box.box)}</div>
      <h1>${n ? t("Sedap!", "Well cooked.") : t("Kotak kosong.", "The box is empty.")}</h1>
      <p class="lead">${n ? t(`Tinggal ${list(box.box.map(nameOf).map(plain))}. Seterusnya: ${n.d.n[0]}.`, `Still in the box: ${list(box.box.map(nameOf).map(plain))}. Next up: ${n.d.n[1]}.`) : t(`Semua ${total} bahan sudah dimasak.`, total > 1 ? `All ${total} foods got cooked.` : "It all got cooked.")}</p>
      <div class="gv-acts">${n ? `<a class="gv-go" href="${cookHref(n)}">${t("Lihat yang seterusnya", "See the next one")}</a>` : `<button type="button" class="gv-go" id="gv-new">${t("Kotak baharu", "Start a new box")}</button>`}
      <button type="button" class="gv-quiet" id="gv-left">${t("Masih ada baki", "Some is left over")}</button></div>
      <p class="gv-links"><a href="#start">${t("Kembali ke permulaan", "Back to the start")}</a></p>`, !box.lang);
    const fresher = $("#gv-new"); if (fresher) fresher.addEventListener("click", () => { box = { ...box, box: [], soft: [], skip: [], total: 0 }; saveBox(box); undo = null; location.hash = "#box"; });
    $("#gv-left").addEventListener("click", once(() => { box.box = undo.box; box.soft = undo.soft; saveBox(box); undo = null; location.hash = "#box?v=dishes"; }));
  }
  // One card a dish, in both languages. Recipes here need only what's in the box and oil, onion and salt.
  function card() {
    const own = box.box.length > 0, ids = own ? box.box : ["bayam", "tomato", "kacang", "kubis"], all = planBox(ids).meals, url = link(`box?f=${ids.join(",")}`);
    show("gv-leaf gv-cards", `<div class="no-print">${back("#box", t("Kembali ke kotak", "Back to the box"))}
      <h1>${t("Kad untuk kotak", "Cards for the boxes")}</h1><p class="lead">${own ? t("Daripada bahan yang anda pilih.", "Made from what you picked.") : t("Contoh. Pilih bahan dahulu untuk kad anda sendiri.", "An example. Pick what's in the boxes to make your own.")}</p>
      <div class="gv-acts"><button type="button" class="gv-go" id="gv-print">${ui.icon("print")} ${all.length > 1 ? t(`Cetak ${all.length} kad`, `Print ${all.length} cards`) : t("Cetak kad", "Print the card")}</button></div></div>
      <div class="gv-sheet">${all.map(m => `<article class="gv-card"><div class="gv-card-head"><div><h2 lang="ms">${m.d.n[0]}</h2><p lang="en">${m.d.n[1]}</p></div>${qrSvg(url, "")}</div>
        <div class="gv-card-mix">${m.use.map(id => `<span>${GiveArt.icon(id)}<b lang="ms">${BOX_FOODS[id][0]}</b></span>`).join("")}</div>
        <ol>${boxSteps(m, 0).map((s, i) => `<li><b lang="ms">${s}</b><span lang="en">${boxSteps(m, 1)[i]}</span></li>`).join("")}</ol>
        <p class="gv-card-foot"><b lang="ms">Imbas untuk hidangan lain.</b> <span lang="en">Scan for more dishes from this box.</span></p></article>`).join("")}</div>`, !box.lang);
    $("#gv-print").addEventListener("click", () => window.print());
  }

  // =============================================================
  // Sharing: a QR code for paper, a link for a group chat
  // =============================================================
  function qrSvg(text, label) {
    const m = giveQr(text); if (!m) return "";
    let d = ""; m.forEach((r, y) => r.forEach((v, x) => { if (v) d += `M${x} ${y}h1v1h-1z`; }));
    return `<svg class="gv-qr" viewBox="-3 -3 ${m.length + 6} ${m.length + 6}" ${label ? `role="img" aria-label="${ui.esc(label)}"` : 'aria-hidden="true"'}><rect x="-3" y="-3" width="${m.length + 6}" height="${m.length + 6}" fill="#fff"/><path d="${d}" fill="#111" shape-rendering="crispEdges"/></svg>`;
  }
  const waHref = (text, phone = "") => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  const shareHtml = text => `<div class="gv-acts no-print"><a class="gv-go" href="${ui.esc(waHref(text))}" target="_blank" rel="noopener noreferrer">Send on WhatsApp<span class="sr-only"> (opens WhatsApp)</span></a>
      <button type="button" class="gv-quiet" id="gv-copy">${ui.icon("copy")} Copy</button>${navigator.share ? `<button type="button" class="gv-quiet" id="gv-share">Other apps</button>` : ""}</div><p class="gv-small no-print" id="gv-copied" role="status"></p>
      <label class="gv-field no-print" id="gv-manual" hidden><span>Copy this</span><textarea id="gv-text" rows="4" readonly></textarea></label>`;
  function wireShare(text) {
    $("#gv-copy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(text); $("#gv-copied").textContent = "Copied. Paste it in your group chat."; }
      catch (e) { $("#gv-manual").hidden = false; const b = $("#gv-text"); b.value = text; b.focus(); b.select(); $("#gv-copied").textContent = "Your browser blocked copying. The text is selected, so copy it yourself."; }
    });
    const s = $("#gv-share"); if (s) s.addEventListener("click", () => navigator.share({ text }).catch(() => { /* closed without sharing */ }));
  }

  // =============================================================
  // JOM HABIS
  // =============================================================
  // With the day when it isn't today, because packed food can be collected tomorrow
  const clock = min => { const d = new Date(min * 60000), time = d.toLocaleTimeString("en-MY", { hour: "numeric", minute: "2-digit" }); return toKey(d) === toKey(new Date()) ? time : `${d.toLocaleDateString("en-MY", { weekday: "long" })} ${time}`; };
  const hhmm = min => { const d = new Date(min * 60000); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  function leftText(min) { const m = Math.max(0, Math.ceil(min)), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`; }
  const foodArt = p => (FoodArt.has({ n: p.food }) ? FoodArt.plate({ n: p.food }) : FoodArt.cover());
  const packs = n => `${n} ${n === 1 ? "portion" : "portions"}`;
  function jomRoute() {
    const q = query();
    if (q.has("p")) return post(q.get("p"));
    if (q.has("new")) return jomForm(q.get("new"));
    if (q.has("mine")) { const s = q.get("mine"); if (loadJom().mine.includes(s)) return shared(s); }
    jomHome();
  }
  function jomHome() {
    const j = loadJom(), now = giveNow(), row = (s, mine) => { const p = readPost(s); return `<li><a class="gv-row" href="#jom?${mine ? "mine" : "p"}=${s}">${foodArt(p)}<span><em>${leftText(p.until - now)} left</em><strong>${ui.esc(p.food)}</strong><small>${ui.esc(p.where)}</small></span></a></li>`; };
    const seen = j.seen.filter(s => !j.mine.includes(s));
    show("gv-clay", `${back("#start", "Start")}
      <div class="gv-jom-art">${FoodArt.plate({ id: "nasilemak" })}${FoodArt.plate({ id: "meegoreng" })}</div>
      <h1>Eat it before it's binned.</h1>
      <p class="lead">Food left after an event? Say what and where, then send it to a group chat. It takes a minute.</p>
      <a class="gv-go" href="#jom?new=1">I have leftovers to give</a>
      ${j.mine.length ? `<h2>You shared</h2><ul class="gv-rows">${j.mine.map(s => row(s, true)).join("")}</ul>` : ""}
      <h2>Food you can get</h2>${seen.length ? `<ul class="gv-rows">${seen.map(s => row(s)).join("")}</ul>` : `<p class="gv-note">Nothing right now. Open a Jom Habis link from a group chat and it stays here until its time is up.</p>`}`);
    timer = setInterval(() => { if (!$(".gv-clay h1") || document.querySelector("dialog[open]")) return; $$(".gv-rows a").forEach(a => { const p = readPost(a.hash.split("=")[1]), em = a.querySelector("em"); if (p) em.textContent = p.until > giveNow() ? `${leftText(p.until - giveNow())} left` : "Time's up"; }); }, 15000);
  }
  // from: one of my own posts, opened again to put something right
  function jomForm(from) {
    const old = loadJom().mine.includes(from) ? readPost(from) : null, now = Math.floor(giveNow()), last = loadJom().last, v = old || { kind: "cooked", food: "", n: 10, where: last.where, cooked: now - 60, until: now + 60, halal: "", has: [], unsure: false, by: last.by }, tick = b => (b ? " checked" : ""), field = (id, label, input, hint) => `<div class="gv-field"><label for="${id}">${label}</label>${hint ? `<small>${hint}</small>` : ""}${input}</div>`;
    show("gv-clay", `${back("#jom", "Leftovers")}<h1>${old ? "Put it right." : "What's left?"}</h1>
      <form id="jom-form" novalidate>
        <fieldset class="gv-set"><legend>What kind of food?</legend><div class="gv-chips">${[["cooked", "Cooked"], ["packed", "Packed, bread or fruit"]].map(([k, l]) => `<label class="chip"><input type="radio" name="kind" value="${k}"${tick(v.kind === k)}><span>${l}</span></label>`).join("")}</div></fieldset>
        ${field("jom-food", "Food", `<input id="jom-food" type="text" maxlength="60" value="${ui.esc(v.food)}" placeholder="Nasi lemak ayam" autocomplete="off">`)}
        <div class="gv-two">${field("jom-n", "How many portions", `<input id="jom-n" type="number" inputmode="numeric" min="1" max="500" value="${v.n}">`)}
        ${field("jom-where", "Where", `<input id="jom-where" type="text" maxlength="80" value="${ui.esc(v.where)}" placeholder="Block B lobby" autocomplete="off">`)}</div>
        <div class="gv-two" id="jom-times">${field("jom-cooked", "Cooked or served at", `<input id="jom-cooked" type="time" value="${hhmm(v.cooked)}">`)}
        ${field("jom-until", "Collect until", `<input id="jom-until" type="time" value="${hhmm(v.until)}">`)}</div>
        <p class="gv-note" id="jom-rule"></p>
        <fieldset class="gv-set"><legend>Is it halal?</legend><div class="gv-chips">${[["yes", "Halal"], ["no", "Not halal"], ["ask", "Not sure"]].map(([h, l]) => `<label class="chip"><input type="radio" name="halal" value="${h}"${tick(v.halal === h)}><span>${l}</span></label>`).join("")}</div></fieldset>
        <fieldset class="gv-set"><legend>What has it got in it?</legend><div class="gv-chips">${JOM_ALLERGENS.map(a => `<label class="chip"><input type="checkbox" name="has" value="${a}"${tick(v.has.includes(a))}><span>${ui.esc(allergenName(a))}</span></label>`).join("")}<label class="chip"><input type="checkbox" id="jom-unsure"${tick(v.unsure)}><span>I'm not sure</span></label></div></fieldset>
        ${field("jom-by", "Who is sharing it", `<input id="jom-by" type="text" maxlength="40" value="${ui.esc(v.by)}" placeholder="Club or event name" autocomplete="off">`, "If you want. Everyone with the link can see it.")}
        <div id="jom-error" role="alert"></div>
        <button type="submit" class="gv-go">${old ? "Make the corrected post" : "Make the post"}</button></form>`);
    const kind = () => $("[name=kind]:checked").value, rule = () => {
      const packed = kind() === "packed"; $("#jom-cooked").closest(".gv-field").hidden = packed; $("#jom-times").classList.toggle("one", packed);
      $("#jom-rule").textContent = packed ? "Check the expiry date first. A time that has already passed today means tomorrow." : `Cooked food shouldn't stay at room temperature for more than ${JOM_HOURS} hours, so a post can't run longer than that. Keep it covered.`;
    };
    $$("[name=kind]").forEach(r => r.addEventListener("change", rule)); rule();
    const form = $("#jom-form"), val = id => $(id).value, err = (msg, id) => wrong($("#jom-error"), msg, form, id);
    form.addEventListener("submit", e => {
      e.preventDefault();
      const food = giveText(val("#jom-food"), 60), where = giveText(val("#jom-where"), 80), n = Number(val("#jom-n")), halal = form.querySelector("[name=halal]:checked"), has = [...form.querySelectorAll("[name=has]:checked")].map(c => c.value), unsure = $("#jom-unsure").checked;
      if (!food) return err("Say what the food is.", "#jom-food");
      if (!Number.isInteger(n) || n < 1 || n > 500) return err("Type a number of portions from 1 to 500.", "#jom-n");
      if (!where) return err("Say where people can collect it.", "#jom-where");
      const time = jomTimes(val("#jom-cooked"), val("#jom-until"), new Date(), kind());
      if (time.error) return err(time.error, /cooked|hours ago/.test(time.error) && !/earlier time/.test(time.error) ? "#jom-cooked" : "#jom-until");
      if (!halal) return err("Say if it's halal. “Not sure” is fine.", "[name=halal]");
      if (!has.length && !unsure) return err("Tick what's in it, or tick “I'm not sure”. Someone's allergy may depend on it.", "[name=has]");
      const s = packPost({ kind: kind(), food, n, where, ...time, halal: halal.value, has, unsure, by: val("#jom-by") });
      if (!s) return err("Something in the post isn't right. Check each answer.", "#jom-food");
      const j = loadJom(); if (old) j.mine = j.mine.filter(x => x !== from); j.mine.unshift(s); j.last = { by: val("#jom-by"), where }; saveJom(j); location.hash = `#jom?mine=${s}${old ? "&fixed=1" : ""}`;
    });
  }
  const postText = (p, s, fixed) => `${fixed ? "Correction. " : ""}Free food: ${p.food}, ${packs(p.n)}\n${p.where}, until ${clock(p.until)}\n${link(`jom?p=${s}`)}`;
  function shared(s) {
    const p = readPost(s), url = link(`jom?p=${s}`), fixed = query().has("fixed");
    show("gv-clay gv-shared", `<div class="no-print">${back("#jom", "Leftovers")}<h1>${fixed ? "Send it again." : "Now tell people."}</h1><p class="lead">${fixed ? "The link you sent before still shows the old details, so send this one to the same group." : "Nobody sees your post until you send it. Put it in your club or class group."}</p></div>
      ${shareHtml(postText(p, s, fixed))}
      <article class="gv-poster"><h2>${ui.esc(p.food)}</h2><p>Free. ${packs(p.n)}, ${ui.esc(p.where)}, until ${clock(p.until)}.</p>${qrSvg(url, "QR code that opens this post")}<p class="gv-small">Scan to see what's in it.</p></article>
      <div class="gv-acts no-print"><button type="button" class="gv-quiet" id="jom-gone">It's all gone</button><a class="gv-quiet" href="#jom?new=${s}">Fix or update it</a><a class="gv-quiet" href="#jom?p=${s}">See what others see</a></div>`);
    wireShare(postText(p, s, fixed));
    $("#jom-gone").addEventListener("click", () => {
      const j = loadJom(); j.mine = j.mine.filter(x => x !== s); j.seen = j.seen.filter(x => x !== s); saveJom(j);
      const text = `All gone: ${p.food} at ${p.where}. Thank you for finishing it.`;
      show("gv-clay gv-end", `<div class="gv-jom-one">${FoodArt.plate({ id: "empty-plate" })}</div><h1>None of it was binned.</h1><p class="lead">Your link still works until ${clock(p.until)}, so tell the group it's finished.</p>${shareHtml(text)}<p class="gv-links"><a href="#jom">Back to leftovers</a></p>`);
      wireShare(text); refocus();
    });
  }
  function warnLine(w) {
    return { allergy: () => `It has ${ui.esc(allergenName(w.id).toLowerCase())}, which you said you can't eat.`, unsure: () => "The person sharing isn't sure what's in it, and you have an allergy.", nothalal: () => "It's not halal.", askhalal: () => "They aren't sure it's halal.", veg: () => "Ask if it's vegetarian." }[w.kind]();
  }
  function post(s) {
    const p = readPost(s);
    if (!p) { show("gv-clay gv-end", `<div class="gv-jom-one">${FoodArt.cover()}</div><h1>This link is broken.</h1><p class="lead">Part of it may have been cut off. Ask for it again, and open the whole link.</p><a class="gv-go" href="#jom">Go to leftovers</a>`); return; }
    const j = loadJom(); if (p.until > giveNow() && !j.seen.includes(s) && !j.mine.includes(s)) { j.seen.unshift(s); saveJom(j); }
    const total = p.until - p.cooked, draw = () => {
      const left = p.until - giveNow(), over = left <= 0, warn = jomWarnings(p, ui.profile() ? ui.profile().diet : null);
      show(`gv-red gv-post${over ? " over" : ""}`, `${back("#jom", "Leftovers")}
        <div class="gv-ring"><svg viewBox="0 0 320 320" aria-hidden="true"><circle cx="160" cy="160" r="150" pathLength="100"/><circle class="gv-ring-left" cx="160" cy="160" r="150" pathLength="100" stroke-dasharray="${over ? 0 : Math.max(1, Math.min(100, left / total * 100)).toFixed(1)} 100"/></svg>${foodArt(p)}</div>
        <p class="gv-count" id="jom-left">${over ? "Time's up" : `${leftText(left)} left`}</p>
        <h1>${ui.esc(p.food)}</h1>
        <p class="lead">${over ? `Collection ended at ${clock(p.until)}. ${p.kind === "packed" ? "Ask them before you go." : "Please don't eat it now, even if some is left."}` : `${ui.esc(p.where)}, until ${clock(p.until)}. Free.`}</p>
        ${over ? `<a class="gv-go" href="#start">Find other food</a>` : `
        ${warn.length ? `<div class="gv-warn">${ui.icon("alert")}<ul>${warn.map(w => `<li>${warnLine(w)}</li>`).join("")}</ul></div>` : ""}
        <dl class="gv-facts"><div><dt>Started with</dt><dd>${packs(p.n)}</dd></div>${p.kind === "packed" ? "<div><dt>Kind</dt><dd>Packed, bread or fruit</dd></div>" : `<div><dt>Cooked</dt><dd>${clock(p.cooked)}</dd></div>`}<div><dt>Halal</dt><dd>${{ yes: "Yes", no: "No", ask: "Not sure" }[p.halal]}</dd></div>
        <div><dt>Has</dt><dd>${p.has.map(a => ui.esc(allergenName(a).toLowerCase())).join(", ")}${p.unsure ? `${p.has.length ? ", and maybe more" : "They're not sure. Ask first."}` : ""}</dd></div>${p.by ? `<div><dt>From</dt><dd>${ui.esc(p.by)}</dd></div>` : ""}</dl>
        <p class="gv-small">These details come from the person sharing the food. ${p.kind === "packed" ? "Check the expiry date." : "Bring a container and eat it soon."} If it smells or looks wrong, leave it.</p>
        <a class="gv-quiet" href="${ui.esc(waHref(postText(p, s)))}" target="_blank" rel="noopener noreferrer">Tell a friend<span class="sr-only"> (opens WhatsApp)</span></a>`}`);
      return over;
    };
    let over = draw();
    timer = setInterval(() => {
      const el = $("#jom-left"); if (!el || over) return clearInterval(timer);
      const left = p.until - giveNow();
      if (left <= 0) { over = draw(); ui.say("Time's up for this food"); return; }
      el.textContent = `${leftText(left)} left`; $(".gv-ring-left").setAttribute("stroke-dasharray", `${Math.max(1, left / total * 100).toFixed(1)} 100`);
    }, 5000);
  }

  // =============================================================
  // DAPUR
  // =============================================================
  const dayGapFrom = day => Math.max(0, Math.round((Date.parse(toKey(new Date())) - Date.parse(day)) / 864e5));
  const updated = day => { const d = dayGapFrom(day); return d === 0 ? "Updated today" : d === 1 ? "Updated yesterday" : `Updated ${d} days ago`; };
  function dapurRoute() {
    const q = query();
    if (q.has("c")) return cupboard(q.get("c"));
    if (q.has("give")) return handOver(q.get("give"));
    if (q.has("run")) return keeper();
    if (q.has("share")) return posterFor();
    const d = loadDapur();
    show("gv-leaf", `${back("#start", "Start")}
      <div class="gv-shelf-wrap">${GiveArt.shelf(d.seen.length ? 12 : 9)}</div>
      <h1>Take what you need.</h1>
      ${d.seen.length ? `<ul class="gv-rows">${d.seen.map(s => { const c = readCupboard(s); return `<li><a class="gv-row text" href="#dapur?c=${s}"><span><em>${updated(c.day)}</em><strong>${ui.esc(c.name)}</strong><small>${ui.esc(c.where)}, ${c.items.length} ${c.items.length === 1 ? "kind" : "kinds"} of food</small></span></a></li>`; }).join("")}</ul>`
        : `<p class="lead">A food cupboard gives free groceries, and you don't have to explain why. Scan the code on its door, or open its link, and its list stays here.</p><p class="gv-note">No cupboard near you? <a href="#tahan?food=1">See where else to get free or RM 5 food</a>.</p>`}
      <h2>Do you run one?</h2><p>List what's inside and print a code for the door. Students can check what's there and ask for it privately.</p>
      <a class="${d.seen.length ? "gv-quiet" : "gv-go"}" href="#dapur?run=1">${d.mine ? "Update my cupboard" : "Set up a cupboard"}</a>`);
  }
  function cupboard(s) {
    const c = readCupboard(s);
    if (!c) { show("gv-leaf gv-end", `<div class="gv-shelf-wrap">${GiveArt.shelf(0)}</div><h1>This link is broken.</h1><p class="lead">Scan the code again, or ask for the whole link.</p><a class="gv-go" href="#dapur">Go to food cupboards</a>`); return; }
    const d = loadDapur(), key = x => { const o = readCupboard(x); return `${o.name}|${o.where}`.toLowerCase(); }, have = d.seen.find(x => key(x) === key(s));
    // An old link or printed code never replaces a newer list
    const newer = have && readCupboard(have).day > c.day ? have : null;
    if (!newer) { d.seen = [s].concat(d.seen.filter(x => key(x) !== key(s))); saveDapur(d); }
    const want = new Map(), old = dayGapFrom(c.day) > 3;
    show("gv-leaf", `${back("#dapur", "Food cupboards")}
      <div class="gv-shelf-wrap">${GiveArt.shelf(c.items.length)}</div>
      <h1>${ui.esc(c.name)}</h1><p class="lead">${ui.esc(c.where)}${c.open ? `. Open ${ui.esc(c.open)}` : ""}.</p>
      <p class="gv-note">${updated(c.day)}.${old ? " Some of it may be gone, so ask first." : ""}${newer ? ` You have a newer list. <a href="#dapur?c=${newer}">Open it</a>.` : ""}</p>
      ${c.items.length ? `<h2>What do you need?</h2><ul class="gv-stock">${c.items.map((i, k) => `<li><span><strong>${ui.esc(i.n)}</strong><small>${i.q} there</small></span><span class="gv-count-by"><button type="button" data-k="${k}" data-by="-1" aria-label="One less ${ui.esc(i.n)}" disabled>−</button><output id="want-${k}" aria-label="${ui.esc(i.n)} wanted">0</output><button type="button" data-k="${k}" data-by="1" aria-label="One more ${ui.esc(i.n)}">+</button></span></li>`).join("")}</ul>
      <div class="gv-acts" id="ask"></div><p class="gv-small" id="gv-copied" role="status"></p><p class="gv-small">${c.phone ? "Only the person who runs the cupboard sees your message. " : ""}This app keeps no record of what you ask for.</p>` : `<p class="lead">It's empty right now.</p><a class="gv-go" href="#tahan?food=1">See other free food</a>`}
      <p class="gv-links"><button type="button" id="dp-mine">${ui.icon("users")} I look after this cupboard</button></p>`);
    $("#dp-mine").addEventListener("click", () => ui.openSheet("Look after this cupboard?", `<p>This phone gets its own copy of the list, so you can update it and print the code.</p>${d.mine && d.mine.name && d.mine.name.toLowerCase() !== c.name.toLowerCase() ? `<p>It replaces <strong>${ui.esc(d.mine.name)}</strong>, which is on this phone now.</p>` : ""}<p>If more than one of you does this, send each other the new link after every change.</p><div class="sheet-actions"><button type="button" class="btn" id="dp-yes">Yes, I look after it</button></div>`, root => root.querySelector("#dp-yes").addEventListener("click", () => { d.mine = c; saveDapur(d); ui.closeSheet(); location.hash = "#dapur?run=1"; })));
    if (!c.items.length) return;
    const at = giveNow(), text = () => { const l = [...want].filter(([, n]) => n).map(([k, n]) => ({ n: c.items[k].n, q: n })); return `Hi, may I collect from ${c.name}: ${enList(l.map(i => `${i.q} x ${i.n}`))}? When can I come?\n\nFor whoever runs it: open this after I collect, to take it off your list.\n${link(`dapur?give=${packGive(c.name, l, at)}`)}`; };
    const ask = () => {
      const any = [...want.values()].some(Boolean);
      $("#ask").innerHTML = !any ? `<button type="button" class="gv-go" disabled>Tap + on what you need</button>`
        : c.phone ? `<a class="gv-go" href="${ui.esc(waHref(text(), c.phone))}" target="_blank" rel="noopener noreferrer">Ask privately on WhatsApp<span class="sr-only"> (opens WhatsApp)</span></a><button type="button" class="gv-quiet" id="ask-copy">${ui.icon("copy")} Copy</button>` : `<button type="button" class="gv-go" id="ask-copy">Copy a message to send them</button>`;
      const b = $("#ask-copy"); if (b) b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(text()); $("#gv-copied").textContent = "Copied."; } catch (e) { $("#gv-copied").textContent = text(); } });
    };
    on("[data-k]", el => {
      const k = Number(el.dataset.k), n = Math.max(0, Math.min(c.items[k].q, (want.get(k) || 0) + Number(el.dataset.by))); want.set(k, n);
      $(`#want-${k}`).textContent = n; $(`[data-k="${k}"][data-by="-1"]`).disabled = !n; $(`[data-k="${k}"][data-by="1"]`).disabled = n >= c.items[k].q;
      if (el.disabled) $(`[data-k="${k}"][data-by="${-Number(el.dataset.by)}"]`).focus();
      ask();
    });
    ask();
  }
  // Opened from a student's message by whoever runs the cupboard, on the phone that holds the list
  function handOver(s) {
    const g = readGive(s), d = loadDapur(), c = d.mine, end = (h, p, href, label) => show("gv-leaf gv-end", `<div class="gv-shelf-wrap">${GiveArt.shelf(c ? c.items.filter(i => i.q).length : 0)}</div><h1>${h}</h1><p class="lead">${p}</p><a class="gv-go" href="${href}">${label}</a>`);
    if (!g) return end("This link is broken.", "Ask for the message again, or change the numbers by hand.", "#dapur", "Go to food cupboards");
    if (!c || c.name.toLowerCase() !== g.name.toLowerCase()) return end("This is for whoever runs it.", `Open it on the phone and browser that hold the list for ${ui.esc(g.name)}.`, "#dapur", "Go to food cupboards");
    if (d.done.includes(s)) return end("Already taken off.", "This request was counted before, so nothing changed.", "#dapur?run=1", "See my list");
    const { items, missing } = takeOff(c.items, g);
    show("gv-leaf", `${back("#dapur?run=1", "My cupboard")}<h1>Did they collect it?</h1><p class="lead">This takes it off your list.</p>
      <ul class="gv-stock">${g.items.map(i => { const k = c.items.findIndex(x => x.n.toLowerCase() === i.n.toLowerCase()); return `<li><span><strong>${i.q} x ${ui.esc(i.n)}</strong><small>${k < 0 ? "Not on your list" : `${c.items[k].q} on your list, ${items[k].q} after`}</small></span></li>`; }).join("")}</ul>
      ${missing.length ? `<p class="gv-note">Your list has less than they asked for: ${ui.esc(enList(missing))}. Check the shelf.</p>` : ""}
      <button type="button" class="gv-go" id="dp-give">Yes, take it off</button>`);
    $("#dp-give").addEventListener("click", once(() => { c.items = items; c.day = toKey(new Date()); d.done.unshift(s); saveDapur(d); location.hash = "#dapur?share=1"; ui.say("Taken off the list"); }));
  }
  const QUICK = ["Rice", "Eggs", "Instant noodles", "Tinned sardines", "Bread", "Milk", "Biscuits", "Cooking oil", "Oats", "Sanitary pads"];
  function keeper() {
    const d = loadDapur(), c = d.mine || { name: "", where: "", open: "", phone: "", day: toKey(new Date()), items: [] };
    const save = () => { d.mine = c; saveDapur(d); }, f = (id, label, val, max, ph, hint, type = "text") => `<div class="gv-field"><label for="dp-${id}">${label}</label>${hint ? `<small>${hint}</small>` : ""}<input id="dp-${id}" type="${type}" maxlength="${max}" value="${ui.esc(val)}" placeholder="${ph}" autocomplete="off"></div>`;
    show("gv-leaf", `${back("#dapur", "Food cupboards")}<h1>Your cupboard</h1>
      <form id="dp-form" novalidate>
        <h2>What's inside now</h2><ul class="gv-stock" id="dp-items"></ul>
        <div class="gv-chips" id="dp-quick"></div>
        <div class="gv-add"><div class="gv-field"><label for="dp-new">Something else</label><input id="dp-new" type="text" maxlength="32" autocomplete="off"></div><button type="button" class="gv-quiet" id="dp-add">Add</button></div>
        <h2>About it</h2>
        ${f("name", "Name", c.name, 40, "Dapur APU")}${f("where", "Where", c.where, 80, "Student services, Level 3")}${f("open", "When it's open", c.open, 60, "weekdays, 9 am to 5 pm")}
        ${f("phone", "WhatsApp number for requests", c.phone ? `+${c.phone}` : "", 20, "012-345 6789", "Everyone with the link or code can see it, so use a club or office number.", "tel")}
        <div id="dp-error" role="alert"></div>
        <button type="submit" class="gv-go">Save and share</button></form>
      ${d.mine ? `<p class="gv-links"><button type="button" id="dp-remove">${ui.icon("trash")} Remove this cupboard</button></p>` : ""}`);
    const items = () => {
      $("#dp-items").innerHTML = c.items.map((i, k) => `<li><span><strong>${ui.esc(i.n)}</strong></span><span class="gv-count-by"><button type="button" data-i="${k}" data-by="-1" aria-label="${i.q ? `One less ${ui.esc(i.n)}` : `Take ${ui.esc(i.n)} off the list`}">${i.q ? "−" : ui.icon("x")}</button><input type="number" inputmode="numeric" min="0" max="999" value="${i.q}" data-q="${k}" aria-label="How many ${ui.esc(i.n)}"><button type="button" data-i="${k}" data-by="1" aria-label="One more ${ui.esc(i.n)}">+</button></span></li>`).join("") || `<li class="gv-none">Nothing yet. Tap what you have.</li>`;
      $("#dp-quick").innerHTML = QUICK.filter(q => !c.items.some(i => i.n.toLowerCase() === q.toLowerCase())).map(q => `<button type="button" class="gv-chip" data-quick="${q}">${ui.icon("plus")} ${q}</button>`).join("");
      on("[data-quick]", el => add(el.dataset.quick));
      on("[data-i]", el => {
        const k = Number(el.dataset.i), i = c.items[k], by = el.dataset.by;
        if (by === "-1" && !i.q) c.items.splice(k, 1); else i.q = Math.max(0, Math.min(999, i.q + Number(by)));
        save(); items(); const next = $(`[data-i="${k}"][data-by="${by}"]`) || $("#dp-new"); next.focus(); ui.say(c.items[k] === i ? `${i.n}, ${i.q}` : `${i.n} taken off the list`);
      });
      $$("[data-q]").forEach(el => el.addEventListener("change", () => { const n = Number(el.value), i = c.items[Number(el.dataset.q)]; if (Number.isInteger(n) && n >= 0 && n <= 999) { i.q = n; save(); } items(); }));
    };
    const err = (msg, id) => wrong($("#dp-error"), msg, $("#dp-form"), id);
    const add = raw => {
      const n = giveText(raw, 32); if (!n) return err("Type the food first.", "#dp-new");
      if (c.items.length >= DAPUR_ITEMS) return err(`A list holds up to ${DAPUR_ITEMS} kinds of food.`, "#dp-new");
      if (!c.items.some(i => i.n.toLowerCase() === n.toLowerCase())) c.items.push({ n, q: 1 });
      save(); items(); $("#dp-new").value = ""; ui.say(`${n} added`); const last = $(`[data-i="${c.items.findIndex(i => i.n.toLowerCase() === n.toLowerCase())}"][data-by="1"]`); if (last) last.focus();
    };
    items();
    $("#dp-add").addEventListener("click", () => add($("#dp-new").value));
    $("#dp-new").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); add(e.target.value); } });
    ["name", "where", "open", "phone"].forEach(k => $(`#dp-${k}`).addEventListener("change", e => { c[k] = e.target.value; save(); }));
    $("#dp-form").addEventListener("submit", e => {
      e.preventDefault();
      const val = k => $(`#dp-${k}`).value;
      Object.assign(c, { name: giveText(val("name"), 40), where: giveText(val("where"), 80), open: giveText(val("open"), 60).replace(/\.$/, ""), phone: val("phone"), day: toKey(new Date()) });
      if (!c.name) return err("Give the cupboard a name.", "#dp-name");
      if (!c.where) return err("Say where it is.", "#dp-where");
      if (c.phone.trim() && !givePhone(c.phone)) return err("That doesn't look like a phone number.", "#dp-phone");
      if (!validateCupboard(c)) return err("Something here isn't right. Check each answer.", "#dp-name");
      save(); location.hash = "#dapur?share=1";
    });
    const rm = $("#dp-remove"); if (rm) rm.addEventListener("click", () => ui.openSheet("Remove this cupboard?", `<p>Its list is deleted from this phone. Codes you printed keep showing the old list, so take them down.</p><div class="sheet-actions"><button type="button" class="btn" id="dp-yes">Remove it</button></div>`, root => root.querySelector("#dp-yes").addEventListener("click", () => { d.mine = null; saveDapur(d); ui.closeSheet(); location.hash = "#dapur"; })));
  }
  function posterFor() {
    const c = validateCupboard(loadDapur().mine), s = c && packCupboard(c);
    if (!s) return keeper();
    const url = link(`dapur?c=${s}`), n = c.items.filter(i => i.q).length, text = `Free food at ${c.name}, ${c.where}${c.open ? `, open ${c.open}` : ""}. See what's there:\n${url}`;
    show("gv-leaf gv-shared", `<div class="no-print">${back("#dapur?run=1", "Edit the list")}<h1>Put this on the door.</h1><p class="lead">The code holds today's list: ${n} ${n === 1 ? "kind" : "kinds"} of food. When the food changes, update the list and share or print it again.</p>
      <div class="gv-acts"><button type="button" class="gv-go" id="gv-print">${ui.icon("print")} Print the poster</button></div></div>
      <article class="gv-poster"><h2>${ui.esc(c.name)}</h2><p>Free food. Take what you need.</p>${qrSvg(url, "QR code that opens the cupboard's list")}<p><b>${ui.esc(c.where)}</b>${c.open ? `<br>Open ${ui.esc(c.open)}` : ""}</p><p class="gv-small">Scan to see what's inside and ask privately. List from ${ui.esc(new Date(`${c.day}T12:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "long" }))}.</p></article>
      <h2 class="no-print">Or send it to a group</h2>${shareHtml(text)}
      <p class="gv-links no-print"><a href="#dapur?c=${s}">See what students see</a></p>`);
    $("#gv-print").addEventListener("click", () => window.print()); wireShare(text);
  }

  return { routes: GIVE_ROUTES, render };
})();
