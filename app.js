"use strict";
// Rumo — organizador pessoal. Tudo fica salvo só neste aparelho (localStorage).

// ================= Utilidades =================
const KEY = "rumo-v1";
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = new Date(s + "T12:00"); d.setDate(d.getDate() + n); return ymd(d); };
const dow = (s) => new Date(s + "T12:00").getDay();
const mKey = (s = today()) => s.slice(0, 7);
const mShift = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return ymd(d).slice(0, 7); };
const dimOf = (m) => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
const uid = () => Math.random().toString(36).slice(2, 10);
const brl = (v) => (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const kg = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
const num = (v) => {
  let s = String(v ?? "").trim().replace(/^r\$\s*/i, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = parseFloat(s); return isFinite(n) ? n : 0;
};
const fmtD = (s) => s.slice(8, 10) + "/" + s.slice(5, 7);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const WD = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MONTHS = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const mName = (m) => MONTHS[+m.slice(5, 7) - 1];
const MOODS = ["😞", "😕", "😐", "🙂", "😄"];
const $ = (id) => document.getElementById(id);
// Pontos de extensão usados pelo modules.js
const HOOK = {};
const CMD_EXTRA = [];
const BLANK_EXTRA = {};

// ================= Dados =================
function blank() {
  return {
    ...JSON.parse(JSON.stringify(BLANK_EXTRA)),
    name: "", budget: 0, waterGoal: 8,
    rem: { waterEvery: 2, waterFrom: 8, waterTo: 20, habitTime: "21:00" },
    tx: [], bills: [], jars: [], habits: [], goals: [], gym: [], body: [], chores: [], shop: [],
    courses: [], events: [], clients: [], watch: [], water: {}, mood: {}, journal: {},
    pinHash: null, pinSalt: null, pinLen: 4, bio: null,
  };
}
function seed() {
  const s = blank();
  s.habits = [
    { id: uid(), name: "Beber água", done: {}, days: null },
    { id: uid(), name: "Ler 10 páginas", done: {}, days: null },
    { id: uid(), name: "Academia", done: {}, days: [1, 2, 3, 4, 5] },
  ];
  return s;
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const d = JSON.parse(raw); const b = blank(); return Object.assign(b, d, { rem: Object.assign(b.rem, d.rem) }); }
  } catch {}
  return seed();
}
let S = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast("Não consegui salvar no aparelho"); } }
function save(msg) { persist(); render(); if (msg) toast(msg); }
try { navigator.storage?.persist?.(); } catch {}

// ================= Cálculos =================
const scheduled = (h, d) => !h.days || !h.days.length || h.days.includes(dow(d));
function streak(h) {
  let d = today(), n = 0;
  if (!h.done[d]) d = addDays(d, -1);
  for (let i = 0; i < 800; i++) {
    if (h.done[d]) n++;
    else if (scheduled(h, d)) break;
    d = addDays(d, -1);
  }
  return n;
}
function finance(m = mKey()) {
  const cur = m === mKey(), t = today();
  const tx = S.tx.filter((x) => x.date.startsWith(m));
  const inc = tx.filter((x) => x.type === "in").reduce((a, x) => a + x.val, 0);
  const out = tx.filter((x) => x.type === "out").reduce((a, x) => a + x.val, 0);
  const outToday = cur ? tx.filter((x) => x.type === "out" && x.date === t).reduce((a, x) => a + x.val, 0) : 0;
  const open = S.bills.filter((b) => !b.paid?.[m]);
  const openVal = open.reduce((a, b) => a + b.val, 0);
  const left = cur ? dimOf(m) - new Date().getDate() + 1 : 0;
  const base = S.budget > 0 ? S.budget : inc;
  const canToday = cur ? (base - (out - outToday) - openVal) / left - outToday : 0;
  return { m, cur, inc, out, open, openVal, base, left, canToday, tx };
}
const lastLog = (ex, before = today()) => ex.logs.filter((l) => l.date < before).sort((a, b) => b.date.localeCompare(a.date))[0];
function choreDone(c) {
  if (!c.last) return false;
  if (c.freq === "diária") return c.last === today();
  if (c.freq === "semanal") return c.last > addDays(today(), -7);
  if (c.freq === "mensal") return c.last > addDays(today(), -30);
  return true;
}
const eventsOn = (d) => S.events.filter((e) => e.date === d).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
const billsDueOn = (d) => S.bills.filter((b) => Math.min(b.day, dimOf(mKey(d))) === +d.slice(8));

// ================= Navegação =================
let view = "hoje";
const sub = {};
const ICONS = {
  hoje: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  fin: '<rect x="2" y="6" width="20" height="13" rx="3"/><path d="M2 10h20M16 15h2"/>',
  hab: '<path d="M4 12l5 5L20 6"/>',
  gym: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  mais: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
};
ICONS.agenda = '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>';
const TABS = [["hoje", "Hoje"], ["agenda", "Agenda"], ["fin", "Finanças"], ["hab", "Hábitos"], ["mais", "Mais"]];
function navHtml() {
  const active = view === "cliente" ? "agenda" : TABS.some(([k]) => k === view) ? view : "mais";
  return TABS.map(([k, l]) => `<button data-act="go" data-id="${k}" class="${active === k ? "on" : ""}"><svg viewBox="0 0 24 24">${ICONS[k]}</svg>${l}</button>`).join("");
}
function render() {
  const out = VIEWS[view]();
  $("title").textContent = out.title;
  $("subtitle").textContent = out.sub || "";
  $("main").innerHTML = out.html;
  $("nav").innerHTML = navHtml();
  $("fab").hidden = !out.fab;
  $("fab").onclick = out.fab || null;
}

// ================= Pedaços de tela =================
function habitRow(h) {
  const t = today(), on = !!h.done[t], st = streak(h);
  return `<div class="row ${on ? "done" : ""}">
    <button class="chk ${on ? "on" : ""}" data-act="habToggle" data-id="${h.id}" data-day="${t}" aria-label="Marcar"></button>
    <div class="grow"><div class="t ell">${esc(h.name)}</div></div>
    ${st ? `<span class="pill gold">🔥 ${st} ${st === 1 ? "dia" : "dias"}</span>` : ""}
  </div>`;
}
function billRow(b, m = mKey()) {
  const paid = !!b.paid?.[m], cur = m === mKey(), day = new Date().getDate();
  const tag = paid ? `<span class="pill">Paga</span>`
    : !cur ? `<span class="pill gold">Dia ${b.day}</span>`
    : b.day < day ? `<span class="pill red">Atrasada</span>`
    : b.day === day ? `<span class="pill red">Vence hoje</span>`
    : b.day === day + 1 ? `<span class="pill gold">Amanhã</span>`
    : `<span class="pill gold">Dia ${b.day}</span>`;
  return `<div class="row ${paid ? "done" : ""}"><button class="chk ${paid ? "on" : ""}" data-act="billToggle" data-id="${b.id}" data-m="${m}"></button><div class="grow" data-act="editBill" data-id="${b.id}"><div class="t ell">${esc(b.desc)}</div><div class="s">${brl(b.val)}</div></div>${tag}</div>`;
}
const KIND = { Compromisso: { i: "📅", c: "" }, Cliente: { i: "👤", c: "gold" }, Lembrete: { i: "🔔", c: "red" } };
const kindOf = (e) => (KIND[e.kind] ? e.kind : "Compromisso");
function eventRow(e, showDate) {
  const k = kindOf(e);
  const meta = [showDate ? WD[dow(e.date)] + ", " + fmtD(e.date) : "", e.client && k === "Cliente" ? "Cliente: " + esc(e.client) : "", esc(e.notes || "")].filter(Boolean).join(" · ");
  return `<div class="row ${e.done ? "done" : ""}" data-act="editEvent" data-id="${e.id}"><span class="time">${e.time || "dia"}</span><div class="grow"><div class="t ell">${esc(e.title)}</div>${meta ? `<div class="s ell">${meta}</div>` : ""}</div><span class="pill ${KIND[k].c}">${KIND[k].i} ${k}</span></div>`;
}
const shopRow = (x) => `<div class="row ${x.done ? "done" : ""}"><button class="chk ${x.done ? "on" : ""}" data-act="shopToggle" data-id="${x.id}"></button><div class="grow t">${esc(x.text)}</div><button class="link s" data-act="delShop" data-id="${x.id}" aria-label="Apagar">✕</button></div>`;
const chips = (key, opts, cur) => `<div class="chips">${opts.map(([k, l]) => `<button class="chip ${cur === k ? "on" : ""}" data-act="sub" data-id="${key}" data-v="${esc(k)}">${esc(l)}</button>`).join("")}</div>`;
const seg = (key, opts, cur) => `<div class="seg">${opts.map(([k, l]) => `<button class="${cur === k ? "on" : ""}" data-act="sub" data-id="${key}" data-v="${k}">${l}</button>`).join("")}</div>`;
function lineChart(vals) {
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const pts = vals.map((v, i) => [10 + (i * 280) / (vals.length - 1), 90 - ((v - min) / span) * 75]);
  const last = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 300 100" preserveAspectRatio="none"><polyline points="${pts.map((p) => p.join(",")).join(" ")}" style="fill:none;stroke:var(--accent);stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round" vector-effect="non-scaling-stroke"/><circle cx="${last[0]}" cy="${last[1]}" r="4" style="fill:var(--accent)"/></svg>`;
}

// ================= Telas =================
const VIEWS = {
  // ---------- HOJE ----------
  hoje() {
    const d = new Date(), t = today(), h = d.getHours();
    const hi = h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
    const f = finance();
    const habs = S.habits.filter((x) => scheduled(x, t));
    const habDone = habs.filter((x) => x.done[t]).length;
    const water = S.water[t] || 0, mood = S.mood[t];
    const evToday = eventsOn(t);
    const evNext = S.events.filter((e) => e.date > t && e.date <= addDays(t, 7)).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""))).slice(0, 3);
    const dueSoon = f.open.filter((b) => b.day <= d.getDate() + 5).sort((a, b) => a.day - b.day);
    const steps = S.goals.flatMap((g) => { const s = g.steps.find((x) => !x.done); return s ? [{ g, s }] : []; }).slice(0, 3);
    const chores = S.chores.filter((c) => !choreDone(c));
    const shop = S.shop.filter((x) => !x.done).length;
    let html = `
      <div class="card hero" data-act="go" data-id="fin">
        <div class="lbl">Você pode gastar hoje</div>
        <div class="big">${brl(Math.max(0, f.canToday))}</div>
        <div class="sub">${f.base > 0 ? (f.canToday < 0 ? `Passou ${brl(-f.canToday)} do ideal de hoje` : `Faltam ${f.left} ${f.left === 1 ? "dia" : "dias"} no mês · ${brl(f.openVal)} em contas a pagar`) : "Coloque sua renda ou orçamento em Finanças"}</div>
      </div>`;
    html += HOOK.hojeTop?.(t) || "";
    if (d.getDay() === 0 || d.getDay() === 1) html +=`<div class="card row" data-act="go" data-id="semana"><span style="font-size:26px">📊</span><div class="grow"><div class="t">Seu resumo da semana está pronto</div><div class="s">Veja como foram seus últimos 7 dias</div></div><span class="s">›</span></div>`;
    html += `<h2>Agenda <button class="link" data-act="go" data-id="agenda">Ver tudo</button></h2><div class="card">${evToday.length ? evToday.map((e) => eventRow(e)).join("") : `<div class="s">Nada marcado pra hoje.</div>`}
      ${evNext.length ? `<div class="s" style="margin-top:12px;font-weight:600">Próximos dias</div>${evNext.map((e) => eventRow(e, true)).join("")}` : ""}</div>`;
    html += `<h2>Hábitos de hoje <span>${habDone}/${habs.length}</span></h2>
      <div class="card">${habs.length ? habs.map(habitRow).join("") : `<div class="empty">Nenhum hábito pra hoje. <button class="link" data-act="go" data-id="hab">Criar</button></div>`}</div>
      <div class="card">
        <div class="row" style="justify-content:space-between"><span class="t">💧 Água</span><span class="s">${water}/${S.waterGoal} copos</span></div>
        <div class="water">${Array.from({ length: Math.max(S.waterGoal, water) }, (_, i) => `<span class="${i < water ? "on" : ""}"></span>`).join("")}</div>
        <div class="row" style="margin-top:10px;gap:8px"><button class="btn ghost sm" data-act="water" data-id="-1">− copo</button><button class="btn sm grow" data-act="water" data-id="1">+ copo de água</button></div>
      </div>
      <div class="card">
        <div class="t">Como você está?</div>
        <div class="moods">${MOODS.map((e, i) => `<button type="button" class="${mood === i ? "on" : ""}" data-act="mood" data-id="${i}">${e}</button>`).join("")}</div>
        ${S.journal[t] ? `<div class="s" style="margin-top:8px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">“${esc(S.journal[t])}”</div>` : ""}
        <button class="btn ghost" data-act="diaryVoice" style="width:100%;margin-top:10px">🎤 ${S.journal[t] ? "Falar mais sobre o dia" : "Contar como foi o dia"}</button>
      </div>`;
    html += HOOK.hojeMid?.(t) || "";
    if (dueSoon.length) html += `<h2>Contas chegando</h2><div class="card">${dueSoon.map((b) => billRow(b)).join("")}</div>`;
    if (steps.length) html += `<h2>Próximos passos das metas</h2><div class="card">${steps.map(({ g, s }) => `<div class="row"><button class="chk" data-act="stepToggle" data-id="${g.id}" data-step="${s.id}"></button><div class="grow"><div class="t">${esc(s.text)}</div><div class="s">${esc(g.name)}</div></div></div>`).join("")}</div>`;
    if (chores.length || shop) html += `<h2>Casa</h2><div class="card">
      ${chores.slice(0, 4).map((c) => `<div class="row"><button class="chk" data-act="choreToggle" data-id="${c.id}"></button><div class="grow"><div class="t ell">${esc(c.text)}</div><div class="s">${esc(c.room || "")}${c.freq ? " · " + c.freq : ""}</div></div></div>`).join("")}
      ${shop ? `<div class="row" data-act="shopList"><div class="grow s">🛒 ${shop} ${shop === 1 ? "item" : "itens"} na lista de mercado</div><span class="s">›</span></div>` : ""}</div>`;
    return { title: `${hi}${S.name ? ", " + S.name : ""}`, sub: `${WD[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`, html };
  },

  // ---------- FINANÇAS ----------
  fin() {
    const m = sub.finM || mKey();
    const f = finance(m);
    const tab = sub.fin || "mes";
    let html = `<div class="mnav"><button data-act="finM" data-id="-1" aria-label="Mês anterior">‹</button><b>${mName(m)} ${m.slice(0, 4)}</b><button data-act="finM" data-id="1" aria-label="Próximo mês" ${m >= mKey() ? "disabled style='opacity:.3'" : ""}>›</button></div>`;
    if (f.cur) html += `
      <div class="card hero">
        <div class="lbl">Pode gastar hoje</div>
        <div class="big">${brl(Math.max(0, f.canToday))}</div>
        <div class="sub">${S.budget > 0 ? `Orçamento do mês: ${brl(S.budget)}` : "Baseado nas receitas do mês"} · <u data-act="budget">alterar</u></div>
      </div>`;
    html += `
      <div class="grid2">
        <div class="card stat"><div class="s">Receitas</div><div class="v pos">${brl(f.inc)}</div></div>
        <div class="card stat"><div class="s">Despesas</div><div class="v neg">${brl(f.out)}</div></div>
        <div class="card stat"><div class="s">Saldo do mês</div><div class="v">${brl(f.inc - f.out)}</div></div>
        <div class="card stat"><div class="s">Contas a pagar</div><div class="v">${brl(f.openVal)}</div></div>
      </div>
      ${f.cur ? HOOK.finAlerts?.(f) || "" : ""}
      ${chips("fin", [["mes", "Lançamentos"], ["contas", "Contas fixas"], ["cats", "Categorias e limites"], ["cofre", "Cofrinhos"], ["meses", "Meses"]], tab)}`;
    let fab = () => txForm();
    if (tab === "mes") {
      const list = [...f.tx].sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0));
      html += `<div class="card">${list.length ? list.map((x) => `
        <div class="row" data-act="editTx" data-id="${x.id}">
          <div class="grow"><div class="t ell">${esc(x.desc || x.cat)}</div><div class="s">${fmtD(x.date)} · ${esc(x.cat)}</div></div>
          <div class="t nowrap ${x.type === "in" ? "pos" : "neg"}">${x.type === "in" ? "+" : "−"} ${brl(x.val)}</div>
        </div>`).join("") : `<div class="empty">Nada lançado neste mês. Toque no + ou no microfone ("gastei 30 no almoço").</div>`}</div>`;
    } else if (tab === "contas") {
      const bills = [...S.bills].sort((a, b) => a.day - b.day);
      html += `<div class="card">${bills.length ? bills.map((b) => billRow(b, m)).join("") : `<div class="empty">Cadastre luz, aluguel, internet… e marque quando pagar.</div>`}</div>`;
      fab = () => billForm();
    } else if (tab === "cats") {
      const by = {};
      Object.keys(S.limits || {}).forEach((c) => (by[c] = 0));
      f.tx.filter((x) => x.type === "out").forEach((x) => (by[x.cat] = (by[x.cat] || 0) + x.val));
      const arr = Object.entries(by).sort((a, b) => b[1] - a[1]);
      const max = Math.max(1, ...arr.map(([c, v]) => Math.max(v, S.limits?.[c] || 0)));
      html += `<div class="s" style="margin:0 4px 8px">Toque numa categoria pra definir um limite por mês.</div><div class="card cats">${arr.length ? arr.map(([c, v]) => {
        const lim = S.limits?.[c] || 0, pct = lim ? v / lim : 0;
        const color = !lim ? "" : pct >= 1 ? "background:var(--red)" : pct >= 0.8 ? "background:var(--gold)" : "";
        return `<div class="row" data-act="setLimit" data-id="${esc(c)}"><div class="grow"><div style="display:flex;justify-content:space-between;gap:8px"><span class="t">${esc(c)}</span><span class="s nowrap">${brl(v)}${lim ? ` de ${brl(lim)}` : ` · ${Math.round((v / (f.out || 1)) * 100)}%`}</span></div><div class="bar"><i style="width:${(lim ? Math.min(1, pct) : v / max) * 100}%;${color}"></i></div>${lim && pct >= 1 ? `<div class="s neg" style="margin-top:4px">Passou ${brl(v - lim)} do limite</div>` : ""}</div></div>`;
      }).join("") : `<div class="empty">Sem despesas neste mês.</div>`}</div>
      <button class="btn ghost" style="width:100%" data-act="setLimit">+ Limite pra outra categoria</button>`;
    } else if (tab === "cofre") {
      html += S.jars.length ? S.jars.map((j) => {
        const pct = j.target ? Math.min(100, Math.round((j.saved / j.target) * 100)) : 0;
        return `<div class="card">
          <div class="row"><div class="grow" data-act="editJar" data-id="${j.id}"><div class="t">🐷 ${esc(j.name)}</div><div class="s">${brl(j.saved)}${j.target ? " de " + brl(j.target) : ""}</div></div>${j.target ? `<span class="pill ${pct >= 100 ? "" : "gold"}">${pct}%</span>` : ""}</div>
          ${j.target ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ""}
          <div class="row" style="gap:8px;border:0;padding-top:10px;margin-top:0"><button class="btn ghost sm" data-act="jarMove" data-id="${j.id}" data-v="-1">Tirar</button><button class="btn sm grow" data-act="jarMove" data-id="${j.id}" data-v="1">+ Guardar</button></div>
        </div>`;
      }).join("") : `<div class="card empty">Crie um cofrinho no + (ex.: "Viagem", "Reserva de emergência") e vá guardando aos poucos.</div>`;
      fab = () => jarForm();
    } else {
      const months = Array.from({ length: 6 }, (_, i) => mShift(mKey(), i - 5));
      const data = months.map((mm) => { const x = finance(mm); return { mm, inc: x.inc, out: x.out }; });
      const max = Math.max(1, ...data.flatMap((x) => [x.inc, x.out]));
      html += `<div class="card"><div class="chart">${data.map((x) => `<div class="col"><div class="bars"><i class="in" style="height:${(x.inc / max) * 100}%"></i><i class="out" style="height:${(x.out / max) * 100}%"></i></div><span>${mName(x.mm).slice(0, 3)}</span></div>`).join("")}</div>
        <div class="legend"><span><i style="background:var(--green)"></i>Receitas</span><span><i style="background:var(--red)"></i>Despesas</span></div></div>
        <div class="card">${[...data].reverse().map((x) => `<div class="row" data-act="pickMonth" data-id="${x.mm}"><div class="grow"><div class="t" style="text-transform:capitalize">${mName(x.mm)}</div><div class="s">Entrou ${brl(x.inc)} · Saiu ${brl(x.out)}</div></div><div class="t nowrap ${x.inc - x.out >= 0 ? "pos" : "neg"}">${brl(x.inc - x.out)}</div></div>`).join("")}</div>`;
      fab = null;
    }
    return { title: "Finanças", sub: "Gastos, contas e quanto dá pra gastar", html, fab };
  },

  // ---------- HÁBITOS ----------
  hab() {
    const t = today();
    const days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
    const html = (HOOK.heatmap?.(t) || "") + (S.habits.length ? S.habits.map((h) => {
      const st = streak(h);
      const last30 = Array.from({ length: 30 }, (_, i) => addDays(t, -i));
      const sch = last30.filter((d) => scheduled(h, d)).length, done = last30.filter((d) => h.done[d]).length;
      const when = !h.days || !h.days.length || h.days.length === 7 ? "Todo dia" : [1, 2, 3, 4, 5, 6, 0].filter((x) => h.days.includes(x)).map((x) => WD[x]).join(", ");
      return `<div class="card">
        <div class="row"><div class="grow" data-act="editHabit" data-id="${h.id}"><div class="t">${esc(h.name)}</div><div class="s">${when} · ${done}/${sch} no último mês</div></div>${st ? `<span class="pill gold">🔥 ${st}</span>` : ""}</div>
        <div class="dots">${days.map((d) => `<button class="dot ${h.done[d] ? "on" : ""} ${d === t ? "today" : ""} ${scheduled(h, d) ? "" : "off"}" data-act="habToggle" data-id="${h.id}" data-day="${d}">${WD[dow(d)]}</button>`).join("")}</div>
      </div>`;
    }).join("") : `<div class="card empty">Crie seu primeiro hábito no +</div>`);
    return { title: "Hábitos", sub: "Toque no dia para marcar. Não quebre a sequência!", html, fab: () => habitForm() };
  },

  // ---------- TREINO ----------
  gym() {
    const tab = sub.gymTab || "ex";
    let html = seg("gymTab", [["ex", "Exercícios"], ["corpo", "Peso e medidas"]], tab);
    if (tab === "corpo") {
      const list = [...S.body].sort((a, b) => a.date.localeCompare(b.date));
      const w = list.filter((x) => x.weight > 0);
      if (w.length) {
        const last = w[w.length - 1], first = w[0], diff = last.weight - first.weight;
        html += `<div class="card" style="margin-top:12px"><div class="s">Peso atual</div><div style="font-size:30px;font-weight:700">${kg(last.weight)} kg</div>
          ${w.length > 1 ? `<div class="s">${diff === 0 ? "Igual" : (diff < 0 ? "↓ " : "↑ ") + kg(Math.abs(diff)) + " kg"} desde ${fmtD(first.date)}</div>${lineChart(w.slice(-30).map((x) => x.weight))}` : `<div class="s">Registre mais vezes pra ver o gráfico.</div>`}</div>`;
      }
      html += `<div class="card" ${w.length ? "" : 'style="margin-top:12px"'}>${list.length ? [...list].reverse().map((x) => `<div class="row" data-act="editBody" data-id="${x.id}"><div class="grow"><div class="t">${fmtD(x.date)}/${x.date.slice(2, 4)}</div><div class="s">${[x.waist ? "Cintura " + kg(x.waist) + " cm" : "", x.hip ? "Quadril " + kg(x.hip) + " cm" : "", x.arm ? "Braço " + kg(x.arm) + " cm" : ""].filter(Boolean).join(" · ") || "—"}</div></div><div class="t">${x.weight ? kg(x.weight) + " kg" : ""}</div></div>`).join("") : `<div class="empty">Registre seu peso no + ou fale "pesei 78 kg".</div>`}</div>`;
      return { title: "Treino", sub: "Peso e medidas", html, fab: () => bodyForm() };
    }
    const t = today();
    const groups = [...new Set(S.gym.map((e) => e.group || "Geral"))];
    const gDays = S.gymDays || {};
    const todayG = groups.find((x) => (gDays[x] || []).includes(dow(t)));
    const g = groups.includes(sub.gym) ? sub.gym : todayG || groups[0];
    const list = S.gym.filter((e) => (e.group || "Geral") === g);
    if (groups.length > 1) html += chips("gym", groups.map((x) => [x, x + (x === todayG ? " · hoje" : "")]), g);
    if (groups.length) {
      const ds = gDays[g] || [];
      const doneToday = list.filter((e) => e.logs.some((l) => l.date === t)).length;
      html += `<div class="card row" style="${groups.length > 1 ? "" : "margin-top:12px"}"><div class="grow"><div class="t">${esc(g)}${g === todayG ? " — treino de hoje 💪" : ""}</div><div class="s">${ds.length ? "Dias: " + [1, 2, 3, 4, 5, 6, 0].filter((x) => ds.includes(x)).map((x) => WD[x]).join(", ") : "Sem dias definidos"} · ${doneToday}/${list.length} feitos hoje</div></div><button class="link" data-act="gymDays" data-id="${esc(g)}">Dias</button></div>`;
    }
    html += `<div>` + (list.length ? list.map((e) => {
      const now = e.logs.find((l) => l.date === t), last = lastLog(e);
      const up = now && last && now.kg > last.kg;
      const prevMax = Math.max(0, ...e.logs.filter((l) => l.date !== t).map((l) => l.kg || 0));
      const rec = Math.max(prevMax, now?.kg || 0);
      const newRec = now && prevMax > 0 && now.kg > prevMax;
      return `<div class="card">
        <div class="row">
          <div class="grow" data-act="editEx" data-id="${e.id}"><div class="t">${esc(e.name)}</div>
            <div class="s">${last ? `Última vez (${fmtD(last.date)}): ${last.sets}×${last.reps} · ${kg(last.kg)} kg` : "Primeira vez"}</div>${rec ? `<div class="s">🏆 Recorde: ${kg(rec)} kg${newRec ? ` <span class="pill gold">Novo recorde!</span>` : ""}</div>` : ""}</div>
          ${now ? `<div style="text-align:right"><div class="t nowrap">${now.sets}×${now.reps} · ${kg(now.kg)} kg</div>${up ? `<span class="pill">↑ +${kg(now.kg - last.kg)} kg</span>` : ""}</div>`
                : `<button class="btn sm" data-act="logEx" data-id="${e.id}">Registrar</button>`}
        </div>
        ${now ? `<button class="link" data-act="logEx" data-id="${e.id}">Editar hoje</button>` : ""}
      </div>`;
    }).join("") : `<div class="card empty">Cadastre seus exercícios no +. Ex.: "Supino" no "Treino A". Ou fale "supino 3x10 com 40 kg".</div>`) + "</div>";
    return { title: "Treino", sub: "Séries e cargas, comparando com a última vez", html, fab: () => exForm() };
  },

  // ---------- MAIS ----------
  mais() {
    const sections = HOOK.menu ? HOOK.menu() : [["Áreas", [
      ["gym", "🏋️", "Treino", "Cargas, peso e medidas"],
      ["semana", "📊", "Resumo da semana", "Seus últimos 7 dias"],
      ["metas", "🎯", "Metas", `${S.goals.length} metas`],
      ["casa", "🏠", "Casa", "Afazeres e mercado"],
      ["estudos", "📚", "Estudos", `${S.courses.length} cursos`],
      ["watch", "🍿", "Pra ver e ler", `${S.watch.filter((x) => !x.done).length} na lista`],
      ["diario", "📝", "Diário", "Humor e anotações"],
      ["config", "⚙️", "Ajustes", "Lembretes, senha, backup"],
    ]]];
    return { title: "Mais", sub: "Todas as áreas da sua vida", html: sections.map(([title, items]) => `<h2>${title}</h2><div class="menu">${items.map(([k, i, l, s]) => `<button data-act="go" data-id="${k}"><b>${i}</b><span>${l}</span><small>${s}</small></button>`).join("")}</div>`).join("") };
  },

  // ---------- AGENDA ----------
  agenda() {
    const t = today();
    if (sub.agTab === "clientes") return VIEWS.clientes();
    const sel = sub.calD || t;
    const m = sub.calM || mKey(sel);
    const first = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).getDay();
    const dim = dimOf(m);
    let cells = WD.map((w) => `<div class="wd">${w[0].toUpperCase()}</div>`).join("") + "<div></div>".repeat(first);
    for (let i = 1; i <= dim; i++) {
      const d = `${m}-${pad(i)}`;
      const kinds = [...new Set(S.events.filter((e) => e.date === d).map(kindOf))];
      if (billsDueOn(d).some((b) => !b.paid?.[m])) kinds.push("Conta");
      const dots = kinds.slice(0, 3).map((k) => `<i class="k-${k}"></i>`).join("");
      cells += `<button class="${d === sel ? "sel" : ""} ${d === t ? "tdy" : ""}" data-act="calDay" data-id="${d}">${i}${dots ? `<span class="kd">${dots}</span>` : ""}</button>`;
    }
    const evs = eventsOn(sel), bills = billsDueOn(sel).filter((b) => !b.paid?.[mKey(sel)]);
    const html = seg("agTab", [["cal", "Calendário"], ["clientes", "Clientes"]], "cal") + `<div class="card" style="margin-top:12px"><div class="mnav"><button data-act="calM" data-id="-1" aria-label="Mês anterior">‹</button><b>${mName(m)} ${m.slice(0, 4)}</b><button data-act="calM" data-id="1" aria-label="Próximo mês">›</button></div><div class="cal">${cells}</div>
      <div class="legend" style="justify-content:center"><span><i class="k-Compromisso"></i>Compromisso</span><span><i class="k-Cliente"></i>Cliente</span><span><i class="k-Lembrete"></i>Lembrete</span><span><i class="k-Conta"></i>Conta</span></div></div>
      <h2>${sel === t ? "Hoje" : WD[dow(sel)] + ", " + fmtD(sel)} ${sel !== t ? `<button class="link" data-act="calDay" data-id="${t}">Voltar pra hoje</button>` : ""}</h2>
      <div class="card">${evs.length || bills.length ? evs.map((e) => eventRow(e)).join("") + bills.map((b) => `<div class="row"><span class="time">💸</span><div class="grow"><div class="t">Vence: ${esc(b.desc)}</div><div class="s">${brl(b.val)}</div></div></div>`).join("") : `<div class="empty">Nada neste dia. Toque no + ou fale "dentista amanhã às 9h".</div>`}</div>`;
    return { title: "Agenda", sub: "Compromissos, clientes e lembretes", html, fab: () => eventForm(null, sel) };
  },

  // ---------- CLIENTES ----------
  clientes() {
    const t = today();
    const q = norm(sub.cq || "");
    const list = [...S.clients].filter((c) => !q || norm(c.name).includes(q) || (c.phone || "").includes(q)).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    const evOf = (c) => S.events.filter((e) => e.client && norm(e.client) === norm(c.name));
    let html = seg("agTab", [["cal", "Calendário"], ["clientes", "Clientes"]], "clientes");
    html += `<input class="field" style="margin-top:12px" placeholder="Buscar cliente…" value="${esc(sub.cq || "")}" data-input="cq">`;
    html += `<div class="card" style="margin-top:10px">${list.length ? list.map((c) => {
      const evs = evOf(c), next = evs.filter((e) => e.date >= t).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
      return `<div class="row" data-act="openClient" data-id="${c.id}"><div class="avatar">${esc(c.name.trim()[0] || "?").toUpperCase()}</div><div class="grow"><div class="t ell">${esc(c.name)}</div><div class="s ell">${next ? `Próximo: ${next.date === t ? "hoje" : fmtD(next.date)}${next.time ? " às " + next.time : ""}` : `${plural(evs.length, "atendimento", "atendimentos")}`}${c.phone ? " · " + esc(c.phone) : ""}</div></div><span class="s">›</span></div>`;
    }).join("") : `<div class="empty">${S.clients.length ? "Nenhum cliente encontrado." : "Cadastre clientes no + ou fale “cliente Maria amanhã às 14h”."}</div>`}</div>`;
    return { title: "Agenda", sub: "Seus clientes", html, fab: () => clientForm() };
  },
  cliente() {
    const c = S.clients.find((x) => x.id === sub.clientId);
    if (!c) { view = "agenda"; return VIEWS.agenda(); }
    const t = today();
    const evs = S.events.filter((e) => e.client && norm(e.client) === norm(c.name)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    const next = evs.filter((e) => e.date >= t).reverse(), past = evs.filter((e) => e.date < t);
    const digits = (c.phone || "").replace(/\D/g, "");
    const wa = digits ? (digits.length <= 11 ? "55" + digits : digits) : "";
    let html = `<button class="link" data-act="go" data-id="agenda" style="margin:-4px 0 8px">‹ Clientes</button><div class="card"><div class="row"><div class="avatar big">${esc(c.name.trim()[0] || "?").toUpperCase()}</div><div class="grow"><div class="t" style="font-size:19px">${esc(c.name)}</div><div class="s">${esc(c.phone || "Sem telefone")}</div></div><button class="link" data-act="editClient" data-id="${c.id}">Editar</button></div>
      ${c.notes ? `<div class="s" style="margin-top:10px;white-space:pre-wrap">${esc(c.notes)}</div>` : ""}
      ${digits ? `<div class="row" style="gap:8px;border:0;margin-top:6px"><a class="btn grow center" style="text-decoration:none" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a><a class="btn ghost grow center" style="text-decoration:none" href="tel:${digits}">Ligar</a></div>` : ""}
      <button class="btn ghost" style="width:100%;margin-top:10px" data-act="newClientEvent" data-id="${c.id}">+ Marcar horário</button></div>`;
    html += `<h2>Próximos</h2><div class="card">${next.length ? next.map((e) => eventRow(e, true)).join("") : `<div class="s">Nenhum horário marcado.</div>`}</div>`;
    if (past.length) html += `<h2>Histórico (${past.length})</h2><div class="card">${past.slice(0, 30).map((e) => eventRow(e, true)).join("")}</div>`;
    return { title: c.name, sub: "Cliente", html };
  },

  // ---------- RESUMO DA SEMANA ----------
  semana() {
    const t = today();
    const days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
    const prev = Array.from({ length: 7 }, (_, i) => addDays(t, i - 13));
    const inR = (d, r) => d >= r[0] && d <= r[6];
    // hábitos
    let poss = 0, done = 0;
    S.habits.forEach((h) => days.forEach((d) => { if (scheduled(h, d)) poss++; if (h.done[d]) done++; }));
    const habPct = poss ? Math.min(100, Math.round((done / poss) * 100)) : 0;
    const best = S.habits.map((h) => ({ h, n: days.filter((d) => h.done[d]).length })).sort((a, b) => b.n - a.n)[0];
    // gastos
    const spent = (r) => S.tx.filter((x) => x.type === "out" && inR(x.date, r)).reduce((a, x) => a + x.val, 0);
    const sNow = spent(days), sPrev = spent(prev);
    // treino
    const gymDays = new Set(S.gym.flatMap((e) => e.logs.filter((l) => inR(l.date, days)).map((l) => l.date))).size;
    const ups = S.gym.filter((e) => { const l = e.logs.filter((x) => inR(x.date, days)).sort((a, b) => b.date.localeCompare(a.date))[0]; const p = l && lastLog(e, l.date); return l && p && l.kg > p.kg; }).length;
    // água, humor
    const wAvg = days.reduce((a, d) => a + (S.water[d] || 0), 0) / 7;
    const moods = days.map((d) => S.mood[d]).filter((x) => x != null);
    const mAvg = moods.length ? Math.round(moods.reduce((a, b) => a + b, 0) / moods.length) : null;
    // peso
    const w = [...S.body].filter((x) => x.weight).sort((a, b) => a.date.localeCompare(b.date));
    const wIn = w.filter((x) => inR(x.date, days)), wBefore = w.filter((x) => x.date < days[0]).pop();
    const wDiff = wIn.length && (wBefore || wIn.length > 1) ? wIn[wIn.length - 1].weight - (wBefore || wIn[0]).weight : null;
    const stepsDone = S.goals.reduce((a, g) => a + g.steps.filter((s) => s.done && s.doneAt && inR(s.doneAt, days)).length, 0);
    const lessons = S.courses.reduce((a, c) => a + (c.log || []).filter((l) => inR(l, days)).length, 0);
    const row = (e, title, txt) => `<div class="row"><span class="e">${e}</span><div class="grow"><div class="t">${title}</div><div class="s">${txt}</div></div></div>`;
    const html = `
      <div class="card hero"><div class="lbl">Hábitos cumpridos</div><div class="big">${habPct}%</div><div class="sub">${done} de ${poss} na semana${best && best.n ? ` · Destaque: ${esc(best.h.name)} (${best.n}x)` : ""}</div></div>
      <div class="card wk">
        ${row("💸", `Gastou ${brl(sNow)}`, sPrev ? (sNow <= sPrev ? `${brl(sPrev - sNow)} a menos que na semana anterior 👏` : `${brl(sNow - sPrev)} a mais que na semana anterior`) : "Primeira semana com gastos registrados")}
        ${row("🏋️", `${gymDays} ${gymDays === 1 ? "dia" : "dias"} de treino`, ups ? `Subiu a carga em ${ups} ${ups === 1 ? "exercício" : "exercícios"} 💪` : "Registre as cargas pra ver sua evolução")}
        ${row("💧", `${kg(wAvg)} copos de água por dia`, wAvg >= S.waterGoal ? "Meta batida!" : `Meta: ${S.waterGoal} por dia`)}
        ${row(mAvg != null ? MOODS[mAvg] : "😶", "Humor", moods.length ? `Registrado em ${moods.length} de 7 dias` : "Marque como está se sentindo na tela Hoje")}
        ${wDiff != null ? row("⚖️", `${wDiff === 0 ? "Peso igual" : (wDiff < 0 ? "Perdeu " : "Ganhou ") + kg(Math.abs(wDiff)) + " kg"}`, `Atual: ${kg(wIn[wIn.length - 1].weight)} kg`) : ""}
        ${stepsDone ? row("🎯", `${stepsDone} ${stepsDone === 1 ? "passo" : "passos"} das metas`, "Cada passo conta!") : ""}
        ${lessons ? row("📚", `${lessons} ${lessons === 1 ? "aula" : "aulas"} estudadas`, "Continue assim") : ""}
      </div>
      <div class="s center" style="margin-top:8px">De ${fmtD(days[0])} a ${fmtD(t)}</div>`;
    return { title: "Resumo da semana", sub: "Como foram seus últimos 7 dias", html };
  },

  // ---------- METAS ----------
  metas() {
    const html = S.goals.length ? S.goals.map((g) => {
      const done = g.steps.filter((s) => s.done).length, tot = g.steps.length;
      const pct = tot ? Math.round((done / tot) * 100) : 0;
      return `<div class="card">
        <div class="row"><div class="grow" data-act="editGoal" data-id="${g.id}"><div class="t">${esc(g.name)}</div><div class="s">${g.deadline ? "Até " + fmtD(g.deadline) + "/" + g.deadline.slice(0, 4) + " · " : ""}${done}/${tot} passos</div></div><span class="pill ${pct === 100 ? "" : "gold"}">${pct}%</span></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        ${g.steps.map((s) => `<div class="row ${s.done ? "done" : ""}"><button class="chk ${s.done ? "on" : ""}" data-act="stepToggle" data-id="${g.id}" data-step="${s.id}"></button><div class="grow t">${esc(s.text)}</div><button class="link s" data-act="delStep" data-id="${g.id}" data-step="${s.id}" aria-label="Apagar">✕</button></div>`).join("")}
        <button class="link" data-act="addStep" data-id="${g.id}" style="margin-top:6px">+ Passo do plano</button>
      </div>`;
    }).join("") : `<div class="card empty">Crie uma meta no + e divida em passos pequenos.</div>`;
    return { title: "Metas", sub: "Cada meta com seu plano de ação", html, fab: () => goalForm() };
  },

  // ---------- CASA ----------
  casa() {
    const tab = sub.casa || "afazeres";
    let html = chips("casa", [["afazeres", "🧹 Afazeres"], ["mercado", "🛒 Mercado"], ["despensa", "🥫 Despensa"], ["manut", "🔧 Manutenção"]], tab);
    if (HOOK.casaTab && (tab === "despensa" || tab === "manut")) return HOOK.casaTab(tab, html);
    if (tab === "afazeres") {
      const rooms = [...new Set(S.chores.map((c) => c.room || "Geral"))];
      html += rooms.length ? rooms.map((r) => `<h2>${esc(r)}</h2><div class="card">${S.chores.filter((c) => (c.room || "Geral") === r).map((c) => {
        const on = choreDone(c);
        return `<div class="row ${on ? "done" : ""}"><button class="chk ${on ? "on" : ""}" data-act="choreToggle" data-id="${c.id}"></button><div class="grow" data-act="editChore" data-id="${c.id}"><div class="t">${esc(c.text)}</div><div class="s">${c.freq}${c.last ? " · feito " + fmtD(c.last) : ""}</div></div></div>`;
      }).join("")}</div>`).join("") : `<div class="card empty" style="margin-top:12px">Adicione afazeres por cômodo no +. Os diários/semanais voltam sozinhos.</div>`;
    } else {
      const pend = S.shop.filter((x) => !x.done), got = S.shop.filter((x) => x.done);
      html += `<form class="row card" style="margin-top:12px" data-form="shop"><input name="novo" placeholder="Adicionar item…" autocomplete="off" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:16px;color:var(--ink);outline:none"><button class="btn sm">Adicionar</button></form>`;
      html += `<div class="card">${pend.length ? pend.map(shopRow).join("") : `<div class="empty">Lista vazia 🎉</div>`}</div>`;
      if (got.length) html += `<h2>No carrinho <button class="link" data-act="clearShop">Limpar</button></h2><div class="card">${got.map(shopRow).join("")}</div>`;
    }
    return { title: "Casa", sub: "Afazeres por cômodo e lista de mercado", html, fab: tab === "afazeres" ? () => choreForm() : null };
  },

  // ---------- ESTUDOS ----------
  estudos() {
    const html = S.courses.length ? S.courses.map((c) => {
      const pct = c.total ? Math.min(100, Math.round((c.done / c.total) * 100)) : 0;
      return `<div class="card">
        <div class="row"><div class="grow" data-act="editCourse" data-id="${c.id}"><div class="t">${esc(c.name)}</div><div class="s">${c.done}${c.total ? "/" + c.total : ""} aulas</div></div>
          <button class="btn ghost sm" data-act="lesson" data-id="${c.id}" data-v="-1">−</button><button class="btn sm" data-act="lesson" data-id="${c.id}" data-v="1">+1 aula</button></div>
        ${c.total ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ""}
        ${c.notes.length ? `<div style="margin-top:10px">${c.notes.slice(-3).reverse().map((n) => `<div class="s" style="margin-top:4px">💡 ${esc(n.text)} <span style="opacity:.6">· ${fmtD(n.date)}</span></div>`).join("")}</div>` : ""}
        <button class="link" data-act="addNote" data-id="${c.id}" style="margin-top:6px">+ O que aprendi</button>
      </div>`;
    }).join("") : `<div class="card empty">Adicione um curso, livro ou matéria no +.</div>`;
    return { title: "Estudos", sub: "Cursos, aulas e o que você aprendeu", html, fab: () => courseForm() };
  },

  // ---------- PRA VER / LER ----------
  watch() {
    const k = sub.watch || "Todos";
    const KINDS = { Filme: "🎬", Série: "📺", Livro: "📖", Outro: "✨" };
    const list = S.watch.filter((x) => k === "Todos" || x.kind === k);
    const pend = list.filter((x) => !x.done), done = list.filter((x) => x.done).sort((a, b) => (b.doneAt || "").localeCompare(a.doneAt || ""));
    const row = (x) => `<div class="row ${x.done ? "done" : ""}"><button class="chk ${x.done ? "on" : ""}" data-act="watchToggle" data-id="${x.id}"></button><span>${KINDS[x.kind] || "✨"}</span><div class="grow" data-act="editWatch" data-id="${x.id}"><div class="t">${esc(x.title)}</div>${x.note ? `<div class="s">${esc(x.note)}</div>` : ""}</div>${x.rating ? `<span class="s nowrap">${"★".repeat(x.rating)}</span>` : ""}</div>`;
    let html = chips("watch", ["Todos", "Filme", "Série", "Livro", "Outro"].map((x) => [x, x === "Todos" ? x : KINDS[x] + " " + x]), k);
    html += `<div class="card">${pend.length ? pend.map(row).join("") : `<div class="empty">Nada na lista. Toque no + ou fale "quero assistir Duna".</div>`}</div>`;
    if (done.length) html += `<h2>Já vi / já li</h2><div class="card">${done.slice(0, 20).map(row).join("")}</div>`;
    return { title: "Pra ver e ler", sub: "Filmes, séries e livros", html, fab: () => watchForm() };
  },

  // ---------- DIÁRIO ----------
  diario() {
    const t = today();
    const days = Object.keys({ ...S.journal, ...S.mood }).filter((d) => d !== t).sort().reverse().slice(0, 30);
    const last14 = Array.from({ length: 14 }, (_, i) => addDays(t, i - 13));
    let html = `<div class="card"><div class="t">Humor nas últimas 2 semanas</div><div class="dots">${last14.map((d) => `<div class="dot" style="display:grid;place-items:center;font-size:14px;background:${S.mood[d] != null ? "var(--gold-soft)" : "var(--line)"}">${S.mood[d] != null ? MOODS[S.mood[d]] : ""}</div>`).join("")}</div></div>
      ${HOOK.diario?.(t) || ""}
      <h2>Hoje</h2>
      <button class="btn" data-act="diaryVoice" style="width:100%;margin-bottom:10px;padding:13px">🎤 Falar como foi o dia</button>
      <form class="card" data-form="journal">
        <div class="moods">${MOODS.map((e, i) => `<button type="button" class="${S.mood[t] === i ? "on" : ""}" data-act="mood" data-id="${i}">${e}</button>`).join("")}</div>
        <textarea class="field" name="text" placeholder="Como foi seu dia? Pelo que você é grato?" style="margin-top:10px;min-height:110px">${esc(S.journal[t] || "")}</textarea>
        <button class="btn" style="width:100%;margin-top:10px">Salvar</button>
      </form>`;
    if (days.length) html += `<h2>Dias anteriores</h2>` + days.map((d) => `<div class="card"><div class="row"><span style="font-size:22px">${S.mood[d] != null ? MOODS[S.mood[d]] : "📝"}</span><div class="grow"><div class="t">${WD[dow(d)]}, ${fmtD(d)}</div>${S.journal[d] ? `<div class="s" style="white-space:pre-wrap">${esc(S.journal[d])}</div>` : ""}</div></div></div>`).join("");
    return { title: "Diário", sub: "Humor e anotações do dia", html };
  },

  // ---------- AJUSTES ----------
  config() {
    const r = S.rem;
    const notif = "Notification" in window ? Notification.permission : "indisponível";
    const html = `
      <div class="card">
        <div class="row" data-act="settings"><div class="grow"><div class="t">Seu nome</div><div class="s">${esc(S.name) || "Não definido"}</div></div><span class="s">›</span></div>
        <div class="row" data-act="budget"><div class="grow"><div class="t">Orçamento mensal</div><div class="s">${S.budget > 0 ? brl(S.budget) : "Usar receitas do mês"}</div></div><span class="s">›</span></div>
        <div class="row" data-act="settings"><div class="grow"><div class="t">Meta de água</div><div class="s">${S.waterGoal} copos por dia</div></div><span class="s">›</span></div>
      </div>
      <h2>Lembretes</h2>
      <div class="card">
        <div class="row" data-act="remSettings"><div class="grow"><div class="t">Horários</div><div class="s">${r.waterEvery ? `Água de ${r.waterEvery} em ${r.waterEvery}h (${r.waterFrom}h–${r.waterTo}h)` : "Água: desligado"} · Hábitos às ${r.habitTime || "—"}</div></div><span class="s">›</span></div>
        <div class="row"><div class="grow"><div class="t">Lembretes no calendário</div><div class="s">Funciona mesmo com o app fechado: água, hábitos, contas (1 dia antes) e compromissos. Gere de novo quando mudar algo.</div></div></div>
        <button class="btn" style="width:100%;margin-top:10px" data-act="ics">📅 Colocar lembretes no calendário</button>
        <div class="row"><div class="grow"><div class="t">Avisos do app</div><div class="s">${notif === "granted" ? "Ativados ✓ — avisa 15 min antes dos compromissos enquanto o app estiver aberto" : notif === "denied" ? "Bloqueados nas configurações do celular" : notif === "indisponível" ? "Instale o app na tela inicial pra ativar" : "Avisa 15 min antes dos compromissos"}</div></div>${notif === "default" ? `<button class="btn sm" data-act="notifOn">Ativar</button>` : ""}</div>
      </div>
      <h2>Segurança</h2>
      <div class="card">
        <div class="row" data-act="${S.pinHash ? "removePin" : "setPin"}"><div class="grow"><div class="t">Senha do app</div><div class="s">${S.pinHash ? "Ativada 🔒 — toque para remover" : "Pedir senha ao abrir"}</div></div><span class="s">›</span></div>
        ${S.pinHash ? `<div class="row" data-act="setPin"><div class="grow"><div class="t">Trocar senha</div></div><span class="s">›</span></div>
        <div class="row" data-act="bioToggle" id="bioRow" hidden><div class="grow"><div class="t">Face ID / digital</div><div class="s">${S.bio ? "Ativado ✓ — toque para desligar" : "Desbloquear sem digitar a senha"}</div></div><span class="s">›</span></div>` : ""}
      </div>
      <h2>Seus dados</h2>
      <div class="card">
        <div class="s" style="margin-bottom:10px">Tudo fica guardado só neste celular. Faça um backup de vez em quando — se trocar de aparelho, é só importar.</div>
        <div class="row" style="gap:8px"><button class="btn grow" data-act="export">Baixar backup</button><button class="btn ghost grow" data-act="import">Importar</button></div>
      </div>
      <div class="card"><button class="btn danger" style="width:100%" data-act="reset">Apagar tudo</button></div>
      <div class="s center" style="margin-top:16px">Rumo · feito pra você</div>`;
    setTimeout(async () => { if (S.pinHash && $("bioRow") && (await bioAvailable())) $("bioRow").hidden = false; });
    return { title: "Ajustes", html };
  },
};

// ================= Formulários (folha de baixo) =================
function openForm({ title, fields, values = {}, onSave, onDelete, saveLabel = "Salvar" }) {
  const f = $("sheet");
  f.innerHTML = `<h3>${esc(title)}</h3>` + fields.map((x) => {
    const v = values[x.name] ?? x.value ?? "";
    let input;
    if (x.type === "select") input = `<select name="${x.name}">${x.options.map((o) => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
    else if (x.type === "seg") input = `<div class="seg" data-seg="${x.name}">${x.options.map(([k, l]) => `<button type="button" data-v="${k}" class="${k === v ? "on" : ""}">${l}</button>`).join("")}</div><input type="hidden" name="${x.name}" value="${esc(v)}">`;
    else if (x.type === "days") { const arr = String(v).split(",").filter((s) => s !== "" && !isNaN(s)).map(Number); const all = String(v) === ""; input = `<div class="days" data-days="${x.name}">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button type="button" data-v="${i}" class="${all || arr.includes(i) ? "on" : ""}">${WD[i]}</button>`).join("")}</div><input type="hidden" name="${x.name}" value="${all ? "0,1,2,3,4,5,6" : arr.join(",")}">`; }
    else if (x.type === "textarea") input = `<textarea name="${x.name}" placeholder="${esc(x.ph || "")}">${esc(v)}</textarea>`;
    else {
      const numeric = x.type === "money" || x.type === "num";
      const type = x.type === "pin" ? "password" : numeric ? "text" : x.type || "text";
      const im = numeric ? 'inputmode="decimal"' : x.type === "pin" ? 'inputmode="numeric" pattern="[0-9]*" maxlength="6"' : "";
      input = `<input name="${x.name}" type="${type}" ${im} value="${esc(v)}" placeholder="${esc(x.ph || "")}" ${x.req ? "required" : ""} autocomplete="off" ${x.list ? `list="dl-${x.name}"` : ""}>`;
      if (x.list) input += `<datalist id="dl-${x.name}">${x.list.map((o) => `<option value="${esc(o)}">`).join("")}</datalist>`;
    }
    return `<label>${esc(x.label)}</label>${input}`;
  }).join("") + `<div class="acts">${onDelete ? `<button type="button" class="btn danger" id="fDel">Apagar</button>` : ""}<button type="button" class="btn ghost" id="fCancel">Cancelar</button><button class="btn" id="fSave">${saveLabel}</button></div>`;
  f.querySelectorAll("[data-seg]").forEach((sg) => sg.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    sg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    f.elements[sg.dataset.seg].value = b.dataset.v;
    sg.dispatchEvent(new Event("segchange", { bubbles: true }));
  }));
  f.querySelectorAll("[data-days]").forEach((dd) => dd.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    b.classList.toggle("on");
    f.elements[dd.dataset.days].value = [...dd.querySelectorAll("button.on")].map((x) => x.dataset.v).join(",");
  }));
  f.onsubmit = (e) => {
    e.preventDefault();
    const data = {};
    fields.forEach((x) => {
      const v = f.elements[x.name].value.trim();
      if (x.type === "money" || x.type === "num") data[x.name] = num(v);
      else if (x.type === "days") { const a = v.split(",").filter(Boolean).map(Number); data[x.name] = x.raw ? a : a.length === 0 || a.length === 7 ? null : a; }
      else data[x.name] = v;
    });
    if (onSave(data) !== false) { $("dlg").close(); save(); }
  };
  $("fCancel").onclick = () => $("dlg").close();
  if (onDelete) $("fDel").onclick = () => { if (confirm("Apagar mesmo?")) { onDelete(); $("dlg").close(); save("Apagado"); } };
  if (!$("dlg").open) $("dlg").showModal();
  const first = f.querySelector("input:not([type=hidden]),textarea");
  if (first && !values[fields[0].name]) setTimeout(() => first.focus(), 60);
  return f;
}
$("dlg").addEventListener("click", (e) => { if (e.target === $("dlg")) $("dlg").close(); });

const CAT_OUT = ["Mercado", "Alimentação", "Casa", "Transporte", "Saúde", "Lazer", "Compras", "Educação", "Contas", "Outros"];
const CAT_IN = ["Salário", "Extra", "Vendas", "Outros"];
const money2 = (v) => (v ? String(v).replace(".", ",") : "");
function txForm(tx) {
  const type = tx?.type || "out";
  const cur = (sub.finM || mKey()) === mKey();
  const form = openForm({
    title: tx ? "Editar lançamento" : "Novo lançamento",
    values: tx ? { ...tx, val: money2(tx.val) } : { type, date: cur ? today() : `${sub.finM}-01` },
    fields: [
      { name: "type", label: "Tipo", type: "seg", options: [["out", "Despesa"], ["in", "Receita"]], value: type },
      { name: "val", label: "Valor (R$)", type: "money", ph: "0,00", req: true },
      { name: "desc", label: "Descrição", ph: "Ex.: Almoço" },
      { name: "cat", label: "Categoria", type: "select", options: type === "in" ? CAT_IN : CAT_OUT },
      { name: "date", label: "Data", type: "date" },
    ],
    onSave: (d) => {
      if (d.val <= 0) { toast("Coloque um valor"); return false; }
      if (!d.date) d.date = today();
      if (!d.cat) d.cat = "Outros";
      if (tx) Object.assign(tx, d); else S.tx.push({ id: uid(), ts: Date.now(), ...d });
    },
    onDelete: tx ? () => { S.tx = S.tx.filter((x) => x !== tx); if (tx.billId) { const b = S.bills.find((x) => x.id === tx.billId); if (b?.paid) delete b.paid[mKey(tx.date)]; } } : null,
  });
  form.addEventListener("segchange", () => {
    const inc = form.elements.type.value === "in";
    form.elements.cat.innerHTML = (inc ? CAT_IN : CAT_OUT).map((o) => `<option>${o}</option>`).join("");
  });
}
function billForm(b) {
  openForm({
    title: b ? "Editar conta" : "Nova conta fixa",
    values: b ? { ...b, val: money2(b.val), day: String(b.day) } : {},
    fields: [
      { name: "desc", label: "Conta", ph: "Ex.: Aluguel, Luz, Internet", req: true },
      { name: "val", label: "Valor (R$)", type: "money", ph: "0,00", req: true },
      { name: "day", label: "Vence todo dia", type: "num", ph: "10", req: true },
    ],
    onSave: (d) => {
      d.day = Math.min(31, Math.max(1, Math.round(d.day) || 1));
      if (b) Object.assign(b, d); else S.bills.push({ id: uid(), paid: {}, ...d });
    },
    onDelete: b ? () => { S.bills = S.bills.filter((x) => x !== b); } : null,
  });
}
function jarForm(j) {
  openForm({
    title: j ? "Editar cofrinho" : "Novo cofrinho",
    values: j ? { name: j.name, target: money2(j.target) } : {},
    fields: [
      { name: "name", label: "Pra quê?", ph: "Ex.: Viagem, Reserva de emergência", req: true },
      { name: "target", label: "Quanto quer juntar? (opcional)", type: "money", ph: "Ex.: 3000" },
    ],
    onSave: (d) => { if (j) Object.assign(j, d); else S.jars.push({ id: uid(), saved: 0, ...d }); },
    onDelete: j ? () => { S.jars = S.jars.filter((x) => x !== j); } : null,
  });
}
function habitForm(h) {
  openForm({
    title: h ? "Editar hábito" : "Novo hábito",
    values: h ? { name: h.name, days: (h.days || []).join(",") } : {},
    fields: [
      { name: "name", label: "Hábito", ph: "Ex.: Meditar 5 minutos", req: true },
      { name: "days", label: "Em quais dias?", type: "days" },
    ],
    onSave: (d) => { if (h) Object.assign(h, d); else S.habits.push({ id: uid(), done: {}, ...d }); },
    onDelete: h ? () => { S.habits = S.habits.filter((x) => x !== h); } : null,
  });
}
function exForm(e) {
  const groups = [...new Set(S.gym.map((x) => x.group || "Geral"))];
  openForm({
    title: e ? "Editar exercício" : "Novo exercício",
    values: e || { group: sub.gym || groups[0] || "Treino A" },
    fields: [
      { name: "name", label: "Exercício", ph: "Ex.: Supino reto", req: true },
      { name: "group", label: "Treino (ex.: Treino A, Peito, Perna)", ph: "Treino A" },
    ],
    onSave: (d) => {
      d.group = d.group || "Geral";
      if (e) Object.assign(e, d); else S.gym.push({ id: uid(), logs: [], ...d });
      sub.gym = d.group;
    },
    onDelete: e ? () => { S.gym = S.gym.filter((x) => x !== e); } : null,
  });
}
function logForm(e) {
  const t = today(), cur = e.logs.find((l) => l.date === t), last = lastLog(e);
  const base = cur || last || { sets: 3, reps: 10, kg: 0 };
  openForm({
    title: e.name, saveLabel: "Registrar",
    values: { sets: String(base.sets), reps: String(base.reps), kg: kg(base.kg) },
    fields: [
      { name: "sets", label: "Séries", type: "num" },
      { name: "reps", label: "Repetições", type: "num" },
      { name: "kg", label: `Carga (kg)${last ? ` — última vez: ${kg(last.kg)} kg` : ""}`, type: "num" },
    ],
    onSave: (d) => { e.logs = e.logs.filter((l) => l.date !== t); e.logs.push({ date: t, ...d }); },
    onDelete: cur ? () => { e.logs = e.logs.filter((l) => l.date !== t); } : null,
  });
}
function bodyForm(b) {
  const last = [...S.body].sort((x, y) => y.date.localeCompare(x.date))[0];
  openForm({
    title: b ? "Editar registro" : "Peso e medidas",
    values: b ? { date: b.date, weight: kg(b.weight || 0), waist: b.waist ? kg(b.waist) : "", hip: b.hip ? kg(b.hip) : "", arm: b.arm ? kg(b.arm) : "" } : { date: today() },
    fields: [
      { name: "date", label: "Data", type: "date" },
      { name: "weight", label: `Peso (kg)${last && !b ? ` — último: ${kg(last.weight)}` : ""}`, type: "num", ph: "Ex.: 78,5" },
      { name: "waist", label: "Cintura (cm, opcional)", type: "num" },
      { name: "hip", label: "Quadril (cm, opcional)", type: "num" },
      { name: "arm", label: "Braço (cm, opcional)", type: "num" },
    ],
    onSave: (d) => {
      if (!d.weight && !d.waist && !d.hip && !d.arm) { toast("Preencha pelo menos um campo"); return false; }
      d.date ||= today();
      if (b) Object.assign(b, d); else { S.body = S.body.filter((x) => x.date !== d.date); S.body.push({ id: uid(), ...d }); }
    },
    onDelete: b ? () => { S.body = S.body.filter((x) => x !== b); } : null,
  });
}
function goalForm(g) {
  openForm({
    title: g ? "Editar meta" : "Nova meta", values: g || {},
    fields: [
      { name: "name", label: "Meta", ph: "Ex.: Juntar R$ 5.000", req: true },
      { name: "deadline", label: "Prazo (opcional)", type: "date" },
      ...(g ? [] : [{ name: "steps", label: "Plano de ação (um passo por linha)", type: "textarea", ph: "Abrir conta poupança\nGuardar R$ 400 por mês\nCortar 1 assinatura" }]),
    ],
    onSave: (d) => {
      if (g) { g.name = d.name; g.deadline = d.deadline; return; }
      S.goals.push({ id: uid(), name: d.name, deadline: d.deadline, steps: (d.steps || "").split("\n").map((s) => s.trim()).filter(Boolean).map((text) => ({ id: uid(), text, done: false })) });
    },
    onDelete: g ? () => { S.goals = S.goals.filter((x) => x !== g); } : null,
  });
}
function choreForm(c) {
  const rooms = [...new Set(S.chores.map((x) => x.room).filter(Boolean))];
  openForm({
    title: c ? "Editar afazer" : "Novo afazer", values: c || { freq: "semanal", room: rooms[0] || "" },
    fields: [
      { name: "text", label: "O que fazer", ph: "Ex.: Limpar o banheiro", req: true },
      { name: "room", label: "Cômodo", ph: "Ex.: Cozinha, Banheiro, Quarto" },
      { name: "freq", label: "Repetir", type: "select", options: ["diária", "semanal", "mensal", "única"] },
    ],
    onSave: (d) => { if (c) Object.assign(c, d); else S.chores.push({ id: uid(), last: null, ...d }); },
    onDelete: c ? () => { S.chores = S.chores.filter((x) => x !== c); } : null,
  });
}
function courseForm(c) {
  openForm({
    title: c ? "Editar curso" : "Novo curso / livro", values: c ? { name: c.name, total: c.total ? String(c.total) : "" } : {},
    fields: [
      { name: "name", label: "Nome", ph: "Ex.: Inglês, Curso de Excel", req: true },
      { name: "total", label: "Total de aulas/capítulos (opcional)", type: "num" },
    ],
    onSave: (d) => { d.total = Math.max(0, Math.round(d.total)); if (c) Object.assign(c, d); else S.courses.push({ id: uid(), done: 0, notes: [], log: [], ...d }); },
    onDelete: c ? () => { S.courses = S.courses.filter((x) => x !== c); } : null,
  });
}
function ensureClient(name) {
  const n = name.trim(); if (!n) return;
  if (!S.clients.some((c) => norm(c.name) === norm(n))) S.clients.push({ id: uid(), name: n, phone: "", notes: "" });
}
function eventForm(ev, date, preset = {}) {
  const kind = ev ? kindOf(ev) : preset.kind || "Compromisso";
  const form = openForm({
    title: ev ? "Editar" : "Novo na agenda",
    values: ev ? { ...ev, kind } : { date: date || today(), kind, ...preset },
    fields: [
      { name: "kind", label: "Tipo", type: "seg", options: [["Compromisso", "📅 Compromisso"], ["Cliente", "👤 Cliente"], ["Lembrete", "🔔 Lembrete"]], value: kind },
      { name: "client", label: "Nome do cliente", ph: "Ex.: Maria Souza", list: S.clients.map((c) => c.name) },
      { name: "title", label: "O quê?", ph: "Ex.: Dentista, Corte de cabelo, Pagar boleto" },
      { name: "date", label: "Dia", type: "date", req: true },
      { name: "time", label: "Horário (opcional)", type: "time" },
      { name: "notes", label: "Observação (opcional)", ph: "Ex.: Levar exames, valor R$ 80" },
    ],
    onSave: (d) => {
      if (d.kind !== "Cliente") d.client = "";
      if (!d.title && d.kind === "Cliente" && d.client) d.title = "Atendimento";
      if (!d.title) { toast("Escreva o que é"); return false; }
      if (d.kind === "Cliente" && !d.client) { toast("Coloque o nome do cliente"); return false; }
      if (!d.date) d.date = today();
      if (d.client) ensureClient(d.client);
      if (ev) Object.assign(ev, d); else S.events.push({ id: uid(), ...d });
      sub.calD = d.date; sub.calM = mKey(d.date);
    },
    onDelete: ev ? () => { S.events = S.events.filter((x) => x !== ev); } : null,
  });
  const sync = () => { const isC = form.elements.kind.value === "Cliente"; const el = form.elements.client; el.hidden = !isC; el.previousElementSibling.hidden = !isC; };
  form.addEventListener("segchange", sync); sync();
}
function clientForm(c) {
  openForm({
    title: c ? "Editar cliente" : "Novo cliente", values: c || {},
    fields: [
      { name: "name", label: "Nome", ph: "Ex.: Maria Souza", req: true },
      { name: "phone", label: "Telefone / WhatsApp", type: "tel", ph: "(11) 91234-5678" },
      { name: "birthday", label: "Aniversário (opcional)", type: "date" },
      { name: "notes", label: "Anotações", type: "textarea", ph: "Ex.: prefere de manhã, alergia a…" },
    ],
    onSave: (d) => {
      if (c) {
        const old = norm(c.name);
        S.events.forEach((e) => { if (e.client && norm(e.client) === old) e.client = d.name; });
        Object.assign(c, d);
      } else {
        if (S.clients.some((x) => norm(x.name) === norm(d.name))) { toast("Já existe um cliente com esse nome"); return false; }
        S.clients.push({ id: uid(), ...d });
      }
    },
    onDelete: c ? () => { S.clients = S.clients.filter((x) => x !== c); view = "agenda"; } : null,
  });
}
function watchForm(w) {
  openForm({
    title: w ? "Editar" : "Adicionar à lista",
    values: w ? { ...w, rating: w.rating ? String(w.rating) : "" } : { kind: sub.watch && sub.watch !== "Todos" ? sub.watch : "Filme" },
    fields: [
      { name: "title", label: "Nome", ph: "Ex.: Duna", req: true },
      { name: "kind", label: "Tipo", type: "select", options: ["Filme", "Série", "Livro", "Outro"] },
      { name: "note", label: "Anotação (opcional)", ph: "Ex.: indicação da Ana, Netflix" },
      ...(w?.done ? [{ name: "rating", label: "Nota (1 a 5)", type: "num" }] : []),
    ],
    onSave: (d) => {
      if (d.rating !== undefined) d.rating = Math.min(5, Math.max(0, Math.round(d.rating)));
      if (w) Object.assign(w, d); else S.watch.push({ id: uid(), done: false, ...d });
    },
    onDelete: w ? () => { S.watch = S.watch.filter((x) => x !== w); } : null,
  });
}
const textForm = (title, label, ph, cb) => openForm({ title, fields: [{ name: "text", label, ph, req: true }], onSave: (d) => cb(d.text) });

// ================= Ações =================
const find = (arr, id) => S[arr].find((x) => x.id === id);
function payBill(b, m = mKey()) {
  b.paid ||= {};
  if (b.paid[m]) return false;
  b.paid[m] = true;
  const date = m === mKey() ? today() : `${m}-${pad(Math.min(b.day, dimOf(m)))}`;
  S.tx.push({ id: uid(), ts: Date.now(), type: "out", val: b.val, desc: b.desc, cat: "Contas", date, billId: b.id });
  return true;
}
const ACTS = {
  go: (id) => { view = id; window.scrollTo(0, 0); render(); },
  sub: (id, el) => { sub[id] = el.dataset.v; render(); },
  shopList: () => { sub.casa = "mercado"; ACTS.go("casa"); },
  habToggle: (id, el) => { const h = find("habits", id), d = el.dataset.day; if (h.done[d]) delete h.done[d]; else h.done[d] = true; save(); },
  editHabit: (id) => habitForm(find("habits", id)),
  water: (id) => { const t = today(); S.water[t] = Math.max(0, (S.water[t] || 0) + Number(id)); save(S.water[t] === S.waterGoal && id === "1" ? "Meta de água batida! 💧" : null); },
  mood: (id) => { const t = today(), v = Number(id); if (S.mood[t] === v) delete S.mood[t]; else S.mood[t] = v; save(); },
  finM: (id) => { const m = mShift(sub.finM || mKey(), Number(id)); sub.finM = m > mKey() ? mKey() : m; render(); },
  pickMonth: (id) => { sub.finM = id; sub.fin = "mes"; render(); window.scrollTo(0, 0); },
  editTx: (id) => txForm(find("tx", id)),
  editBill: (id) => billForm(find("bills", id)),
  billToggle: (id, el) => {
    const b = find("bills", id), m = el.dataset.m || mKey();
    if (b.paid?.[m]) { delete b.paid[m]; S.tx = S.tx.filter((x) => !(x.billId === b.id && x.date.startsWith(m))); save(); }
    else { payBill(b, m); save("Conta paga ✓"); }
  },
  editJar: (id) => jarForm(find("jars", id)),
  jarMove: (id, el) => {
    const j = find("jars", id), sign = Number(el.dataset.v);
    openForm({
      title: sign > 0 ? `Guardar em ${j.name}` : `Tirar de ${j.name}`, saveLabel: sign > 0 ? "Guardar" : "Tirar",
      fields: [{ name: "val", label: "Valor (R$)", type: "money", ph: "0,00", req: true }],
      onSave: (d) => {
        if (d.val <= 0) return false;
        j.saved = Math.max(0, Math.round((j.saved + sign * d.val) * 100) / 100);
        if (sign > 0 && j.target && j.saved >= j.target) setTimeout(() => toast(`🎉 Você completou o cofrinho ${j.name}!`), 100);
      },
    });
  },
  budget: () => openForm({
    title: "Orçamento mensal", values: { budget: money2(S.budget) },
    fields: [{ name: "budget", label: "Quanto você quer gastar por mês? (deixe vazio para usar suas receitas)", type: "money", ph: "Ex.: 3000" }],
    onSave: (d) => { S.budget = Math.max(0, d.budget); },
  }),
  editEx: (id) => exForm(find("gym", id)),
  logEx: (id) => logForm(find("gym", id)),
  editBody: (id) => bodyForm(find("body", id)),
  editGoal: (id) => goalForm(find("goals", id)),
  stepToggle: (id, el) => { const g = find("goals", id), s = g.steps.find((x) => x.id === el.dataset.step); s.done = !s.done; s.doneAt = s.done ? today() : null; save(s.done ? "Boa! Um passo mais perto 💪" : null); },
  delStep: (id, el) => { const g = find("goals", id); g.steps = g.steps.filter((x) => x.id !== el.dataset.step); save(); },
  addStep: (id) => textForm("Novo passo", "Passo do plano", "Ex.: Pesquisar preços", (t) => find("goals", id).steps.push({ id: uid(), text: t, done: false })),
  choreToggle: (id) => { const c = find("chores", id); if (choreDone(c)) c.last = c.prev ?? null; else { c.prev = c.last; c.last = today(); } save(); },
  editChore: (id) => choreForm(find("chores", id)),
  shopToggle: (id) => { const x = find("shop", id); x.done = !x.done; save(); },
  delShop: (id) => { S.shop = S.shop.filter((x) => x.id !== id); save(); },
  clearShop: () => { S.shop = S.shop.filter((x) => !x.done); save("Lista limpa"); },
  editCourse: (id) => courseForm(find("courses", id)),
  lesson: (id, el) => {
    const c = find("courses", id), v = Number(el.dataset.v);
    c.log ||= [];
    if (v > 0) c.log.push(today()); else { const i = c.log.lastIndexOf(today()); if (i >= 0) c.log.splice(i, 1); }
    c.done = Math.max(0, c.done + v);
    save(c.total && c.done === c.total && v > 0 ? "Curso concluído! 🎓" : null);
  },
  addNote: (id) => textForm("O que aprendi", "Aprendizado", "Ex.: Fórmula PROCV", (t) => find("courses", id).notes.push({ date: today(), text: t })),
  calDay: (id) => { sub.calD = id; sub.calM = mKey(id); render(); },
  calM: (id) => { sub.calM = mShift(sub.calM || mKey(sub.calD || today()), Number(id)); render(); },
  editEvent: (id) => eventForm(find("events", id)),
  openClient: (id) => { sub.clientId = id; view = "cliente"; window.scrollTo(0, 0); render(); },
  editClient: (id) => clientForm(find("clients", id)),
  newClientEvent: (id) => eventForm(null, today(), { kind: "Cliente", client: find("clients", id).name }),
  diaryVoice: () => diaryVoice(),
  watchToggle: (id) => { const x = find("watch", id); x.done = !x.done; x.doneAt = x.done ? today() : null; save(x.done ? "Marcado como visto ✓" : null); },
  editWatch: (id) => watchForm(find("watch", id)),
  settings: () => openForm({
    title: "Ajustes", values: { name: S.name, waterGoal: String(S.waterGoal) },
    fields: [{ name: "name", label: "Seu nome", ph: "Como quer ser chamado?" }, { name: "waterGoal", label: "Meta de copos de água por dia", type: "num" }],
    onSave: (d) => { S.name = d.name; S.waterGoal = Math.min(20, Math.max(1, Math.round(d.waterGoal) || 8)); },
  }),
  remSettings: () => openForm({
    title: "Horários dos lembretes",
    values: { waterEvery: String(S.rem.waterEvery), waterFrom: String(S.rem.waterFrom), waterTo: String(S.rem.waterTo), habitTime: S.rem.habitTime },
    fields: [
      { name: "waterEvery", label: "Lembrar de beber água a cada quantas horas? (0 = desligado)", type: "num" },
      { name: "waterFrom", label: "Começando às (hora)", type: "num" },
      { name: "waterTo", label: "Até às (hora)", type: "num" },
      { name: "habitTime", label: "Horário para lembrar dos hábitos (vazio = desligado)", type: "time" },
    ],
    onSave: (d) => {
      S.rem = { waterEvery: Math.min(12, Math.max(0, Math.round(d.waterEvery))), waterFrom: Math.min(23, Math.max(0, Math.round(d.waterFrom))), waterTo: Math.min(23, Math.max(0, Math.round(d.waterTo))), habitTime: d.habitTime };
      setTimeout(() => toast("Salvo. Toque em “Colocar lembretes no calendário” pra atualizar"), 100);
    },
  }),
  ics: () => exportIcs(),
  notifOn: async () => {
    try { const p = await Notification.requestPermission(); render(); toast(p === "granted" ? "Avisos ativados ✓" : "Avisos não foram permitidos"); } catch { toast("Este celular não permite avisos pelo app"); }
  },
  setPin: () => setPin(),
  removePin: () => { if (confirm("Tirar a senha do app?")) { S.pinHash = S.pinSalt = S.bio = null; save("Senha removida"); } },
  bioToggle: () => (S.bio ? (S.bio = null, save("Face ID / digital desligado")) : enableBio()),
  export: () => shareFile(`rumo-backup-${today()}.json`, JSON.stringify(S, null, 2), "application/json", true),
  import: () => $("importFile").click(),
  reset: () => { if (confirm("Apagar TODOS os dados deste celular? Isso não tem volta.")) { S = seed(); save("Tudo apagado"); } },
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.closest("dialog") || el.closest("#lock")) return;
  if (el.disabled) return;
  e.stopPropagation();
  ACTS[el.dataset.act]?.(el.dataset.id, el);
});
document.addEventListener("submit", (e) => {
  const f = e.target.dataset.form;
  if (!f) return;
  e.preventDefault();
  if (f === "shop") {
    const v = e.target.elements.novo.value.trim();
    if (v) { splitItems(v).forEach((text) => S.shop.push({ id: uid(), text, done: false })); save(); setTimeout(() => document.querySelector('[data-form="shop"] input')?.focus(), 0); }
  } else if (f === "journal") {
    const v = e.target.elements.text.value.trim(), t = today();
    if (v) S.journal[t] = v; else delete S.journal[t];
    save("Anotação salva");
  }
});
document.addEventListener("input", (e) => {
  const k = e.target.dataset?.input;
  if (!k) return;
  sub[k] = e.target.value;
  const pos = e.target.selectionStart;
  render();
  const el = document.querySelector(`[data-input="${k}"]`);
  if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch {} }
});
$("importFile").addEventListener("change", async (e) => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (typeof data !== "object" || !Array.isArray(data.habits)) throw 0;
    if (!confirm("Substituir os dados deste celular pelo backup?")) return;
    const b = blank(); S = Object.assign(b, data, { rem: Object.assign(b.rem, data.rem) }); save("Backup importado ✓");
  } catch { toast("Esse arquivo não é um backup do Rumo"); }
  e.target.value = "";
});
let tt;
function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2600); }
async function shareFile(name, text, type, preferShare) {
  const file = new File([text], name, { type });
  if (preferShare && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ================= Comandos por voz / texto =================
const norm = (s) => s.split("").map((c) => { const x = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); return x.length === 1 ? x : c; }).join("");
const NUMW = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };
const WEEK = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const MONTHS_N = MONTHS.map(norm);
const MONEY = /(?:r\$\s*)?\b(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\b(?:\s*(?:reais|real|conto|contos|pila))?/;
function mk(text) { const o = text.replace(/\s+/g, " ").trim(); return { o, n: norm(o) }; }
function take(st, re) {
  const m = re.exec(st.n); if (!m) return null;
  const a = m.index, b = a + m[0].length, sp = " ".repeat(b - a);
  m.orig = st.o.slice(a, b);
  st.n = st.n.slice(0, a) + sp + st.n.slice(b); st.o = st.o.slice(0, a) + sp + st.o.slice(b);
  return m;
}
function rest(st) {
  let s = st.o.replace(/[.!?]+$/, "").replace(/\s+/g, " ").trim();
  for (let i = 0; i < 4; i++) s = s.replace(/^(?:o|a|os|as|um|uma|de|do|da|dos|das|no|na|nos|nas|em|com|pra|pro|para|que|e|meu|minha)\s+/i, "").replace(/\s+(?:de|do|da|no|na|em|com|pra|para|e|o|a|as|os)$/i, "").replace(/^[,\s]+|[,\s]+$/g, "");
  return s ? s[0].toUpperCase() + s.slice(1) : "";
}
const splitItems = (s) => s.split(/\s*,\s*|\s+e\s+/i).map((x) => x.trim().replace(/^[a-zà-ú]/, (c) => c.toUpperCase())).filter(Boolean);
function guessCat(n) {
  const C = [
    ["Mercado", /mercado|feira|acougue|padaria|hortifruti|atacad/],
    ["Alimentação", /almoc|janta|lanche|ifood|restaurante|pizza|cafe|hamburguer|comida|marmita|sorvete|acai/],
    ["Transporte", /uber|\b99\b|gasolina|combustivel|onibus|metro|estacionamento|passagem|pedagio|carro|moto/],
    ["Saúde", /farmacia|remedio|medic|consulta|dentista|exame|academia|plano de saude/],
    ["Casa", /aluguel|\bluz\b|energia|internet|condominio|\bgas\b|conta de agua|limpeza|movel/],
    ["Lazer", /cinema|\bbar\b|show|netflix|spotify|viagem|cerveja|festa|jogo|streaming/],
    ["Compras", /roupa|tenis|loja|shopping|presente|amazon|shopee|mercado livre|celular/],
    ["Educação", /curso|livro|faculdade|escola|apostila/],
  ];
  return (C.find(([, re]) => re.test(n)) || ["Outros"])[0];
}
function takeDate(st) {
  const t = today();
  let m;
  if (take(st, /\bdepois de amanha\b/)) return addDays(t, 2);
  if (take(st, /\bamanha\b/)) return addDays(t, 1);
  if (take(st, /\bhoje\b/)) return t;
  if (take(st, /\bontem\b/)) return addDays(t, -1);
  if ((m = take(st, /\b(?:(?:na|no|nesta|neste|nessa|nesse|essa|esse|proxima|proximo)\s+)*(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:[- ]feira)?(?:\s+que vem)?\b/))) {
    let diff = (WEEK[m[1]] - dow(t) + 7) % 7; if (diff === 0) diff = 7;
    return addDays(t, diff);
  }
  if ((m = take(st, /\b(?:dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) {
    let y = m[3] ? +m[3] : new Date().getFullYear(); if (y < 100) y += 2000;
    let d = `${y}-${pad(+m[2])}-${pad(+m[1])}`;
    if (!m[3] && d < t) d = `${y + 1}${d.slice(4)}`;
    return +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31 ? d : null;
  }
  if ((m = take(st, new RegExp(`\\bdia\\s+(\\d{1,2})(?:\\s+de\\s+(${MONTHS_N.join("|")}))?\\b`)))) {
    const day = +m[1]; if (day < 1 || day > 31) return null;
    const now = new Date();
    let y = now.getFullYear(), mo = m[2] ? MONTHS_N.indexOf(m[2]) : now.getMonth();
    let d = `${y}-${pad(mo + 1)}-${pad(day)}`;
    if (d < t) { if (m[2]) y++; else { mo++; if (mo > 11) { mo = 0; y++; } } d = `${y}-${pad(mo + 1)}-${pad(day)}`; }
    return d;
  }
  return null;
}
function takeTime(st) {
  let m, h = null, mi = 0;
  if (take(st, /\b(?:ao?\s+|as\s+)?meio[- ]dia\b/)) { h = 12; }
  else if ((m = take(st, /\b(?:as|a|pelas?)?\s*(\d{1,2})\s*(?::|h)\s*(\d{2})\b/))) { h = +m[1]; mi = +m[2]; }
  else if ((m = take(st, /\b(?:as|a|pelas?)?\s*(\d{1,2})\s*(?:h|hs|horas?)\b/))) { h = +m[1]; }
  else if ((m = take(st, /\b(?:as|pelas?)\s+(\d{1,2})\b/))) { h = +m[1]; }
  if (h == null) return null;
  const p = take(st, /\b(?:da|de)\s+(manha|tarde|noite|madrugada)\b/);
  if (p && (p[1] === "tarde" || p[1] === "noite") && h < 12) h += 12;
  if (h > 23 || mi > 59) return null;
  return `${pad(h)}:${pad(mi)}`;
}
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const HASWHEN = /\b(amanha|depois de amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|dia \d|\d{1,2}\/\d{1,2}|\d{1,2}\s*h\b|\d{1,2}:\d{2}|as \d|cliente)/;
function detectMood(n) {
  const moods = [[0, /\b(triste|pessim[oa]|horrivel|muito mal|pra baixo|deprimid[oa]|chorei)\b/], [4, /\b(otim[oa]|feliz|incrivel|animad[oa]|maravilhos[oa]|muito bem|perfeito|excelente)\b/], [1, /\b(cansad[oa]|estressad[oa]|ansios[oa]|chatead[oa]|irritad[oa]|mal|ruim|dificil)\b/], [3, /\b(bem|tranquil[oa]|de boa|produtivo|legal|bom)\b/], [2, /\b(normal|ok|mais ou menos|neutro|corrido)\b/]];
  const f = moods.find(([, re]) => re.test(n));
  return f ? f[0] : null;
}
// Ditado genérico: escuta e chama onText(texto final). Devolve função para parar.
function dictate(btn, stateEl, onPartial, onFinal) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return false;
  btn.onclick = () => {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = "pt-BR"; rec.interimResults = true; rec.continuous = true;
    let done = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) done += (done ? " " : "") + e.results[i][0].transcript.trim();
        else interim += e.results[i][0].transcript;
      }
      onPartial(done, interim);
    };
    rec.onerror = (e) => { stateEl.textContent = e.error === "not-allowed" || e.error === "service-not-allowed" ? "Permita o microfone nas configurações do celular" : e.error === "no-speech" ? "Não ouvi nada, tente de novo" : "Não consegui ouvir, tente de novo"; };
    rec.onend = () => { btn.classList.remove("on"); rec = null; stateEl.textContent = "Toque no microfone pra falar mais"; onFinal(done); };
    try { rec.start(); btn.classList.add("on"); stateEl.textContent = "Ouvindo… toque de novo pra parar"; } catch { rec = null; stateEl.textContent = "Não consegui abrir o microfone"; }
  };
  return true;
}
function diaryVoice() {
  const t = today(), f = $("sheet");
  let mood = S.mood[t];
  const hasSR = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  f.innerHTML = `<h3>Como foi seu dia?</h3>
    <div class="moods" id="dMoods">${MOODS.map((e, i) => `<button type="button" class="${mood === i ? "on" : ""}" data-m="${i}">${e}</button>`).join("")}</div>
    ${hasSR ? `<button type="button" class="mic" id="dMic" aria-label="Falar">${MIC}</button><div class="s center" id="dState">Toque no microfone e conte como foi seu dia</div>` : `<div class="s" style="margin-top:8px">Dica: use o 🎤 do teclado do celular pra falar.</div>`}
    <textarea class="field" id="dText" style="margin-top:10px;min-height:130px" placeholder="Fale ou escreva: o que aconteceu, como se sentiu, pelo que é grato…">${esc(S.journal[t] || "")}</textarea>
    <div class="acts"><button type="button" class="btn ghost" id="fCancel">Cancelar</button><button class="btn">Salvar</button></div>`;
  const ta = $("dText");
  $("dMoods").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    mood = mood === +b.dataset.m ? null : +b.dataset.m;
    $("dMoods").querySelectorAll("button").forEach((x) => x.classList.toggle("on", +x.dataset.m === mood));
  };
  if (hasSR) {
    const base = () => ta.dataset.base ?? ta.value;
    dictate($("dMic"), $("dState"),
      (done, interim) => { if (ta.dataset.base == null) ta.dataset.base = ta.value; const b = ta.dataset.base; ta.value = (b ? b.replace(/\s*$/, " ") : "") + [done, interim].filter(Boolean).join(" "); },
      (done) => {
        if (done) {
          const b = base(); ta.value = (b ? b.replace(/\s*$/, " ") : "") + done[0].toUpperCase() + done.slice(1) + (/[.!?]$/.test(done) ? "" : ".");
          if (mood == null) { const m = detectMood(norm(done)); if (m != null) { mood = m; $("dMoods").querySelectorAll("button").forEach((x) => x.classList.toggle("on", +x.dataset.m === mood)); $("dState").textContent = `Pelo que você falou, marquei ${MOODS[m]} — pode trocar`; } }
        }
        delete ta.dataset.base;
      });
  }
  f.onsubmit = (e) => {
    e.preventDefault();
    const v = ta.value.trim();
    if (v) S.journal[t] = v; else delete S.journal[t];
    if (mood == null) delete S.mood[t]; else S.mood[t] = mood;
    $("dlg").close(); save("Seu dia foi salvo 📝");
  };
  $("fCancel").onclick = () => $("dlg").close();
  if (!$("dlg").open) $("dlg").showModal();
}

function runCmd(text) {
  const st = mk(text), n = st.n, t = today();
  if (!n.trim()) return null;
  for (const f of CMD_EXTRA) { const r = f(st, text); if (r) return r; }
  let m;

  // Lista de mercado
  if ((m = /^(?:(?:tenho que|preciso|vou)\s+)?(?:comprar|compra|acabou(?: o| a| os| as)?|falta(?:ndo)?|faltou)\s+(.+)$/.exec(n)) || (m = /^(?:adiciona(?:r)?|coloca(?:r)?|bota(?:r)?|poe|por|anota(?:r)?)?\s*(.+?)\s+na lista(?: de (?:mercado|compras))?$/.exec(n))) {
    const start = n.indexOf(m[1]);
    const items = splitItems(st.o.slice(start, start + m[1].length));
    if (items.length) { items.forEach((x) => S.shop.push({ id: uid(), text: x, done: false })); return `🛒 Na lista de mercado: ${items.join(", ")}`; }
  }
  // Pagar conta fixa
  if (/\bpaguei\b/.test(n)) {
    const b = S.bills.find((x) => norm(x.desc).split(/\s+/).filter((w) => w.length > 2).some((w) => new RegExp(`\\b${w}\\b`).test(n)));
    if (b && !MONEY.test(n.replace(/\b\d{1,2}\/\d{1,2}\b/, ""))) {
      if (!payBill(b)) return `✅ ${b.desc} já estava paga este mês`;
      return `✅ Conta paga: ${b.desc} (${brl(b.val)})`;
    }
  }
  // Receita
  if (/\b(recebi|ganhei|entrou|caiu|vendi|recebimento)\b/.test(n) && MONEY.test(n)) {
    const date = takeDate(st) || t;
    const cat = /salario/.test(n) ? "Salário" : /vend/.test(n) ? "Vendas" : "Extra";
    take(st, /\b(recebi|ganhei|entrou|caiu|vendi|recebimento)\b/);
    const v = num(take(st, MONEY)[1]);
    if (v > 0) { const desc = rest(st) || cat; S.tx.push({ id: uid(), ts: Date.now(), type: "in", val: v, desc, cat, date }); return `💰 Receita de ${brl(v)} (${desc})${date !== t ? " em " + fmtD(date) : ""}`; }
  }
  // Despesa
  if (/\b(gastei|paguei|comprei|gasto|torrei|almocei|jantei|lanchei|abasteci)\b/.test(n) && MONEY.test(n)) {
    const date = takeDate(st) || t;
    const cat = guessCat(n);
    take(st, /\b(?:eu\s+)?(gastei|paguei|comprei|gasto|torrei|abasteci)\b/);
    const v = num(take(st, MONEY)[1]);
    if (v > 0) { const desc = rest(st) || cat; S.tx.push({ id: uid(), ts: Date.now(), type: "out", val: v, desc, cat, date }); return `💸 Despesa de ${brl(v)} — ${desc} (${cat})${date !== t ? " em " + fmtD(date) : ""}`; }
  }
  // Água
  if ((m = /\b(\d+|um|uma|dois|duas|tres|quatro|cinco|seis)\s+copos?\b/.exec(n)) || (/\b(bebi|tomei)\b/.test(n) && /\bagua\b/.test(n))) {
    const q = m ? NUMW[m[1]] ?? +m[1] : 1;
    S.water[t] = (S.water[t] || 0) + q;
    return `💧 +${plural(q, "copo", "copos")} de água (${S.water[t]}/${S.waterGoal} hoje)`;
  }
  // Peso
  if ((m = /\b(?:pesei|peso|pesando)\b\D{0,15}(\d{2,3}(?:[.,]\d{1,2})?)/.exec(n))) {
    const w = num(m[1]);
    if (w > 20 && w < 400) { S.body = S.body.filter((x) => x.date !== t || (x.weight = w, false) || true); const ex = S.body.find((x) => x.date === t); if (ex) ex.weight = w; else S.body.push({ id: uid(), date: t, weight: w }); return `⚖️ Peso registrado: ${kg(w)} kg`; }
  }
  // Treino: "supino 3x10 com 40 kg"
  if ((m = /\b(\d{1,2})\s*(?:x|por|series de|series com)\s*(\d{1,3})\b/.exec(n))) {
    take(st, /\b(\d{1,2})\s*(?:x|por|series de|series com)\s*(\d{1,3})\b(?:\s*(?:repeticoes|reps|vezes))?/);
    const kgm = take(st, /(\d+(?:[.,]\d+)?)\s*(?:kg|quilos?|kilos?)\b/);
    let r; while ((r = take(st, /\b(?:fiz|treinei|hoje|registrar|registra|anota|series|serie|repeticoes|reps|com|de|no|na)\b/))) void r;
    const name = rest(st);
    if (name) {
      const nn = norm(name);
      let ex = S.gym.find((e) => norm(e.name) === nn) || S.gym.find((e) => norm(e.name).includes(nn) || nn.includes(norm(e.name)));
      const created = !ex;
      if (!ex) { ex = { id: uid(), name, group: sub.gym || S.gym[0]?.group || "Geral", logs: [] }; S.gym.push(ex); }
      const last = lastLog(ex);
      const load = kgm ? num(kgm[1]) : last?.kg || 0;
      ex.logs = ex.logs.filter((l) => l.date !== t);
      ex.logs.push({ date: t, sets: +m[1], reps: +m[2], kg: load });
      const up = last && load > last.kg ? ` — ↑ ${kg(load - last.kg)} kg a mais que da última vez 💪` : "";
      return `🏋️ ${ex.name}: ${m[1]}×${m[2]} · ${kg(load)} kg${created ? " (exercício novo)" : ""}${up}`;
    }
  }
  // Pra ver / ler
  if ((m = /^(?:(?:eu\s+)?(?:quero|preciso|tenho que|vou)\s+)?(assistir(?: o filme| a serie| o)?|ver o filme|ver a serie|ler o livro|ler)\s+(.+)$/.exec(n))) {
    const kind = /livro|ler/.test(m[1]) ? "Livro" : /serie/.test(m[1]) ? "Série" : "Filme";
    const start = n.lastIndexOf(m[2]);
    const title = st.o.slice(start).replace(/[.!?]+$/, "").trim();
    if (title) { S.watch.push({ id: uid(), title: title[0].toUpperCase() + title.slice(1), kind, done: false }); return `🍿 Na lista pra ver/ler: ${title} (${kind})`; }
  }
  // Humor
  if (!HASWHEN.test(n) && /\b(estou|to|tou|me sinto|me sentindo|dia)\b/.test(n)) {
    const f = detectMood(n);
    if (f != null) { S.mood[t] = f; return `${MOODS[f]} Humor de hoje registrado`; }
  }
  // Hábito
  const STOP = new Set(["com", "sem", "para", "pra", "antes", "depois", "dos", "das", "por", "uma", "todo", "dia", "minutos", "min", "hoje"]);
  const scored = S.habits.map((h) => {
    const words = norm(h.name).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
    return { h, s: words.filter((w) => new RegExp(`\\b${w}`).test(n)).length };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  if (scored.length && !HASWHEN.test(n)) {
    const h = scored[0].h; h.done[t] = true;
    return `✅ Hábito marcado: ${h.name} (🔥 ${plural(streak(h), "dia", "dias")})`;
  }
  // Compromisso
  const date = takeDate(st), time = takeTime(st);
  if (date || time) {
    const isRem = /\b(lembrar|lembra|lembre|lembrete|avisar|avisa|avise)\b/.test(n);
    let client = "";
    const cm = take(st, /\b(?:com (?:a |o )?cliente|cliente|atender(?: a| o)?|atendimento(?: d[aoe])?)\s+([a-z]+(?:\s+(?!amanha|hoje|as|a|o|e|dia|na|no|de|do|da|para|pra|com|segunda|terca|quarta|quinta|sexta|sabado|domingo|depois|corte|consulta|sessao|reuniao|aula|horario)[a-z]{2,})?)/);
    if (cm) { client = cm.orig.slice(cm[0].length - cm[1].length).trim(); client = client.replace(/(^|\s)\S/g, (c) => c.toUpperCase()); }
    let r; while ((r = take(st, /\b(?:marcar|marca|agendar|agenda|anotar|anota|lembrar de|lembra de|me lembra de|me lembre de|me avisa de|me avise de|me avisa|avisar de|lembrete|lembrar|tenho|vou ter|compromisso|tem|horario)\b/))) void r;
    const kind = client ? "Cliente" : isRem ? "Lembrete" : "Compromisso";
    const title = rest(st) || (client ? "Atendimento" : kind);
    const d = date || t;
    if (client) ensureClient(client);
    S.events.push({ id: uid(), title, date: d, time: time || "", kind, client });
    return `${KIND[kind].i} ${kind}: ${title}${client ? " — " + client : ""} · ${d === t ? "hoje" : d === addDays(t, 1) ? "amanhã" : WD[dow(d)] + ", " + fmtD(d)}${time ? " às " + time : ""}`;
  }
  return null;
}

const EXAMPLES = ["gastei 35 no almoço", "recebi 1500 de salário", "paguei a conta de luz", "bebi 2 copos de água", "supino 3x10 com 40 kg", "pesei 78,5 kg", "dentista amanhã às 9h", "reunião sexta às 15h", "comprar arroz, feijão e café", "quero assistir Duna", "li 10 páginas", "estou feliz hoje"];
const MIC = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
let rec = null;
function voiceSheet() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const f = $("sheet");
  f.innerHTML = `<h3>Fale ou digite</h3>
    ${SR ? `<button type="button" class="mic" id="vMic" aria-label="Falar">${MIC}</button><div class="s center" id="vState">Toque no microfone e fale</div>` : `<div class="s" style="margin-bottom:8px">Dica: use o 🎤 do teclado do celular pra ditar.</div>`}
    <div class="row" style="margin-top:12px;gap:8px"><input class="field grow" id="vText" placeholder="Ex.: gastei 40 no mercado" autocomplete="off"><button class="btn">Lançar</button></div>
    <div id="vOut"></div>
    <div class="s" style="margin:16px 0 6px;font-weight:600">Exemplos (toque pra testar)</div>
    <div class="ex">${EXAMPLES.map((e) => `<button type="button" class="chip">${esc(e)}</button>`).join("")}</div>
    <div class="acts"><button type="button" class="btn ghost" id="fCancel">Fechar</button></div>`;
  const out = $("vOut"), input = $("vText");
  function run(text) {
    if (!text.trim()) return;
    const snap = JSON.stringify(S);
    let r = null;
    try { r = runCmd(text); } catch (err) { console.error(err); }
    if (!r) { S = JSON.parse(snap); out.innerHTML = `<div class="card result bad"><div class="grow">Não entendi “${esc(text)}” 🤔<br><span class="s">Tente falar como nos exemplos abaixo.</span></div></div>`; return; }
    persist(); render();
    out.innerHTML = `<div class="card result"><div class="grow">${esc(r)}</div><button type="button" class="link" id="vUndo">Desfazer</button></div>`;
    input.value = "";
    $("vUndo").onclick = () => { S = JSON.parse(snap); save("Desfeito"); out.innerHTML = ""; };
  }
  f.onsubmit = (e) => { e.preventDefault(); run(input.value); };
  f.querySelectorAll(".ex .chip").forEach((b) => (b.onclick = () => run(b.textContent)));
  $("fCancel").onclick = () => $("dlg").close();
  if (SR) {
    const mic = $("vMic"), state = $("vState");
    mic.onclick = () => {
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = "pt-BR"; rec.interimResults = true; rec.continuous = false;
      let final = "";
      rec.onresult = (e) => { let txt = ""; for (const r of e.results) txt += r[0].transcript; input.value = txt; if (e.results[e.results.length - 1].isFinal) final = txt; };
      rec.onerror = (e) => { state.textContent = e.error === "not-allowed" || e.error === "service-not-allowed" ? "Permita o microfone nas configurações do celular" : e.error === "no-speech" ? "Não ouvi nada, tente de novo" : "Não consegui ouvir, tente de novo"; };
      rec.onend = () => { mic.classList.remove("on"); rec = null; if (final) { state.textContent = "Toque no microfone e fale"; run(final); } };
      try { rec.start(); mic.classList.add("on"); state.textContent = "Ouvindo… pode falar"; out.innerHTML = ""; } catch { rec = null; state.textContent = "Não consegui abrir o microfone"; }
    };
  }
  if (!$("dlg").open) $("dlg").showModal();
}
$("micBtn").onclick = voiceSheet;
$("dlg").addEventListener("close", () => { try { rec?.abort(); } catch {} rec = null; });

// ================= Lembretes =================
function icsEsc(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
function exportIcs() {
  const t = today().replace(/-/g, ""), stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Rumo//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Rumo"];
  const ev = (o) => {
    L.push("BEGIN:VEVENT", `UID:${o.uid}@rumo`, `DTSTAMP:${stamp}`, ...o.lines, `SUMMARY:${icsEsc(o.title)}`);
    if (o.desc) L.push(`DESCRIPTION:${icsEsc(o.desc)}`);
    L.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(o.title)}`, `TRIGGER:${o.trigger || "PT0M"}`, "END:VALARM", "END:VEVENT");
  };
  let n = 0;
  const r = S.rem;
  if (r.waterEvery > 0) for (let h = r.waterFrom; h <= r.waterTo; h += r.waterEvery) { ev({ uid: `agua-${h}`, title: "💧 Beber água", lines: [`DTSTART:${t}T${pad(h)}0000`, "DURATION:PT5M", "RRULE:FREQ=DAILY"] }); n++; }
  if (r.habitTime) { ev({ uid: "habitos", title: "✅ Marcar seus hábitos no Rumo", lines: [`DTSTART:${t}T${r.habitTime.replace(":", "")}00`, "DURATION:PT5M", "RRULE:FREQ=DAILY"] }); n++; }
  S.bills.forEach((b) => {
    const now = new Date(); let y = now.getFullYear(), mo = now.getMonth() + 1;
    if (b.day < now.getDate()) { mo++; if (mo > 12) { mo = 1; y++; } }
    const day = Math.min(b.day, 28);
    ev({ uid: `conta-${b.id}`, title: `💸 Vence: ${b.desc} (${brl(b.val)})`, lines: [`DTSTART;VALUE=DATE:${y}${pad(mo)}${pad(day)}`, "DURATION:P1D", `RRULE:FREQ=MONTHLY;BYMONTHDAY=${day}`], trigger: "-PT15H", desc: "Lembrete do Rumo: conta vence amanhã" + (b.day > 28 ? ` (vence dia ${b.day})` : "") });
    n++;
  });
  S.events.filter((e) => e.date >= today()).forEach((e) => {
    const d = e.date.replace(/-/g, "");
    ev({ uid: `ev-${e.id}`, title: e.title, desc: e.notes, lines: e.time ? [`DTSTART:${d}T${e.time.replace(":", "")}00`, "DURATION:PT1H"] : [`DTSTART;VALUE=DATE:${d}`, "DURATION:P1D"], trigger: e.time ? "-PT30M" : "-PT15H" });
    n++;
  });
  n += HOOK.ics?.(ev, t) || 0;
  L.push("END:VCALENDAR");
  if (!n) { toast("Nada pra lembrar ainda — cadastre contas, compromissos ou ligue a água"); return; }
  shareFile("rumo-lembretes.ics", L.join("\r\n"), "text/calendar", false);
  toast(`Abra o arquivo e toque em “Adicionar” (${n} lembretes)`);
}
const notified = new Set();
function notify(title, body) {
  toast(`${title} — ${body}`);
  if ("Notification" in window && Notification.permission === "granted") {
    (navigator.serviceWorker?.getRegistration() || Promise.resolve(null))
      .then((reg) => (reg ? reg.showNotification(title, { body, icon: "icon-192.png", tag: title }) : new Notification(title, { body, icon: "icon-192.png" })))
      .catch(() => {});
  }
}
function checkAlerts() {
  const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
  eventsOn(today()).filter((e) => e.time).forEach((e) => {
    const [h, m] = e.time.split(":").map(Number), diff = h * 60 + m - mins;
    if (diff >= 0 && diff <= 15 && !notified.has(e.id)) { notified.add(e.id); notify(`⏰ ${e.title}`, diff ? `Daqui a ${diff} min (${e.time})` : `Agora (${e.time})`); }
  });
}
setInterval(checkAlerts, 30000);

// ================= Senha e Face ID =================
async function sha(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function bioAvailable() {
  try { return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; }
}
function setPin() {
  if (!window.crypto?.subtle) { toast("A senha só funciona com o app publicado (link https)"); return; }
  openForm({
    title: S.pinHash ? "Trocar senha" : "Criar senha",
    fields: [
      { name: "pin", label: "Senha de 4 a 6 números", type: "pin", req: true },
      { name: "pin2", label: "Repita a senha", type: "pin", req: true },
    ],
    onSave: (d) => {
      if (!/^\d{4,6}$/.test(d.pin)) { toast("Use de 4 a 6 números"); return false; }
      if (d.pin !== d.pin2) { toast("As senhas não são iguais"); return false; }
      const salt = uid() + uid();
      sha(salt + d.pin).then((h) => { S.pinSalt = salt; S.pinHash = h; S.pinLen = d.pin.length; save("Senha criada 🔒"); });
    },
  });
}
async function enableBio() {
  try {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Rumo" },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "rumo", displayName: S.name || "Rumo" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
      timeout: 60000,
    } });
    S.bio = b64(cred.rawId); save("Face ID / digital ativado ✓");
  } catch { toast("Não consegui ativar o Face ID / digital"); }
}
async function bioUnlock() {
  try {
    await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: "public-key", id: unb64(S.bio) }], userVerification: "required", timeout: 60000 } });
    unlock();
  } catch { toast("Não deu certo, use a senha"); }
}
let entry = "";
function drawPins() { $("pins").innerHTML = Array.from({ length: S.pinLen || 4 }, (_, i) => `<i class="${i < entry.length ? "on" : ""}"></i>`).join(""); }
function lock() {
  if (!S.pinHash || !window.crypto?.subtle) return;
  entry = ""; drawPins();
  if ($("dlg").open) $("dlg").close();
  $("lock").hidden = false;
  $("bioBtn").hidden = !S.bio;
}
function unlock() { $("lock").hidden = true; entry = ""; render(); }
$("keys").innerHTML = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k) => `<button type="button" class="${k === "" ? "blank" : k === "⌫" ? "fn" : ""}" data-k="${k}">${k}</button>`).join("");
$("keys").addEventListener("click", async (e) => {
  const k = e.target.closest("button")?.dataset.k; if (!k) return;
  if (k === "⌫") entry = entry.slice(0, -1); else if (entry.length < S.pinLen) entry += k;
  drawPins();
  if (entry.length === S.pinLen) {
    if ((await sha(S.pinSalt + entry)) === S.pinHash) unlock();
    else { const p = $("pins"); p.classList.add("shake"); setTimeout(() => { p.classList.remove("shake"); entry = ""; drawPins(); }, 400); }
  }
});
$("bioBtn").onclick = bioUnlock;
$("forgotBtn").onclick = () => {
  if (confirm("Sem a senha, o único jeito de entrar é APAGAR todos os dados do app. Apagar tudo?")) {
    S = seed(); persist(); unlock(); toast("Dados apagados. Comece de novo 🙂");
  }
};

// ================= Início =================
let lastDay = today(), hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (S.pinHash && hiddenAt && Date.now() - hiddenAt > 60000) lock();
  if (today() !== lastDay) { lastDay = today(); render(); }
  checkAlerts();
});
// Inicia depois que todos os scripts (app.js + modules.js) carregaram
document.addEventListener("DOMContentLoaded", () => {
  HOOK.init?.();
  render();
  lock();
  checkAlerts();
});
if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
