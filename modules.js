"use strict";
// Rumo — módulos extras (carrega depois do app.js e se encaixa pelos HOOKs)

Object.assign(BLANK_EXTRA, {
  limits: {}, gymDays: {}, detox: [], meds: [], medLog: {}, medical: [], people: [], ideas: [],
  focus: {}, grat: {}, tasks: [], menu: {}, fast: { start: null, goal: 16, hist: [] }, recipes: [],
  trips: [], beauty: { am: [], pm: [], done: {}, skin: {} }, pantry: [], maint: [], readGoal: 0,
  career: { phases: [{ id: "p1", name: "Prospecção" }, { id: "p2", name: "Follow-up" }, { id: "p3", name: "Entregas" }], counts: {} },
});
HOOK.init = () => { for (const [k, v] of Object.entries(BLANK_EXTRA)) if (S[k] === undefined) S[k] = JSON.parse(JSON.stringify(v)); };

const dDiff = (a, b) => Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 864e5);
const hm = (ms) => { const m = Math.max(0, Math.floor(ms / 60000)); return `${Math.floor(m / 60)}h ${pad(m % 60)}min`; };
const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const back = (to, label) => `<button class="link" data-act="go" data-id="${to}" style="margin:-4px 0 8px">‹ ${label}</button>`;

// ================= Menu "Mais" =================
HOOK.menu = () => {
  const t = today();
  const openTasks = S.tasks.filter((x) => !x.done).length;
  return [
    ["Dia a dia", [
      ["tarefas", "✅", "Tarefas", openTasks ? `${openTasks} pendentes` : "Tudo em dia"],
      ["foco", "⏱️", "Foco", "Pomodoro"],
      ["ideias", "💡", "Ideias", `${S.ideas.length} anotadas`],
      ["diario", "📝", "Diário", "Humor e gratidão"],
      ["semana", "📊", "Resumo da semana", "Seus últimos 7 dias"],
      ["trabalho", "💼", "Trabalho", "Contador do dia"],
    ]],
    ["Corpo e saúde", [
      ["gym", "🏋️", "Treino", "Treino do dia e recordes"],
      ["saude", "❤️", "Saúde", "Água, remédios, consultas"],
      ["dieta", "🍎", "Dieta", S.fast.start ? "Jejum em andamento" : "Cardápio, jejum, receitas"],
      ["beleza", "✨", "Beleza", "Rotina manhã e noite"],
      ["detox", "🌿", "Detox", `${S.detox.length} em andamento`],
    ]],
    ["Vida", [
      ["metas", "🎯", "Metas", `${S.goals.length} metas`],
      ["casa", "🏠", "Casa", "Afazeres, despensa"],
      ["pessoas", "💝", "Pessoas", "Aniversários e presentes"],
      ["estudos", "📚", "Estudos", `${S.courses.length} cursos`],
      ["watch", "📖", "Leitura e filmes", `${S.watch.filter((x) => !x.done).length} na lista`],
      ["viagens", "✈️", "Viagens", `${S.trips.length} destinos`],
    ]],
    ["App", [["config", "⚙️", "Ajustes", "Lembretes, senha, backup"]]],
  ].map(([s, items]) => [s, items.filter(Boolean)]);
};

// ================= Frase do dia =================
const FRASES = [
  "Um passo por dia já é um caminho.", "Feito é melhor que perfeito.", "Pequenos hábitos, grandes mudanças.",
  "Você não precisa de motivação, precisa de rotina.", "Hoje é um bom dia pra começar.", "Disciplina é lembrar o que você quer.",
  "Constância vence intensidade.", "Cuide de você como cuida de quem ama.", "O progresso mora no tédio da repetição.",
  "Devagar também é rápido quando não para.", "Organize o dia antes que ele te organize.", "Seu futuro agradece o que você faz hoje.",
  "Menos pressa, mais presença.", "A melhor hora era ontem. A segunda melhor é agora.", "Comece pequeno, mas comece.",
  "O que é medido melhora.", "Descansar também é produtivo.", "Você já venceu dias difíceis antes.",
  "Foco no próximo passo, não na escada inteira.", "Dinheiro guardado é liberdade comprada.", "Seja gentil com o seu ritmo.",
  "Escolha uma coisa e faça bem feita.", "Gratidão transforma o que temos em suficiente.", "Corpo forte, mente leve.",
  "Quem planeja a semana não corre atrás dela.", "Cada recomeço conta.", "A sua única concorrência é quem você era ontem.",
  "Sorria: você está fazendo mais do que imagina.", "Água, sono e movimento resolvem muita coisa.", "Termine o dia com orgulho de uma coisa.",
];
const fraseDoDia = (t) => FRASES[Math.abs(dDiff("2026-01-01", t)) % FRASES.length];

// ================= Aniversários =================
function bdays() {
  const t = today(), y = +t.slice(0, 4);
  const list = [
    ...S.people.filter((p) => p.birthday).map((p) => ({ name: p.name, bd: p.birthday, who: p.rel || "Pessoa", id: p.id, kind: "p" })),
    ...S.clients.filter((c) => c.birthday).map((c) => ({ name: c.name, bd: c.birthday, who: "Cliente", id: c.id, kind: "c", phone: c.phone })),
  ];
  return list.map((x) => {
    let next = `${y}${x.bd.slice(4)}`;
    if (x.bd.slice(5) === "02-29" && !(y % 4 === 0)) next = `${y}-03-01`;
    if (next < t) next = `${y + 1}${x.bd.slice(4)}`;
    const age = +x.bd.slice(0, 4) > 1900 ? +next.slice(0, 4) - +x.bd.slice(0, 4) : null;
    return { ...x, next, days: dDiff(t, next), age };
  }).sort((a, b) => a.days - b.days);
}
function waLink(phone, text) {
  const d = (phone || "").replace(/\D/g, ""); if (!d) return "";
  return `https://wa.me/${d.length <= 11 ? "55" + d : d}?text=${encodeURIComponent(text)}`;
}

// ================= Hoje =================
HOOK.hojeTop = (t) => {
  let h = `<div class="card quote">“${fraseDoDia(t)}”</div>`;
  const bt = bdays().filter((b) => b.days === 0);
  if (bt.length) h += `<div class="card" style="background:var(--gold-soft);border-color:transparent">${bt.map((b) => `<div class="row"><span style="font-size:26px">🎂</span><div class="grow"><div class="t">Hoje é aniversário de ${esc(b.name)}</div><div class="s">${esc(b.who)}${b.age ? ` · ${b.age} anos` : ""}</div></div>${b.phone ? `<a class="btn sm" href="${waLink(b.phone, `Feliz aniversário, ${b.name.split(" ")[0]}! 🎉`)}" target="_blank" rel="noopener" style="text-decoration:none">Parabéns</a>` : ""}</div>`).join("")}</div>`;
  if (S.fast.start) { const el = Date.now() - S.fast.start, goal = S.fast.goal * 36e5; h += `<div class="card row" data-act="openFast"><span style="font-size:24px">⏳</span><div class="grow"><div class="t">Jejum: ${hm(el)} de ${S.fast.goal}h</div><div class="bar"><i style="width:${Math.min(100, (el / goal) * 100)}%"></i></div></div></div>`; }
  return h;
};
HOOK.hojeMid = (t) => {
  let h = "";
  const tasks = S.tasks.filter((x) => !x.done && x.due && x.due <= t).sort((a, b) => a.due.localeCompare(b.due));
  const noDate = S.tasks.filter((x) => !x.done && !x.due && x.prio === "alta");
  if (tasks.length || noDate.length) h += `<h2>Tarefas <button class="link" data-act="go" data-id="tarefas">Ver todas</button></h2><div class="card">${[...tasks, ...noDate].slice(0, 5).map(taskRow).join("")}</div>`;
  const meds = medsToday();
  if (meds.length) h += `<h2>Remédios e vitaminas <span>${meds.filter((m) => S.medLog[t]?.[m.id]).length}/${meds.length}</span></h2><div class="card">${meds.map(medRow).join("")}</div>`;
  const soon = bdays().filter((b) => b.days > 0 && b.days <= 7);
  if (soon.length) h += `<h2>Aniversários chegando</h2><div class="card">${soon.map((b) => `<div class="row"><span style="font-size:20px">🎁</span><div class="grow"><div class="t">${esc(b.name)}</div><div class="s">${esc(b.who)} · ${WD[dow(b.next)]}, ${fmtD(b.next)}</div></div><span class="pill gold">${b.days === 1 ? "amanhã" : `em ${b.days} dias`}</span></div>`).join("")}</div>`;
  if (S.detox.length) h += `<div class="card row" data-act="go" data-id="detox"><span style="font-size:24px">🌿</span><div class="grow"><div class="t">Detox</div><div class="s">${S.detox.map((d) => `${d.icon} ${dDiff(d.start, t)}d`).join(" · ")}</div></div><span class="s">›</span></div>`;
  return h;
};

// ================= Finanças: alertas e limites =================
HOOK.finAlerts = (f) => {
  const now = new Date(), day = now.getDate(), dim = dimOf(f.m), A = [];
  const late = f.open.filter((b) => b.day < day);
  if (late.length) A.push(["bad", `⚠️ ${plural(late.length, "conta atrasada", "contas atrasadas")}: ${late.map((b) => esc(b.desc)).join(", ")}`]);
  const soon = f.open.filter((b) => b.day >= day && b.day <= day + 3);
  if (soon.length) A.push(["warn", `📅 ${plural(soon.length, "conta vence", "contas vencem")} em até 3 dias: ${soon.map((b) => esc(b.desc)).join(", ")}`]);
  const base = f.base;
  if (base > 0) {
    const used = f.out / base, month = day / dim;
    if (used > month + 0.1) A.push(["warn", `🐢 Você já usou ${Math.round(used * 100)}% ${S.budget > 0 ? "do orçamento" : "da renda"} e o mês está em ${Math.round(month * 100)}%. Segura o ritmo!`]);
    if (f.inc > 0 && f.inc > f.out && (f.inc - f.out) / f.inc >= 0.2 && day >= 10) A.push(["good", `🎉 Você está poupando ${Math.round(((f.inc - f.out) / f.inc) * 100)}% da renda este mês.`]);
  }
  const by = {};
  f.tx.filter((x) => x.type === "out").forEach((x) => (by[x.cat] = (by[x.cat] || 0) + x.val));
  Object.entries(S.limits).forEach(([c, lim]) => {
    const v = by[c] || 0;
    if (v >= lim) A.push(["bad", `🚫 Passou do limite de ${esc(c)}: ${brl(v)} de ${brl(lim)}`]);
    else if (v >= lim * 0.8) A.push(["warn", `🔔 ${esc(c)} já está em ${Math.round((v / lim) * 100)}% do limite (${brl(lim - v)} restantes)`]);
  });
  return A.length ? `<div class="alerts">${A.map(([k, txt]) => `<div class="alert ${k}">${txt}</div>`).join("")}</div>` : "";
};
ACTS.setLimit = (cat) => openForm({
  title: cat ? `Limite: ${cat}` : "Limite por categoria",
  values: { cat: cat || CAT_OUT[0], val: money2(S.limits[cat]) },
  fields: [
    { name: "cat", label: "Categoria", type: "select", options: [...new Set([cat, ...CAT_OUT].filter(Boolean))] },
    { name: "val", label: "Limite por mês em R$ (vazio ou 0 = sem limite)", type: "money", ph: "Ex.: 300" },
  ],
  onSave: (d) => { if (d.val > 0) S.limits[d.cat] = d.val; else delete S.limits[d.cat]; },
});

// ================= Treino: dias de cada treino =================
ACTS.gymDays = (g) => openForm({
  title: `Dias do ${g}`, values: { days: (S.gymDays[g] || []).join(",") || "x" },
  fields: [{ name: "days", label: "Em quais dias você faz esse treino? (o app abre nele no dia certo)", type: "days", raw: true }],
  onSave: (d) => { if (d.days.length) S.gymDays[g] = d.days; else delete S.gymDays[g]; },
});

// ================= Hábitos: mapa de consistência =================
HOOK.heatmap = (t) => {
  if (!S.habits.length) return "";
  const start = addDays(t, -dow(t) - 7 * 15);
  let cells = "", perfect = 0, active = 0;
  for (let i = 0; i < 16 * 7; i++) {
    const d = addDays(start, i);
    if (d > t) { cells += `<i class="fut"></i>`; continue; }
    const sch = S.habits.filter((h) => scheduled(h, d)).length, done = S.habits.filter((h) => h.done[d]).length;
    const r = sch ? done / sch : done ? 1 : 0;
    if (done) active++;
    if (sch && done >= sch) perfect++;
    const lv = r === 0 ? 0 : r < 0.34 ? 1 : r < 0.67 ? 2 : r < 1 ? 3 : 4;
    cells += `<i class="l${lv}" title="${fmtD(d)}: ${done}/${sch}"></i>`;
  }
  return `<div class="card"><div class="row" style="justify-content:space-between"><span class="t">Consistência</span><span class="s">últimas 16 semanas</span></div>
    <div class="heat">${cells}</div>
    <div class="row" style="justify-content:space-between;border:0;margin-top:6px;padding:0"><span class="s">${active} dias ativos · ${perfect} dias perfeitos</span><span class="heat-leg"><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i></span></div></div>`;
};

// ================= Tarefas =================
function taskRow(x) {
  const t = today(), late = x.due && x.due < t && !x.done;
  return `<div class="row ${x.done ? "done" : ""}"><button class="chk ${x.done ? "on" : ""}" data-act="taskToggle" data-id="${x.id}"></button><div class="grow" data-act="editTask" data-id="${x.id}"><div class="t">${x.prio === "alta" ? "❗ " : ""}${esc(x.text)}</div>${x.due ? `<div class="s ${late ? "neg" : ""}">${late ? "Atrasada · " : ""}${x.due === t ? "Hoje" : x.due === addDays(t, 1) ? "Amanhã" : WD[dow(x.due)] + ", " + fmtD(x.due)}</div>` : ""}</div></div>`;
}
VIEWS.tarefas = () => {
  const t = today(), tab = sub.tarefas || "pend";
  let html = seg("tarefas", [["pend", "Pendentes"], ["feitas", "Feitas"]], tab);
  if (tab === "feitas") {
    const done = S.tasks.filter((x) => x.done).sort((a, b) => (b.doneAt || "").localeCompare(a.doneAt || ""));
    html += `<div class="card" style="margin-top:12px">${done.length ? done.slice(0, 40).map(taskRow).join("") : `<div class="empty">Nada concluído ainda.</div>`}</div>`;
    if (done.length) html += `<button class="btn ghost" style="width:100%" data-act="clearTasks">Limpar concluídas</button>`;
  } else {
    const p = S.tasks.filter((x) => !x.done);
    const groups = [
      ["Atrasadas", p.filter((x) => x.due && x.due < t)], ["Hoje", p.filter((x) => x.due === t)],
      ["Próximas", p.filter((x) => x.due && x.due > t)], ["Sem data", p.filter((x) => !x.due)],
    ].filter(([, l]) => l.length);
    html += groups.length ? groups.map(([g, l]) => `<h2>${g}</h2><div class="card">${l.sort((a, b) => (a.due || "").localeCompare(b.due || "") || (a.prio === "alta" ? -1 : 1)).map(taskRow).join("")}</div>`).join("") : `<div class="card empty" style="margin-top:12px">Nenhuma tarefa 🎉 Toque no + ou fale “tarefa: ligar pro contador amanhã”.</div>`;
  }
  return { title: "Tarefas", sub: "O que você precisa fazer", html, fab: () => taskForm() };
};
function taskForm(x) {
  openForm({
    title: x ? "Editar tarefa" : "Nova tarefa", values: x || { prio: "normal" },
    fields: [
      { name: "text", label: "O que fazer?", ph: "Ex.: Mandar orçamento pra Ana", req: true },
      { name: "due", label: "Prazo (opcional)", type: "date" },
      { name: "prio", label: "Prioridade", type: "select", options: ["normal", "alta"] },
    ],
    onSave: (d) => { if (x) Object.assign(x, d); else S.tasks.push({ id: uid(), done: false, ...d }); },
    onDelete: x ? () => { S.tasks = S.tasks.filter((y) => y !== x); } : null,
  });
}
ACTS.taskToggle = (id) => { const x = find("tasks", id); x.done = !x.done; x.doneAt = x.done ? today() : null; save(x.done ? "Tarefa concluída ✓" : null); };
ACTS.editTask = (id) => taskForm(find("tasks", id));
ACTS.clearTasks = () => { if (confirm("Apagar as tarefas concluídas?")) { S.tasks = S.tasks.filter((x) => !x.done); save(); } };

// ================= Foco (Pomodoro) =================
const PDUR = { foco: 25, pausa: 5, longa: 15 };
const P = { mode: "foco", left: 25 * 60, running: false, end: 0, count: 0 };
const mmss = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
VIEWS.foco = () => {
  const t = today(), f = S.focus[t] || { n: 0, min: 0 };
  const week = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6)).reduce((a, d) => a + (S.focus[d]?.min || 0), 0);
  const total = PDUR[P.mode] * 60, C = 2 * Math.PI * 88;
  const html = `
    ${seg("pmode", [["foco", "Foco"], ["pausa", "Pausa"], ["longa", "Pausa longa"]], P.mode).replace(/data-act="sub" data-id="pmode"/g, 'data-act="pMode" data-id="x"')}
    <div class="card center" style="margin-top:12px;padding:22px 16px">
      <svg viewBox="0 0 200 200" class="ring"><circle cx="100" cy="100" r="88" style="fill:none;stroke:var(--line);stroke-width:10"/><circle id="pRing" cx="100" cy="100" r="88" transform="rotate(-90 100 100)" style="fill:none;stroke:${P.mode === "foco" ? "var(--red)" : "var(--accent)"};stroke-width:10;stroke-linecap:round;stroke-dasharray:${C};stroke-dashoffset:${C * (1 - P.left / total)}"/><text id="pTime" x="100" y="112" text-anchor="middle" style="fill:var(--ink);font-size:38px;font-weight:700;font-variant-numeric:tabular-nums">${mmss(P.left)}</text></svg>
      <div class="row" style="justify-content:center;gap:10px;margin-top:10px">
        ${P.running ? `<button class="btn" data-act="pPause" style="min-width:120px">Pausar</button>` : `<button class="btn" data-act="pStart" style="min-width:120px">▶ ${P.left < total ? "Continuar" : "Iniciar"}</button>`}
        <button class="btn ghost" data-act="pReset" aria-label="Zerar">↺</button>
      </div>
    </div>
    <div class="grid2"><div class="card stat"><div class="s">Sessões hoje</div><div class="v">${f.n}</div></div><div class="card stat"><div class="s">Foco hoje</div><div class="v">${f.min} min</div></div></div>
    <div class="card"><div class="s">Últimos 7 dias</div><div class="t">${hm(week * 60000)} de foco</div></div>
    <div class="s center">25 min de foco, 5 de pausa. A cada 4 sessões, uma pausa longa. Avisa quando acabar (com o app aberto).</div>`;
  return { title: "Foco", sub: "Pomodoro pra estudar e trabalhar", html };
};
function pFinish() {
  if (P.mode === "foco") {
    const t = today(); S.focus[t] ||= { n: 0, min: 0 }; S.focus[t].n++; S.focus[t].min += PDUR.foco; persist();
    P.count++; notify("⏱️ Foco concluído!", "Hora de uma pausa 🙂");
    P.mode = P.count % 4 === 0 ? "longa" : "pausa";
  } else { notify("☕ Pausa acabou", "Bora focar de novo 💪"); P.mode = "foco"; }
  P.left = PDUR[P.mode] * 60;
  try { navigator.vibrate?.([300, 150, 300]); } catch {}
  if (view === "foco") render();
}
ACTS.pStart = () => { P.end = Date.now() + P.left * 1000; P.running = true; render(); };
ACTS.pPause = () => { P.running = false; render(); };
ACTS.pReset = () => { P.running = false; P.left = PDUR[P.mode] * 60; render(); };
ACTS.pMode = (_, el) => { P.mode = el.dataset.v; P.running = false; P.left = PDUR[P.mode] * 60; render(); };
setInterval(() => {
  if (P.running) {
    P.left = Math.max(0, Math.round((P.end - Date.now()) / 1000));
    if (P.left === 0) { P.running = false; pFinish(); }
    const el = $("pTime"), ring = $("pRing");
    if (el) { el.textContent = mmss(P.left); const C = 2 * Math.PI * 88; ring.style.strokeDashoffset = C * (1 - P.left / (PDUR[P.mode] * 60)); }
  }
  if (S.fast?.start && $("fastTime")) {
    const el = Date.now() - S.fast.start;
    $("fastTime").textContent = hm(el);
    const b = $("fastBar"); if (b) b.style.width = Math.min(100, (el / (S.fast.goal * 36e5)) * 100) + "%";
  }
}, 1000);

// ================= Ideias =================
VIEWS.ideias = () => {
  const q = norm(sub.iq || "");
  const list = S.ideas.filter((x) => !q || norm(x.text).includes(q)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const byDay = {};
  list.forEach((x) => (byDay[x.date] ||= []).push(x));
  let html = `<input class="field" placeholder="Buscar nas ideias…" value="${esc(sub.iq || "")}" data-input="iq">`;
  html += Object.keys(byDay).length ? Object.entries(byDay).map(([d, l]) => `<h2>${d === today() ? "Hoje" : WD[dow(d)] + ", " + fmtD(d)}</h2><div class="card tl">${l.map((x) => `<div class="row"><span class="time">${x.time}</span><div class="grow" data-act="editIdea" data-id="${x.id}" style="white-space:pre-wrap">${esc(x.text)}</div></div>`).join("")}</div>`).join("")
    : `<div class="card empty" style="margin-top:12px">${S.ideas.length ? "Nada encontrado." : "Anote pensamentos e ideias no + ou fale “ideia: vender pra escolas”."}</div>`;
  return { title: "Ideias", sub: "Pensamentos do dia, pra não esquecer", html, fab: () => ideaForm() };
};
function ideaForm(x) {
  openForm({
    title: x ? "Editar ideia" : "Nova ideia", values: x || {},
    fields: [{ name: "text", label: "O que você pensou?", type: "textarea", ph: "Ex.: ligar o app com a planilha do cliente", req: true }],
    onSave: (d) => { if (!d.text) return false; if (x) x.text = d.text; else S.ideas.push({ id: uid(), text: d.text, date: today(), time: nowHM() }); },
    onDelete: x ? () => { S.ideas = S.ideas.filter((y) => y !== x); } : null,
  });
}
ACTS.editIdea = (id) => ideaForm(find("ideas", id));

// ================= Detox =================
const DETOX_ICONS = ["📱", "🚬", "🍺", "🍔", "🍬", "☕", "🎮", "📺", "🎰", "🛒", "💊", "🍫", "🌿"];
const MILES = [1, 3, 7, 14, 30, 60, 90, 180, 365];
VIEWS.detox = () => {
  const t = today(), tab = sub.detox || "rast";
  let html = seg("detox", [["rast", "Rastreador"], ["conq", "Conquistas"]], tab);
  if (tab === "conq") {
    const all = S.detox.flatMap((d) => { const best = Math.max(d.best || 0, dDiff(d.start, t)); return MILES.map((m) => ({ d, m, ok: best >= m })); });
    html += S.detox.length ? S.detox.map((d) => { const best = Math.max(d.best || 0, dDiff(d.start, t)); return `<h2>${d.icon} ${esc(d.name)}</h2><div class="badges">${MILES.map((m) => `<div class="badge ${best >= m ? "on" : ""}"><b>${best >= m ? "🏆" : "🔒"}</b>${m === 1 ? "1 dia" : m < 30 ? m + " dias" : m === 365 ? "1 ano" : m / 30 + (m === 30 ? " mês" : " meses")}</div>`).join("")}</div>`; }).join("")
      + `<div class="s center" style="margin-top:12px">${all.filter((x) => x.ok).length} de ${all.length} conquistas</div>` : `<div class="card empty" style="margin-top:12px">Comece um detox pra ganhar conquistas.</div>`;
    return { title: "Detox", sub: "O que você quer largar", html, fab: () => detoxForm() };
  }
  html += S.detox.length ? S.detox.map((d) => {
    const cur = dDiff(d.start, t), best = Math.max(d.best || 0, cur);
    const next = MILES.find((m) => m > cur) || cur + 1, prev = [...MILES].reverse().find((m) => m <= cur) || 0;
    const r30 = (d.resets || []).filter((x) => x > addDays(t, -30)).length;
    return `<div class="card">
      <div class="row"><span style="font-size:30px">${d.icon}</span><div class="grow" data-act="editDetox" data-id="${d.id}"><div class="t">${esc(d.name)}</div><div class="s">🔥 ${plural(cur, "dia", "dias")} · Recorde: ${best}${r30 ? ` · ${plural(r30, "recaída", "recaídas")} em 30 dias` : ""}</div></div><button class="btn danger sm" data-act="detoxReset" data-id="${d.id}">Recaí</button></div>
      <div class="bar"><i style="width:${Math.min(100, ((cur - prev) / (next - prev)) * 100)}%"></i></div>
      <div class="s" style="margin-top:4px">Próxima conquista: ${next} dias (faltam ${next - cur})</div>
    </div>`;
  }).join("") : `<div class="card empty" style="margin-top:12px">O que você quer parar? Redes sociais à noite, cigarro, doce… Toque no + pra começar.</div>`;
  return { title: "Detox", sub: "O que você quer largar", html, fab: () => detoxForm() };
};
function detoxForm(d) {
  openForm({
    title: d ? "Editar detox" : "Começar detox", values: d || { icon: "📱", start: today() },
    fields: [
      { name: "name", label: "O que você quer parar?", ph: "Ex.: Redes sociais à noite", req: true },
      { name: "icon", label: "Ícone", type: "select", options: DETOX_ICONS },
      { name: "start", label: "Sem isso desde", type: "date" },
    ],
    onSave: (x) => { x.start ||= today(); if (d) Object.assign(d, x); else S.detox.push({ id: uid(), best: 0, resets: [], ...x }); },
    onDelete: d ? () => { S.detox = S.detox.filter((y) => y !== d); } : null,
  });
}
ACTS.editDetox = (id) => detoxForm(find("detox", id));
ACTS.detoxReset = (id) => {
  const d = find("detox", id), t = today(), cur = dDiff(d.start, t);
  if (!confirm(`Recomeçar a contagem de “${d.name}”? Seu recorde de ${Math.max(d.best || 0, cur)} dias fica guardado.`)) return;
  d.best = Math.max(d.best || 0, cur); d.resets = [...(d.resets || []), t]; d.start = t;
  save("Tudo bem. Cada recomeço conta 💚");
};

// ================= Saúde (água, remédios, consultas) =================
function medsToday() { return [...S.meds].sort((a, b) => (a.time || "").localeCompare(b.time || "")); }
function medRow(m) {
  const t = today(), on = !!S.medLog[t]?.[m.id];
  const low = m.stock !== "" && m.stock != null && +m.stock <= 5;
  return `<div class="row ${on ? "done" : ""}"><button class="chk ${on ? "on" : ""}" data-act="medToggle" data-id="${m.id}"></button><div class="grow" data-act="editMed" data-id="${m.id}"><div class="t">💊 ${esc(m.name)}</div><div class="s">${m.time || "sem horário"}${m.stock !== "" && m.stock != null ? ` · estoque: ${m.stock}` : ""}</div></div>${low ? `<span class="pill red">Acabando</span>` : ""}</div>`;
}
VIEWS.saude = () => {
  const t = today(), tab = sub.saude || "hoje";
  let html = seg("saude", [["hoje", "Hoje"], ["meds", "Remédios"], ["log", "Consultas"]], tab);
  let fab = () => medForm();
  if (tab === "hoje") {
    const water = S.water[t] || 0;
    const days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
    const max = Math.max(S.waterGoal, ...days.map((d) => S.water[d] || 0));
    const avg = days.reduce((a, d) => a + (S.water[d] || 0), 0) / 7;
    html += `<div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between"><span class="t">💧 Hidratação</span><span class="s">${water * 250} ml / ${S.waterGoal * 250} ml</span></div>
      <div class="bar"><i style="width:${Math.min(100, (water / S.waterGoal) * 100)}%;background:#3b8fd1"></i></div>
      <div class="row" style="gap:8px;border:0;margin-top:10px;padding:0"><button class="btn ghost sm" data-act="water" data-id="-1">−</button><button class="btn sm grow" data-act="water" data-id="1">+ 250 ml</button></div>
      <div class="chart" style="height:110px;margin-top:12px">${days.map((d) => `<div class="col"><div class="bars"><i style="width:70%;max-width:26px;background:${d === t ? "#3b8fd1" : "#9cc7ea"};height:${((S.water[d] || 0) / max) * 100}%"></i></div><span>${d === t ? "hoje" : WD[dow(d)].slice(0, 1).toUpperCase()}</span></div>`).join("")}</div>
      <div class="s" style="margin-top:6px">Média de ${kg(avg)} copos/dia · meta batida em ${days.filter((d) => (S.water[d] || 0) >= S.waterGoal).length} de 7 dias</div></div>`;
    const meds = medsToday();
    html += `<h2>Remédios e vitaminas de hoje</h2><div class="card">${meds.length ? meds.map(medRow).join("") : `<div class="empty">Cadastre vitaminas e remédios no + (com horário, eles entram nos lembretes).</div>`}</div>`;
  } else if (tab === "meds") {
    html += `<div class="card" style="margin-top:12px">${S.meds.length ? medsToday().map((m) => `<div class="row" data-act="editMed" data-id="${m.id}"><div class="grow"><div class="t">💊 ${esc(m.name)}</div><div class="s">${m.time || "sem horário"} · ${m.dose || 1} por dia${m.stock !== "" && m.stock != null ? ` · estoque ${m.stock}` : ""}</div></div><span class="s">›</span></div>`).join("") : `<div class="empty">Nenhum remédio cadastrado.</div>`}</div>`;
  } else {
    const list = [...S.medical].sort((a, b) => b.date.localeCompare(a.date));
    html += `<div class="card" style="margin-top:12px">${list.length ? list.map((x) => `<div class="row" data-act="editMedical" data-id="${x.id}"><span style="font-size:20px">${{ Consulta: "🩺", Exame: "🧪", Vacina: "💉", Outro: "📋" }[x.kind] || "📋"}</span><div class="grow"><div class="t">${esc(x.kind)} · ${fmtD(x.date)}/${x.date.slice(2, 4)}</div><div class="s" style="white-space:pre-wrap">${esc(x.text)}</div></div></div>`).join("") : `<div class="empty">Anote consultas, exames e vacinas pra ter seu histórico.</div>`}</div>`;
    fab = () => medicalForm();
  }
  return { title: "Saúde", sub: "Água, remédios e histórico", html, fab };
};
function medForm(m) {
  openForm({
    title: m ? "Editar" : "Novo remédio / vitamina", values: m ? { ...m, stock: m.stock === "" || m.stock == null ? "" : String(m.stock), dose: String(m.dose || 1) } : { dose: "1" },
    fields: [
      { name: "name", label: "Nome", ph: "Ex.: Vitamina D 2000UI", req: true },
      { name: "time", label: "Horário", type: "time" },
      { name: "dose", label: "Quantos por vez", type: "num" },
      { name: "stock", label: "Quantos você tem (opcional — avisa quando acabar)", type: "text", ph: "Ex.: 60" },
    ],
    onSave: (d) => { d.dose = Math.max(1, Math.round(d.dose) || 1); d.stock = d.stock === "" ? "" : Math.max(0, Math.round(num(d.stock))); if (m) Object.assign(m, d); else S.meds.push({ id: uid(), ...d }); },
    onDelete: m ? () => { S.meds = S.meds.filter((x) => x !== m); } : null,
  });
}
function medicalForm(x) {
  openForm({
    title: x ? "Editar registro" : "Novo registro de saúde", values: x || { date: today(), kind: "Consulta" },
    fields: [
      { name: "kind", label: "Tipo", type: "select", options: ["Consulta", "Exame", "Vacina", "Outro"] },
      { name: "date", label: "Data", type: "date" },
      { name: "text", label: "Anotações", type: "textarea", ph: "Ex.: Dr. Paulo, pediu hemograma, retorno em 3 meses", req: true },
    ],
    onSave: (d) => { d.date ||= today(); if (x) Object.assign(x, d); else S.medical.push({ id: uid(), ...d }); },
    onDelete: x ? () => { S.medical = S.medical.filter((y) => y !== x); } : null,
  });
}
function takeMed(m) {
  const t = today(); S.medLog[t] ||= {};
  if (S.medLog[t][m.id]) return false;
  S.medLog[t][m.id] = true;
  if (m.stock !== "" && m.stock != null) m.stock = Math.max(0, m.stock - (m.dose || 1));
  return true;
}
ACTS.medToggle = (id) => {
  const m = find("meds", id), t = today();
  if (S.medLog[t]?.[id]) { delete S.medLog[t][id]; if (m.stock !== "" && m.stock != null) m.stock += m.dose || 1; save(); return; }
  takeMed(m);
  save(m.stock !== "" && m.stock != null && m.stock <= 5 ? `⚠️ ${m.name} está acabando (${m.stock})` : "Tomado ✓");
};
ACTS.editMed = (id) => medForm(find("meds", id));
ACTS.editMedical = (id) => medicalForm(find("medical", id));

// ================= Pessoas e aniversários =================
VIEWS.pessoas = () => {
  const tab = sub.pessoas || "aniv";
  let html = seg("pessoas", [["aniv", "Aniversários"], ["lista", "Pessoas"]], tab);
  if (tab === "aniv") {
    const list = bdays();
    html += `<div class="card" style="margin-top:12px">${list.length ? list.map((b) => `<div class="row" data-act="${b.kind === "p" ? "editPerson" : "openClient"}" data-id="${b.id}"><span style="font-size:20px">${b.days === 0 ? "🎂" : "🎁"}</span><div class="grow"><div class="t">${esc(b.name)}</div><div class="s">${esc(b.who)} · ${fmtD(b.next)}${b.age ? ` · faz ${b.age}` : ""}</div></div><span class="pill ${b.days === 0 ? "red" : b.days <= 7 ? "gold" : ""}">${b.days === 0 ? "Hoje!" : b.days === 1 ? "Amanhã" : b.days + " dias"}</span></div>`).join("") : `<div class="empty">Cadastre pessoas (e o aniversário dos clientes) pra ser avisado no dia.</div>`}</div>`;
  } else {
    const list = [...S.people].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    html += `<div class="card" style="margin-top:12px">${list.length ? list.map((p) => `<div class="row" data-act="editPerson" data-id="${p.id}"><div class="avatar">${esc(p.name.trim()[0] || "?").toUpperCase()}</div><div class="grow"><div class="t">${esc(p.name)}</div><div class="s ell">${esc(p.rel || "")}${p.birthday ? " · 🎂 " + fmtD(p.birthday) : ""}${p.notes ? " · " + esc(p.notes) : ""}</div>${p.gifts ? `<div class="s ell">🎁 ${esc(p.gifts.split("\n")[0])}${p.gifts.includes("\n") ? "…" : ""}</div>` : ""}</div></div>`).join("") : `<div class="empty">Família, amigos, pessoas importantes. Guarde aniversário, gostos e ideias de presente.</div>`}</div>`;
  }
  return { title: "Pessoas", sub: "Aniversários, gostos e presentes", html, fab: () => personForm() };
};
function personForm(p) {
  openForm({
    title: p ? "Editar pessoa" : "Nova pessoa", values: p || {},
    fields: [
      { name: "name", label: "Nome", req: true, ph: "Ex.: Mãe" },
      { name: "rel", label: "Relação", ph: "Ex.: Família, Amigo, Namorada" },
      { name: "birthday", label: "Aniversário", type: "date" },
      { name: "notes", label: "Gostos e lembretes", ph: "Ex.: ama café coado, gosta de orquídea" },
      { name: "gifts", label: "Ideias de presente (uma por linha)", type: "textarea" },
    ],
    onSave: (d) => { if (p) Object.assign(p, d); else S.people.push({ id: uid(), ...d }); },
    onDelete: p ? () => { S.people = S.people.filter((x) => x !== p); } : null,
  });
}
ACTS.editPerson = (id) => personForm(find("people", id));

// ================= Leitura e filmes (substitui a tela "Pra ver e ler") =================
VIEWS.watch = () => {
  const t = today(), k = sub.watch || "Todos";
  const KINDS = { Filme: "🎬", Série: "📺", Livro: "📖", Outro: "✨" };
  const books = S.watch.filter((x) => x.kind === "Livro");
  const reading = books.filter((x) => !x.done && x.startDate);
  const readYear = books.filter((x) => x.done && (x.doneAt || "").startsWith(t.slice(0, 4))).length;
  const pages = books.reduce((a, x) => a + (x.done ? x.total || 0 : x.page || 0), 0);
  let html = "";
  if (k === "Todos" || k === "Livro") {
    html += `<div class="stat4"><div class="card stat"><div class="s">Livros</div><div class="v">${books.length}</div></div><div class="card stat"><div class="s">Lendo</div><div class="v">${reading.length}</div></div><div class="card stat"><div class="s">Lidos ${t.slice(0, 4)}</div><div class="v">${readYear}${S.readGoal ? `<small class="s">/${S.readGoal}</small>` : ""}</div></div><div class="card stat"><div class="s">Páginas</div><div class="v">${pages}</div></div></div>
      <button class="link" data-act="readGoal">${S.readGoal ? `Desafio: ${S.readGoal} livros em ${t.slice(0, 4)} — alterar` : "🎯 Criar desafio de leitura do ano"}</button>`;
    if (reading.length) html += `<h2>Lendo agora</h2>` + reading.map((x) => {
      const pct = x.total ? Math.min(100, Math.round((x.page / x.total) * 100)) : 0;
      const days = Math.max(1, dDiff(x.startDate || t, t)), pace = ((x.page || 0) - (x.startPage || 0)) / days;
      const rem = x.total ? x.total - x.page : 0, eta = pace > 0 && rem > 0 ? addDays(t, Math.ceil(rem / pace)) : null;
      return `<div class="card"><div class="row"><span style="font-size:28px">📖</span><div class="grow" data-act="editWatch" data-id="${x.id}"><div class="t">${esc(x.title)}</div><div class="s">${x.note ? esc(x.note) + " · " : ""}Pág. ${x.page || 0}${x.total ? "/" + x.total : ""}</div></div>${x.total ? `<span class="pill gold">${pct}%</span>` : ""}</div>
        ${x.total ? `<div class="bar"><i style="width:${pct}%;background:var(--gold)"></i></div>` : ""}
        ${pace > 0 ? `<div class="s" style="margin-top:6px">Ritmo: ${kg(pace)} págs/dia${eta ? ` · termina em ${fmtD(eta)}` : ""}</div>` : ""}
        ${(x.quotes || []).slice(-2).map((q) => `<div class="quote s" style="margin-top:8px">“${esc(q)}”</div>`).join("")}
        <div class="row" style="gap:8px;border:0;padding:0;margin-top:10px"><button class="btn sm grow" data-act="bookPage" data-id="${x.id}">Atualizar página</button><button class="btn ghost sm" data-act="addQuote" data-id="${x.id}">+ Citação</button></div></div>`;
    }).join("");
  }
  const list = S.watch.filter((x) => (k === "Todos" || x.kind === k) && !reading.includes(x));
  const pend = list.filter((x) => !x.done), done = list.filter((x) => x.done).sort((a, b) => (b.doneAt || "").localeCompare(a.doneAt || ""));
  const row = (x) => `<div class="row ${x.done ? "done" : ""}"><button class="chk ${x.done ? "on" : ""}" data-act="watchToggle" data-id="${x.id}"></button><span>${KINDS[x.kind] || "✨"}</span><div class="grow" data-act="editWatch" data-id="${x.id}"><div class="t">${esc(x.title)}</div>${x.note ? `<div class="s">${esc(x.note)}</div>` : ""}</div>${x.rating ? `<span class="s nowrap" style="color:var(--gold)">${"★".repeat(x.rating)}</span>` : x.kind === "Livro" && !x.done ? `<button class="btn ghost sm" data-act="startBook" data-id="${x.id}">Começar</button>` : ""}</div>`;
  html = chips("watch", ["Todos", "Livro", "Filme", "Série", "Outro"].map((x) => [x, x === "Todos" ? x : KINDS[x] + " " + x]), k) + html;
  html += `<h2>Na fila</h2><div class="card">${pend.length ? pend.map(row).join("") : `<div class="empty">Nada na fila. Toque no + ou fale “quero assistir Duna”.</div>`}</div>`;
  if (done.length) html += `<h2>Já vi / já li</h2><div class="card">${done.slice(0, 30).map(row).join("")}</div>`;
  return { title: "Leitura e filmes", sub: "Livros, filmes e séries", html, fab: () => watchForm() };
};
watchForm = function (w) {
  openForm({
    title: w ? "Editar" : "Adicionar", values: w ? { ...w, rating: w.rating ? String(w.rating) : "", total: w.total ? String(w.total) : "" } : { kind: sub.watch && sub.watch !== "Todos" ? sub.watch : "Livro" },
    fields: [
      { name: "title", label: "Nome", ph: "Ex.: O Cortiço", req: true },
      { name: "kind", label: "Tipo", type: "select", options: ["Livro", "Filme", "Série", "Outro"] },
      { name: "note", label: "Autor / onde assistir (opcional)", ph: "Ex.: Aluísio Azevedo, Netflix" },
      { name: "total", label: "Total de páginas (livros)", type: "num" },
      ...(w?.done ? [{ name: "rating", label: "Nota (1 a 5)", type: "num" }] : []),
    ],
    onSave: (d) => {
      d.total = Math.max(0, Math.round(d.total || 0));
      if (d.rating !== undefined) d.rating = Math.min(5, Math.max(0, Math.round(d.rating)));
      if (w) Object.assign(w, d); else S.watch.push({ id: uid(), done: false, page: 0, quotes: [], ...d });
    },
    onDelete: w ? () => { S.watch = S.watch.filter((x) => x !== w); } : null,
  });
};
ACTS.startBook = (id) => { const x = find("watch", id); x.startDate = today(); x.startPage = x.page || 0; x.page ||= 0; if (!x.total) { persist(); ACTS.bookPage(id); return; } save("Boa leitura 📖"); };
ACTS.bookPage = (id) => {
  const x = find("watch", id);
  openForm({
    title: x.title, saveLabel: "Atualizar",
    values: { page: String(x.page || ""), total: x.total ? String(x.total) : "" },
    fields: [{ name: "page", label: "Em que página você está?", type: "num", req: true }, { name: "total", label: "Total de páginas", type: "num" }],
    onSave: (d) => {
      if (!x.startDate) { x.startDate = today(); x.startPage = 0; }
      x.total = Math.max(0, Math.round(d.total || x.total || 0));
      x.page = Math.max(0, Math.round(d.page));
      if (x.total && x.page >= x.total) { x.page = x.total; x.done = true; x.doneAt = today(); setTimeout(() => toast("Livro terminado! 🎉📚"), 100); }
    },
  });
};
ACTS.addQuote = (id) => textForm("Nova citação", "Trecho que você gostou", "Ex.: …", (txt) => { const x = find("watch", id); (x.quotes ||= []).push(txt); });
ACTS.readGoal = () => openForm({
  title: "Desafio de leitura", values: { n: S.readGoal ? String(S.readGoal) : "" },
  fields: [{ name: "n", label: `Quantos livros você quer ler em ${today().slice(0, 4)}?`, type: "num", ph: "Ex.: 12" }],
  onSave: (d) => { S.readGoal = Math.max(0, Math.round(d.n)); },
});

// ================= Diário: frase e gratidão =================
HOOK.diario = (t) => {
  const g = S.grat[t] || ["", "", ""];
  const days = Object.keys(S.grat).filter((d) => S.grat[d].some(Boolean)).length;
  return `<div class="card quote">“${fraseDoDia(t)}”<div class="s" style="font-style:normal;margin-top:4px">Frase do dia</div></div>
    <h2>Gratidão <span>${plural(days, "dia", "dias")}</span></h2>
    <form class="card" data-form="grat"><div class="s" style="margin-bottom:8px">3 coisas boas de hoje:</div>
      ${[0, 1, 2].map((i) => `<input class="field" name="g${i}" value="${esc(g[i] || "")}" placeholder="${["Ex.: almoço com a família", "Ex.: consegui treinar", "Ex.: o sol de hoje"][i]}" style="margin-bottom:8px" autocomplete="off">`).join("")}
      <button class="btn ghost" style="width:100%">Salvar gratidão</button></form>`;
};
document.addEventListener("submit", (e) => {
  const f = e.target.dataset?.form; if (!f) return;
  if (f === "grat") { const t = today(); S.grat[t] = [0, 1, 2].map((i) => e.target.elements["g" + i].value.trim()); save("Gratidão salva 🙏"); }
  else if (f === "pack") { const v = e.target.elements.novo.value.trim(); const tr = find("trips", sub.tripId); if (v && tr) { splitItems(v).forEach((x) => tr.pack.push({ id: uid(), text: x, done: false })); save(); } }
  else if (f === "beautyam" || f === "beautypm") { const v = e.target.elements.novo.value.trim(); if (v) { S.beauty[f.slice(6)].push({ id: uid(), text: v }); save(); } }
});

// ================= Dieta =================
const MEALS = [["cafe", "☀️ Café da manhã"], ["almoco", "🍽️ Almoço"], ["lanche", "🍎 Lanche"], ["janta", "🌙 Janta"], ["ceia", "🌜 Ceia"]];
VIEWS.dieta = () => {
  const t = today(), tab = sub.dieta || "menu";
  let html = seg("dieta", [["menu", "Cardápio"], ["jejum", "Jejum"], ["rec", "Receitas"]], tab);
  let fab = null;
  if (tab === "menu") {
    const dsel = sub.menuDay != null ? +sub.menuDay : dow(t);
    html += `<div class="chips">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button class="chip ${i === dsel ? "on" : ""}" data-act="sub" data-id="menuDay" data-v="${i}">${WD[i]}${i === dow(t) ? " •" : ""}</button>`).join("")}</div>`;
    const m = S.menu[dsel] || {};
    html += `<div class="card">${MEALS.map(([k, l]) => `<div class="row" data-act="editMeal" data-id="${k}" data-day="${dsel}"><div class="grow"><div class="t">${l}</div><div class="s" style="white-space:pre-wrap">${m[k] ? esc(m[k]) : "Toque pra definir"}</div></div><span class="s">›</span></div>`).join("")}</div>
      <div class="row" style="gap:8px"><button class="btn ghost grow" data-act="copyMenu" data-id="${dsel}">Copiar pra outro dia</button><button class="btn danger" data-act="clearMenu" data-id="${dsel}">Limpar</button></div>`;
  } else if (tab === "jejum") {
    const F = S.fast;
    if (F.start) {
      const el = Date.now() - F.start;
      html += `<div class="card center" style="margin-top:12px;padding:22px 16px"><div class="s">Jejum em andamento · meta ${F.goal}h</div><div id="fastTime" style="font-size:40px;font-weight:700;margin:6px 0">${hm(el)}</div><div class="bar"><i id="fastBar" style="width:${Math.min(100, (el / (F.goal * 36e5)) * 100)}%"></i></div><div class="s" style="margin-top:8px">Começou ${new Date(F.start).toLocaleString("pt-BR", { weekday: "short", hour: "2-digit", minute: "2-digit" })} · termina às ${new Date(F.start + F.goal * 36e5).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div><button class="btn" style="width:100%;margin-top:14px" data-act="fastStop">Encerrar jejum</button></div>`;
    } else {
      html += `<div class="card" style="margin-top:12px"><div class="t">Começar um jejum</div><div class="chips">${[12, 14, 16, 18, 20, 24].map((h) => `<button class="chip ${F.goal === h ? "on" : ""}" data-act="fastGoal" data-id="${h}">${h}h</button>`).join("")}</div><button class="btn" style="width:100%" data-act="fastStart">▶ Começar agora (${F.goal}h)</button></div>`;
    }
    const hist = [...F.hist].reverse().slice(0, 10);
    if (hist.length) html += `<h2>Histórico</h2><div class="card">${hist.map((x) => { const dur = x.end - x.start, ok = dur >= x.goal * 36e5; return `<div class="row"><span>${ok ? "✅" : "⏹️"}</span><div class="grow"><div class="t">${hm(dur)}</div><div class="s">${new Date(x.start).toLocaleDateString("pt-BR")} · meta ${x.goal}h</div></div></div>`; }).join("")}</div>`;
  } else {
    html += S.recipes.length ? S.recipes.map((r) => `<div class="card"><div class="row"><div class="grow" data-act="editRecipe" data-id="${r.id}"><div class="t">🍲 ${esc(r.name)}</div><div class="s">${r.time ? esc(r.time) + " · " : ""}${plural((r.ingredients || "").split("\n").filter(Boolean).length, "ingrediente", "ingredientes")}</div></div></div>
      ${r.ingredients ? `<div class="s" style="white-space:pre-wrap;margin-top:8px">${esc(r.ingredients)}</div>` : ""}
      ${r.steps ? `<details style="margin-top:8px"><summary class="s" style="cursor:pointer">Modo de preparo</summary><div class="s" style="white-space:pre-wrap;margin-top:6px">${esc(r.steps)}</div></details>` : ""}
      <button class="link" data-act="recipeShop" data-id="${r.id}" style="margin-top:6px">🛒 Ingredientes pra lista de mercado</button></div>`).join("") : `<div class="card empty" style="margin-top:12px">Guarde suas receitas favoritas no +.</div>`;
    fab = () => recipeForm();
  }
  return { title: "Dieta", sub: "Cardápio da semana, jejum e receitas", html, fab };
};
ACTS.editMeal = (k, el) => {
  const d = +el.dataset.day; const label = MEALS.find((x) => x[0] === k)[1];
  openForm({ title: `${label} — ${WD[d]}`, values: { v: S.menu[d]?.[k] || "" }, fields: [{ name: "v", label: "O que comer", type: "textarea", ph: "Ex.: 2 ovos mexidos, 1 fatia de pão integral, mamão" }], onSave: (x) => { (S.menu[d] ||= {})[k] = x.v; } });
};
ACTS.copyMenu = (id) => openForm({
  title: `Copiar cardápio de ${WD[id]}`, values: { days: "" },
  fields: [{ name: "days", label: "Pra quais dias?", type: "days" }],
  onSave: (x) => { const ds = x.days || [0, 1, 2, 3, 4, 5, 6]; ds.forEach((d) => { if (d !== +id) S.menu[d] = { ...(S.menu[id] || {}) }; }); setTimeout(() => toast("Cardápio copiado ✓"), 100); },
});
ACTS.clearMenu = (id) => { if (confirm(`Limpar o cardápio de ${WD[id]}?`)) { delete S.menu[id]; save(); } };
ACTS.fastGoal = (h) => { S.fast.goal = +h; save(); };
ACTS.fastStart = () => { S.fast.start = Date.now(); save("Jejum iniciado ⏳"); };
ACTS.fastStop = () => {
  const F = S.fast, dur = Date.now() - F.start;
  if (!confirm(`Encerrar o jejum com ${hm(dur)}?`)) return;
  F.hist.push({ start: F.start, end: Date.now(), goal: F.goal }); F.start = null;
  save(dur >= F.goal * 36e5 ? "Meta de jejum batida! 🎉" : "Jejum encerrado");
};
ACTS.openFast = () => { sub.dieta = "jejum"; ACTS.go("dieta"); };
function recipeForm(r) {
  openForm({
    title: r ? "Editar receita" : "Nova receita", values: r || {},
    fields: [
      { name: "name", label: "Nome", req: true, ph: "Ex.: Panqueca de banana" },
      { name: "time", label: "Tempo de preparo", ph: "Ex.: 15 min" },
      { name: "ingredients", label: "Ingredientes (um por linha)", type: "textarea", ph: "2 ovos\n1 banana\n2 colheres de aveia" },
      { name: "steps", label: "Modo de preparo", type: "textarea" },
    ],
    onSave: (d) => { if (r) Object.assign(r, d); else S.recipes.push({ id: uid(), ...d }); },
    onDelete: r ? () => { S.recipes = S.recipes.filter((x) => x !== r); } : null,
  });
}
ACTS.editRecipe = (id) => recipeForm(find("recipes", id));
ACTS.recipeShop = (id) => {
  const r = find("recipes", id), items = (r.ingredients || "").split("\n").map((x) => x.trim()).filter(Boolean);
  items.forEach((text) => { if (!S.shop.some((s) => !s.done && norm(s.text) === norm(text))) S.shop.push({ id: uid(), text, done: false }); });
  save(`🛒 ${plural(items.length, "item adicionado", "itens adicionados")} à lista`);
};

// ================= Viagens =================
const TRIP_ST = [["sonho", "💭 Sonho"], ["planejando", "🗺️ Planejando"], ["proxima", "✈️ Próxima"], ["visitado", "✅ Visitado"]];
VIEWS.viagens = () => {
  const countries = new Set(S.trips.filter((x) => x.status === "visitado" && x.country).map((x) => norm(x.country))).size;
  let html = `<div class="stat3"><div class="card stat"><div class="s">Destinos</div><div class="v">${S.trips.length}</div></div><div class="card stat"><div class="s">Visitados</div><div class="v">${S.trips.filter((x) => x.status === "visitado").length}</div></div><div class="card stat"><div class="s">Países</div><div class="v">${countries}</div></div></div>`;
  html += S.trips.length ? TRIP_ST.map(([k, l]) => {
    const list = S.trips.filter((x) => x.status === k); if (!list.length) return "";
    return `<h2>${l} <span>${list.length}</span></h2><div class="card">${list.map((x) => { const spent = (x.costs || []).reduce((a, c) => a + c.val, 0); return `<div class="row" data-act="openTrip" data-id="${x.id}"><div class="grow"><div class="t">${esc(x.dest)}</div><div class="s">${[x.country, x.date ? fmtD(x.date) + "/" + x.date.slice(2, 4) : "", x.budget ? `${brl(spent)} de ${brl(x.budget)}` : ""].filter(Boolean).map(esc).join(" · ")}</div></div>${x.rating ? `<span style="color:var(--gold)">${"★".repeat(x.rating)}</span>` : `<span class="s">›</span>`}</div>`; }).join("")}</div>`;
  }).join("") : `<div class="card empty">Pra onde você quer ir? Toque no + e comece sua lista de destinos.</div>`;
  return { title: "Viagens", sub: "Destinos, roteiro, mala e gastos", html, fab: () => tripForm() };
};
VIEWS.viagem = () => {
  const x = find("trips", sub.tripId);
  if (!x) { view = "viagens"; return VIEWS.viagens(); }
  x.pack ||= []; x.costs ||= [];
  const spent = x.costs.reduce((a, c) => a + c.val, 0);
  const packed = x.pack.filter((p) => p.done).length;
  let html = back("viagens", "Viagens") + `<div class="card"><div class="row"><span style="font-size:30px">✈️</span><div class="grow"><div class="t" style="font-size:19px">${esc(x.dest)}</div><div class="s">${[x.country, TRIP_ST.find((s) => s[0] === x.status)?.[1], x.date ? fmtD(x.date) + "/" + x.date.slice(0, 4) : ""].filter(Boolean).join(" · ")}</div></div><button class="link" data-act="editTrip" data-id="${x.id}">Editar</button></div>
    ${x.notes ? `<div class="s" style="white-space:pre-wrap;margin-top:8px">${esc(x.notes)}</div>` : ""}
    ${x.status === "visitado" ? `<div class="row" style="border:0;margin-top:6px;padding:0;gap:4px">${[1, 2, 3, 4, 5].map((i) => `<button class="link" style="font-size:24px;color:${i <= (x.rating || 0) ? "var(--gold)" : "var(--line)"}" data-act="tripRate" data-id="${i}">★</button>`).join("")}</div>` : ""}</div>`;
  html += `<h2>💰 Orçamento <button class="link" data-act="tripCost">+ Gasto</button></h2><div class="card">${x.budget ? `<div class="row" style="justify-content:space-between"><span class="t">${brl(spent)} de ${brl(x.budget)}</span><span class="s">${brl(x.budget - spent)} sobrando</span></div><div class="bar"><i style="width:${Math.min(100, (spent / x.budget) * 100)}%;${spent > x.budget ? "background:var(--red)" : ""}"></i></div>` : `<div class="s">Defina um orçamento em Editar.</div>`}
    ${x.costs.map((c) => `<div class="row"><div class="grow"><div class="t">${esc(c.desc)}</div></div><span class="t">${brl(c.val)}</span><button class="link s" data-act="delCost" data-id="${c.id}">✕</button></div>`).join("")}</div>`;
  html += `<h2>🧳 Mala <span>${packed}/${x.pack.length}</span></h2><form class="row card" data-form="pack"><input name="novo" placeholder="Adicionar item (ex.: carregador, protetor)…" autocomplete="off" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:16px;color:var(--ink);outline:none"><button class="btn sm">Add</button></form>
    <div class="card">${x.pack.length ? x.pack.map((p) => `<div class="row ${p.done ? "done" : ""}"><button class="chk ${p.done ? "on" : ""}" data-act="packToggle" data-id="${p.id}"></button><div class="grow t">${esc(p.text)}</div><button class="link s" data-act="delPack" data-id="${p.id}">✕</button></div>`).join("") : `<div class="empty">Monte a lista do que levar.</div>`}
    ${x.pack.length ? "" : `<button class="btn ghost" style="width:100%" data-act="packBasic">Usar lista básica</button>`}</div>`;
  return { title: x.dest, sub: "Viagem", html };
};
function tripForm(x) {
  openForm({
    title: x ? "Editar viagem" : "Novo destino", values: x ? { ...x, budget: money2(x.budget) } : { status: "sonho" },
    fields: [
      { name: "dest", label: "Destino", req: true, ph: "Ex.: Jericoacoara" },
      { name: "country", label: "País", ph: "Ex.: Brasil" },
      { name: "status", label: "Status", type: "select", options: TRIP_ST.map((s) => s[0]) },
      { name: "date", label: "Data da viagem", type: "date" },
      { name: "budget", label: "Orçamento (R$)", type: "money" },
      { name: "notes", label: "Roteiro e anotações", type: "textarea", ph: "Ex.: Dia 1 — praia; Dia 2 — passeio de buggy" },
    ],
    onSave: (d) => { if (x) Object.assign(x, d); else S.trips.push({ id: uid(), pack: [], costs: [], ...d }); },
    onDelete: x ? () => { S.trips = S.trips.filter((y) => y !== x); view = "viagens"; } : null,
  });
}
ACTS.openTrip = (id) => { sub.tripId = id; ACTS.go("viagem"); };
ACTS.editTrip = (id) => tripForm(find("trips", id));
ACTS.tripRate = (n) => { const x = find("trips", sub.tripId); x.rating = x.rating === +n ? 0 : +n; save(); };
ACTS.tripCost = () => openForm({ title: "Novo gasto da viagem", fields: [{ name: "desc", label: "Com o quê?", req: true, ph: "Ex.: Hotel, passagem" }, { name: "val", label: "Valor (R$)", type: "money", req: true }], onSave: (d) => { if (d.val <= 0) return false; find("trips", sub.tripId).costs.push({ id: uid(), ...d }); } });
ACTS.delCost = (id) => { const x = find("trips", sub.tripId); x.costs = x.costs.filter((c) => c.id !== id); save(); };
ACTS.packToggle = (id) => { const p = find("trips", sub.tripId).pack.find((y) => y.id === id); p.done = !p.done; save(); };
ACTS.delPack = (id) => { const x = find("trips", sub.tripId); x.pack = x.pack.filter((p) => p.id !== id); save(); };
ACTS.packBasic = () => { const x = find("trips", sub.tripId); ["Documentos", "Carregador", "Escova e pasta de dente", "Remédios", "Roupas", "Roupa de baixo", "Pijama", "Chinelo", "Protetor solar", "Óculos de sol"].forEach((text) => x.pack.push({ id: uid(), text, done: false })); save(); };

// ================= Beleza =================
const SKIN = ["Seca", "Oleosa", "Normal", "Acne", "Ótima"];
VIEWS.beleza = () => {
  const t = today(), B = S.beauty, done = B.done[t] || {};
  const all = [...B.am, ...B.pm];
  let st = 0; for (let d = t, i = 0; i < 400; i++, d = addDays(d, -1)) { const dn = B.done[d] || {}; if (all.length && all.every((x) => dn[x.id])) st++; else if (d !== t) break; }
  const block = (k, title, ph) => {
    const list = B[k], n = list.filter((x) => done[x.id]).length;
    return `<h2>${title} <span>${n}/${list.length}</span></h2><div class="card">${list.map((x) => `<div class="row ${done[x.id] ? "done" : ""}"><button class="chk ${done[x.id] ? "on" : ""}" data-act="beautyToggle" data-id="${x.id}"></button><div class="grow t">${esc(x.text)}</div><button class="link s" data-act="beautyDel" data-id="${x.id}" data-v="${k}">✕</button></div>`).join("")}
      <form class="row" data-form="beauty${k}" ${list.length ? "" : 'style="border:0;margin:0;padding:0"'}><input name="novo" placeholder="${ph}" autocomplete="off" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:15px;color:var(--ink);outline:none"><button class="btn sm">+</button></form></div>`;
  };
  const html = `<div class="card"><div class="row"><div class="grow"><div class="t">Como está sua pele hoje?</div><div class="s">${st ? `🔥 ${plural(st, "dia", "dias")} de rotina completa` : "Complete a rotina pra começar a sequência"}</div></div></div>
      <div class="chips" style="margin-top:8px;padding-bottom:0">${SKIN.map((s) => `<button class="chip ${B.skin[t] === s ? "on" : ""}" data-act="skin" data-id="${s}">${s}</button>`).join("")}</div></div>
    ${block("am", "☀️ Rotina da manhã", "Ex.: Limpeza, Vitamina C, Protetor")}
    ${block("pm", "🌙 Rotina da noite", "Ex.: Demaquilante, Sérum, Hidratante")}
    <h2>Diário da pele</h2><div class="card"><div class="dots">${Array.from({ length: 14 }, (_, i) => addDays(t, i - 13)).map((d) => `<div class="dot" title="${fmtD(d)}" style="display:grid;place-items:center;font-size:10px;${B.skin[d] ? "background:var(--accent-soft);color:var(--accent)" : ""}">${B.skin[d] ? B.skin[d].slice(0, 3) : ""}</div>`).join("")}</div></div>`;
  return { title: "Beleza", sub: "Rotina de manhã e de noite", html };
};
ACTS.beautyToggle = (id) => { const t = today(), d = (S.beauty.done[t] ||= {}); if (d[id]) delete d[id]; else d[id] = true; save(); };
ACTS.beautyDel = (id, el) => { const k = el.dataset.v; S.beauty[k] = S.beauty[k].filter((x) => x.id !== id); save(); };
ACTS.skin = (s) => { const t = today(); if (S.beauty.skin[t] === s) delete S.beauty.skin[t]; else S.beauty.skin[t] = s; save(); };

// ================= Casa: despensa e manutenção =================
HOOK.casaTab = (tab, html) => {
  const t = today();
  if (tab === "despensa") {
    const list = [...S.pantry].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    html += `<div class="s" style="margin:0 4px 8px">Quando um item chega no mínimo, ele vai sozinho pra lista de mercado.</div><div class="card">${list.length ? list.map((p) => { const low = p.qty <= p.min; return `<div class="row"><div class="grow" data-act="editPantry" data-id="${p.id}"><div class="t">${esc(p.name)}</div><div class="s ${low ? "neg" : ""}">${low ? "Acabando · " : ""}mínimo ${p.min}</div></div><button class="btn ghost sm" data-act="pantry" data-id="${p.id}" data-v="-1">−</button><span class="t" style="min-width:26px;text-align:center">${p.qty}</span><button class="btn ghost sm" data-act="pantry" data-id="${p.id}" data-v="1">+</button></div>`; }).join("") : `<div class="empty">Controle o que tem em casa: arroz, café, papel higiênico…</div>`}</div>`;
    return { title: "Casa", sub: "Despensa", html, fab: () => pantryForm() };
  }
  const list = S.maint.map((m) => ({ m, due: m.last ? addDays(m.last, m.every) : t })).sort((a, b) => a.due.localeCompare(b.due));
  html += `<div class="card">${list.length ? list.map(({ m, due }) => { const d = dDiff(t, due); return `<div class="row"><div class="grow" data-act="editMaint" data-id="${m.id}"><div class="t">${esc(m.text)}</div><div class="s">A cada ${everyLabel(m.every)}${m.last ? " · última: " + fmtD(m.last) + "/" + m.last.slice(2, 4) : ""}</div></div>${d < 0 ? `<span class="pill red">Atrasada ${-d}d</span>` : d === 0 ? `<span class="pill red">Hoje</span>` : `<span class="pill ${d <= 7 ? "gold" : ""}">em ${d}d</span>`}<button class="btn sm" data-act="maintDone" data-id="${m.id}">Feito</button></div>`; }).join("") : `<div class="empty">Trocar filtro de água, revisar o carro, limpar o ar-condicionado… Toque no +.</div>`}</div>`;
  return { title: "Casa", sub: "Manutenção", html, fab: () => maintForm() };
};
const EVERY = [[7, "semana"], [15, "15 dias"], [30, "mês"], [60, "2 meses"], [90, "3 meses"], [180, "6 meses"], [365, "ano"]];
const everyLabel = (n) => (EVERY.find((e) => e[0] === n) || [n, n + " dias"])[1];
function pantryForm(p) {
  openForm({
    title: p ? "Editar item" : "Novo item da despensa", values: p ? { ...p, qty: String(p.qty), min: String(p.min) } : { qty: "1", min: "1" },
    fields: [{ name: "name", label: "Item", req: true, ph: "Ex.: Café" }, { name: "qty", label: "Quantos tem agora", type: "num" }, { name: "min", label: "Avisar quando chegar em", type: "num" }],
    onSave: (d) => { d.qty = Math.max(0, Math.round(d.qty)); d.min = Math.max(0, Math.round(d.min)); if (p) Object.assign(p, d); else S.pantry.push({ id: uid(), ...d }); },
    onDelete: p ? () => { S.pantry = S.pantry.filter((x) => x !== p); } : null,
  });
}
ACTS.editPantry = (id) => pantryForm(find("pantry", id));
ACTS.pantry = (id, el) => {
  const p = find("pantry", id); p.qty = Math.max(0, p.qty + Number(el.dataset.v));
  let msg = null;
  if (p.qty <= p.min && !S.shop.some((s) => !s.done && norm(s.text) === norm(p.name))) { S.shop.push({ id: uid(), text: p.name, done: false }); msg = `🛒 ${p.name} foi pra lista de mercado`; }
  save(msg);
};
function maintForm(m) {
  openForm({
    title: m ? "Editar manutenção" : "Nova manutenção", values: m ? { ...m, every: everyLabel(m.every) } : { every: "mês" },
    fields: [{ name: "text", label: "O quê?", req: true, ph: "Ex.: Trocar o filtro de água" }, { name: "every", label: "Repetir a cada", type: "select", options: EVERY.map((e) => e[1]) }, { name: "last", label: "Última vez que fez (opcional)", type: "date" }],
    onSave: (d) => { d.every = (EVERY.find((e) => e[1] === d.every) || [30])[0]; if (m) Object.assign(m, d); else S.maint.push({ id: uid(), ...d }); },
    onDelete: m ? () => { S.maint = S.maint.filter((x) => x !== m); } : null,
  });
}
ACTS.editMaint = (id) => maintForm(find("maint", id));
ACTS.maintDone = (id) => { find("maint", id).last = today(); save("Feito ✓"); };

// ================= Trabalho =================
VIEWS.trabalho = () => {
  const t = today(), C = S.career, cnt = C.counts[t] || {};
  const days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
  const f = S.focus[t] || { n: 0, min: 0 };
  let html = `<div class="card row" data-act="go" data-id="foco"><span style="font-size:26px">⏱️</span><div class="grow"><div class="t">Foco (Pomodoro)</div><div class="s">${f.n} sessões · ${f.min} min hoje</div></div><span class="s">›</span></div>
    <h2>Hoje <button class="link" data-act="addPhase">+ Contador</button></h2>`;
  html += C.phases.length ? C.phases.map((p) => `<div class="card"><div class="row"><div class="grow" data-act="editPhase" data-id="${p.id}"><div class="t">${esc(p.name)}</div><div class="s">Semana: ${days.reduce((a, d) => a + (C.counts[d]?.[p.id] || 0), 0)}</div></div><button class="btn ghost sm" data-act="phase" data-id="${p.id}" data-v="-1" style="width:40px">−</button><span style="font-size:24px;font-weight:700;min-width:40px;text-align:center">${cnt[p.id] || 0}</span><button class="btn sm" data-act="phase" data-id="${p.id}" data-v="1" style="width:40px">+</button></div></div>`).join("")
    : `<div class="card empty">Crie contadores: prospecção, follow-up, entregas, ligações…</div>`;
  if (C.phases.length) {
    const max = Math.max(1, ...days.map((d) => C.phases.reduce((a, p) => a + (C.counts[d]?.[p.id] || 0), 0)));
    html += `<h2>Últimos 7 dias</h2><div class="card"><div class="chart" style="height:110px">${days.map((d) => { const v = C.phases.reduce((a, p) => a + (C.counts[d]?.[p.id] || 0), 0); return `<div class="col"><div class="bars"><i style="width:70%;max-width:26px;background:var(--accent);height:${(v / max) * 100}%"></i></div><span>${d === t ? "hoje" : WD[dow(d)].slice(0, 3)}</span></div>`; }).join("")}</div></div>`;
  }
  html += `<div class="s center">Dica: fale “prospectei 5” ou “fiz 3 follow-ups”.</div>`;
  return { title: "Trabalho", sub: "Foco do dia e contadores", html };
};
ACTS.phase = (id, el) => { const t = today(), c = (S.career.counts[t] ||= {}); c[id] = Math.max(0, (c[id] || 0) + Number(el.dataset.v)); save(); };
ACTS.addPhase = () => textForm("Novo contador", "Nome", "Ex.: Ligações", (name) => S.career.phases.push({ id: uid(), name }));
ACTS.editPhase = (id) => {
  const p = S.career.phases.find((x) => x.id === id);
  openForm({ title: "Editar contador", values: { name: p.name }, fields: [{ name: "name", label: "Nome", req: true }], onSave: (d) => { p.name = d.name; }, onDelete: () => { S.career.phases = S.career.phases.filter((x) => x !== p); } });
};

// ================= Comandos de voz extras =================
CMD_EXTRA.push((st) => {
  const n = st.n, t = today();
  let m;
  // Ideia
  if ((m = /^(?:anota(?:r)?\s+)?(?:uma\s+)?(?:ideia|pensamento|insight)\s*[:,-]?\s+(.+)$/.exec(n))) {
    const txt = st.o.slice(n.length - m[1].length).trim();
    S.ideas.push({ id: uid(), text: txt[0].toUpperCase() + txt.slice(1), date: t, time: nowHM() });
    return `💡 Ideia anotada: ${txt}`;
  }
  // Tarefa
  if ((m = /^(?:nova\s+|adiciona(?:r)?\s+(?:uma\s+)?)?tarefa\s*[:,-]?\s+(.+)$/.exec(n))) {
    take(st, /^(?:nova\s+|adiciona(?:r)?\s+(?:uma\s+)?)?tarefa\s*[:,-]?\s*/);
    const due = takeDate(st);
    const urgent = !!take(st, /\b(?:urgente|importante)\b/);
    const txt = rest(st);
    if (txt) { S.tasks.push({ id: uid(), text: txt, due: due || "", prio: urgent ? "alta" : "normal", done: false }); return `✅ Tarefa: ${txt}${due ? " · " + (due === t ? "hoje" : fmtD(due)) : ""}`; }
  }
  // Remédio tomado
  if (/\b(tomei|tomar|tomado)\b/.test(n) && S.meds.length) {
    const med = S.meds.find((x) => norm(x.name).split(/\s+/).filter((w) => w.length > 2 && !/^\d/.test(w)).some((w) => n.includes(w)));
    if (med) { return takeMed(med) ? `💊 ${med.name} tomado${med.stock !== "" && med.stock != null ? ` (restam ${med.stock})` : ""}` : `💊 ${med.name} já estava marcado hoje`; }
  }
  // Contadores de trabalho
  if (!/\b(gastei|paguei|recebi|reais|real|r\$)\b/.test(n) && (m = /\b(\d{1,3})\b/.exec(n))) {
    const ph = S.career.phases.find((p) => { const k = norm(p.name).replace(/[^a-z]/g, "").slice(0, 5); return k.length >= 4 && n.replace(/[^a-z]/g, "").includes(k); });
    if (ph && /\b(fiz|prospectei|mandei|entreguei|liguei|enviei|realizei|mais|\+)\b|^\d/.test(n)) {
      const c = (S.career.counts[t] ||= {}); c[ph.id] = (c[ph.id] || 0) + +m[1];
      return `💼 ${ph.name}: +${m[1]} (hoje: ${c[ph.id]})`;
    }
  }
  // Jejum
  if (/\b(comecei|comecar|iniciar|inicia|começa)\b.*\bjejum\b/.test(n) || /^jejum$/.test(n.trim())) { if (!S.fast.start) { S.fast.start = Date.now(); return `⏳ Jejum de ${S.fast.goal}h iniciado`; } }
  if (/\b(terminei|encerrei|encerrar|acabei|quebrei)\b.*\bjejum\b/.test(n) && S.fast.start) {
    const dur = Date.now() - S.fast.start; S.fast.hist.push({ start: S.fast.start, end: Date.now(), goal: S.fast.goal }); S.fast.start = null;
    return `⏳ Jejum encerrado: ${hm(dur)}`;
  }
  return null;
});
EXAMPLES.push("ideia: vender pra escolas", "tarefa: mandar orçamento amanhã", "tomei a vitamina D", "prospectei 5", "comecei o jejum");

// ================= Lembretes no calendário (extras) =================
HOOK.ics = (ev, t) => {
  let n = 0;
  S.meds.filter((m) => m.time).forEach((m) => { ev({ uid: `med-${m.id}`, title: `💊 Tomar ${m.name}`, lines: [`DTSTART:${t}T${m.time.replace(":", "")}00`, "DURATION:PT5M", "RRULE:FREQ=DAILY"] }); n++; });
  bdays().forEach((b) => { const d = b.next.replace(/-/g, ""); ev({ uid: `aniv-${b.id}`, title: `🎂 Aniversário: ${b.name}`, lines: [`DTSTART;VALUE=DATE:${d}`, "DURATION:P1D", "RRULE:FREQ=YEARLY"], trigger: "PT9H" }); n++; });
  S.tasks.filter((x) => !x.done && x.due && x.due >= today()).forEach((x) => { ev({ uid: `task-${x.id}`, title: `✅ ${x.text}`, lines: [`DTSTART;VALUE=DATE:${x.due.replace(/-/g, "")}`, "DURATION:P1D"], trigger: "PT9H" }); n++; });
  S.maint.forEach((m) => { const due = m.last ? addDays(m.last, m.every) : today(); if (due >= today()) { ev({ uid: `maint-${m.id}`, title: `🔧 ${m.text}`, lines: [`DTSTART;VALUE=DATE:${due.replace(/-/g, "")}`, "DURATION:P1D"], trigger: "PT9H" }); n++; } });
  return n;
};
