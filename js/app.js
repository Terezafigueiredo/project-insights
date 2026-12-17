/* Project Insights — Dashboard Executivo de Projetos
 * Aplicação 100% client-side. Sem dependências externas.
 * Fórmulas dos indicadores: docs/INDICADORES.md
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------- utilitários
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const DAY = 864e5;
  const VIDEO = new URLSearchParams(location.search).has('video');
  if (VIDEO) document.documentElement.classList.add('video');
  const REDUCE = !VIDEO && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n, d = 0) => (+n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pctTxt = (a, b) => b ? fmt(100 * a / b, 1) + '%' : '—';
  const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const monthLabel = ym => ym ? MONTHS[+ym.slice(5, 7) - 1] + '/' + ym.slice(2, 4) : '—';
  const todayISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

  /** Normaliza datas: número serial do Excel, dd/mm/aaaa ou aaaa-mm-dd → aaaa-mm-dd. */
  function iso(v) {
    if (v === '' || v == null) return '';
    if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(String(v))) {
      const n = Math.floor(+v);
      return n > 20000 && n < 80000 ? new Date((n - 25569) * DAY).toISOString().slice(0, 10) : '';
    }
    let t = String(v).trim().split(/[ T]/)[0];
    const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) t = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    return /^\d{4}-\d\d-\d\d$/.test(t) && isFinite(Date.parse(t)) ? t : '';
  }
  const br = s => s ? s.split('-').reverse().join('/') : '—';
  const diff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

  // ---------------------------------------------------------------- animação (rAF)
  const ease = p => 1 - Math.pow(1 - p, 3);
  function tween(ms, fn) {
    if (REDUCE || ms <= 0) { fn(1); return; }
    const t0 = performance.now();
    const step = () => { const p = Math.min(1, (performance.now() - t0) / ms); fn(ease(p)); if (p < 1) requestAnimationFrame(step); };
    fn(0); requestAnimationFrame(step);
  }
  const last = new Map();
  /** Anima de valor anterior → novo valor: larguras, alturas, números e arcos. */
  function animate(root) {
    const items = [...root.querySelectorAll('[data-anim]')].map(el => {
      const k = el.dataset.key, to = +el.dataset.v, to2 = +(el.dataset.o || 0);
      const [from, from2] = last.get(k) || [0, to2];
      last.set(k, [to, to2]);
      return { el, type: el.dataset.anim, from, to, from2, to2 };
    });
    tween(850, p => items.forEach(({ el, type, from, to, from2, to2 }) => {
      const v = from + (to - from) * p;
      if (type === 'w') el.style.width = v + '%';
      else if (type === 'h') el.style.height = v + '%';
      else if (type === 'n') el.textContent = fmt(v, +el.dataset.d || 0) + (el.dataset.suf || '');
      else if (type === 'arc') { el.setAttribute('stroke-dasharray', `${Math.max(0, v)} 1000`); el.setAttribute('stroke-dashoffset', from2 + (to2 - from2) * p); }
    }));
  }

  // ---------------------------------------------------------------- modelo de dados
  const FIELDS = {
    id: ['id', 'identificador', 'codigo', 'cod'],
    projeto: ['projeto', 'nome do projeto', 'nome'],
    area: ['area', 'area demandante'],
    categoria: ['categoria', 'tipo', 'programa'],
    prioridade: ['prioridade'],
    status: ['status', 'situacao'],
    equipe: ['equipe', 'time'],
    gerente: ['gerente', 'gestor', 'gerente do projeto', 'responsavel'],
    percentual: ['% de conclusao', 'percentual de conclusao', 'percentual', '% concluido'],
    inicio: ['data de inicio', 'inicio', 'data inicio'],
    prazo_original: ['prazo original', 'prazo inicial', 'fim planejado'],
    prazo_atualizado: ['prazo atualizado', 'prazo vigente', 'novo prazo'],
    conclusao: ['data de conclusao', 'conclusao', 'fim real'],
    ultima_atualizacao: ['ultima atualizacao', 'data do andamento', 'atualizado em'],
    descricao: ['descricao'],
    andamento: ['ultimo andamento', 'andamento', 'comentario'],
  };
  const ALIAS = new Map(Object.entries(FIELDS).flatMap(([k, list]) => list.map(a => [a, k])));

  const STATUS = [
    { k: 'done', label: 'Concluído', c: '#5B2D8E', re: /conclu|finaliz|entregue/ },
    { k: 'run', label: 'Em execução', c: '#9B7BE0', re: /execu|andamento/ },
    { k: 'pend', label: 'Pendente', c: '#C29A3F', re: /pend|aguard|suspen|paralis/ },
    { k: 'back', label: 'Backlog', c: '#E49BBB', re: /backlog|nao inici|planejad/ },
    { k: 'canc', label: 'Cancelado', c: '#8E8A99', re: /cancel/ },
  ];
  const ST = Object.fromEntries(STATUS.map(s => [s.label, s]));
  const statusColor = label => ST[label]?.c || '#CFCAD8';
  const PRIORITY = ['Crítica', 'Alta', 'Média', 'Baixa'];
  const FLAGS = ['Prazo vencido', 'Atualização há mais de 7 dias', 'Sem andamento registrado', 'Prazo prorrogado'];

  /** Converte as abas lidas em registros, detectando a linha de cabeçalho. */
  function sheetsToRows(sheets) {
    const rows = [], audit = [];
    let reference = '';
    for (const sh of sheets) {
      let head = null, count = 0;
      for (const { n, cells } of sh.rows) {
        if (!head) {
          const map = {};
          cells.forEach((c, i) => { const k = ALIAS.get(norm(c)); if (k && !(k in map)) map[k] = i; });
          if ('projeto' in map || 'id' in map) { head = map; continue; }
          const txt = cells.filter(Boolean).join(' ');
          const m = txt.match(/data de refer[eê]ncia[^0-9]*(\d{2}\/\d{2}\/\d{4})/i);
          if (m) reference = iso(m[1]);
          continue;
        }
        if (!cells.some(c => c !== '' && c != null)) continue;
        const o = { origem: `${sh.name} · linha ${n}` };
        for (const [k, i] of Object.entries(head)) o[k] = cells[i] ?? '';
        rows.push(o); count++;
      }
      audit.push(`${sh.name}: ${head ? count + ' linhas de projetos' : 'sem cabeçalho de projetos (ignorada)'}`);
    }
    return { rows, audit, reference };
  }

  /** Tratamento: limpeza de textos, datas, percentuais e padronização de status. */
  function clean(raw) {
    const t = v => String(v ?? '').replace(/\s+/g, ' ').trim();
    const ids = new Map();
    const out = raw.map((o, i) => {
      const r = { _i: i, origem: o.origem || 'Base de exemplo' };
      r.id = t(o.id);
      r.projeto = t(o.projeto) || 'Projeto sem nome';
      r.area = t(o.area) || 'Área não informada';
      r.categoria = t(o.categoria) || 'Sem categoria';
      r.prioridade = t(o.prioridade) || 'Não informada';
      r.equipe = t(o.equipe) || 'Sem equipe informada';
      r.gerente = t(o.gerente) || 'Sem gerente informado';
      r.descricao = t(o.descricao); r.andamento = t(o.andamento);
      r.statusOriginal = t(o.status);
      const s = norm(o.status), st = STATUS.find(x => x.re.test(s));
      r.st = st ? st.label : (r.statusOriginal || 'Sem status');
      r.sk = st ? st.k : 'other';
      for (const k of ['inicio', 'prazo_original', 'prazo_atualizado', 'conclusao', 'ultima_atualizacao']) r[k] = iso(o[k]);
      let p = typeof o.percentual === 'number' ? o.percentual : parseFloat(String(o.percentual ?? '').replace('%', '').replace(',', '.'));
      if (isFinite(p) && p > 0 && p < 1 && !Number.isInteger(p)) p *= 100;      // formato de porcentagem do Excel
      r.pct = isFinite(p) ? Math.max(0, Math.min(100, Math.round(p))) : null;
      if (r.sk === 'done' && r.pct == null) r.pct = 100;
      r.done = r.sk === 'done';
      r.month = r.done && r.conclusao ? r.conclusao.slice(0, 7) : '';
      r.prazo = r.prazo_atualizado || r.prazo_original;
      r.prorrog = r.prazo_original && r.prazo_atualizado ? Math.max(0, diff(r.prazo_original, r.prazo_atualizado)) : 0;
      if (r.id) ids.set(r.id, (ids.get(r.id) || 0) + 1);
      return r;
    });
    out.forEach(r => { r.repeat = !!r.id && ids.get(r.id) > 1; });
    out.ids = ids;
    return out;
  }

  /** Regras dependentes da data de referência (recalculadas quando ela muda). */
  function derive(rows, ref) {
    for (const r of rows) {
      r.active = (r.sk === 'run' || r.sk === 'pend') && !r.conclusao;
      r.flags = [];
      r.atraso = 0;
      if (r.active && r.prazo && r.prazo < ref) { r.flags.push('Prazo vencido'); r.atraso = diff(r.prazo, ref); }
      if (r.active && r.ultima_atualizacao && diff(r.ultima_atualizacao, ref) > 7) r.flags.push('Atualização há mais de 7 dias');
      if (r.active && (!r.ultima_atualizacao || !r.andamento)) r.flags.push('Sem andamento registrado');
      if (r.prorrog > 0) r.flags.push('Prazo prorrogado');
      r.attention = r.flags.some(f => f !== 'Prazo prorrogado');
    }
  }

  // ---------------------------------------------------------------- estado
  const FILTERS = [['equipe', 'Equipe'], ['area', 'Área'], ['gerente', 'Gerente'], ['categoria', 'Categoria'],
    ['prioridade', 'Prioridade'], ['st', 'Status'], ['month', 'Mês de conclusão'], ['flag', 'Alerta']];
  const TABS = ['Visão geral', 'Equipes', 'Prazos e atenção', 'Entregas', 'Projetos'];
  const S = { data: [], ref: todayISO(), tab: 0, f: {}, q: '', page: 0, sort: { k: 'id', dir: 1 }, demo: false, title: '' };

  const match = (r, except) => {
    for (const [k] of FILTERS) {
      if (k === except || !S.f[k]) continue;
      if (k === 'flag' ? !r.flags.includes(S.f[k]) : r[k] !== S.f[k]) return false;
    }
    if (S.q && except !== 'q') {
      const q = norm(S.q);
      if (!norm(`${r.projeto} ${r.id} ${r.andamento} ${r.descricao}`).includes(q)) return false;
    }
    return true;
  };

  function order(k, vals) {
    if (k === 'prioridade') return vals.sort((a, b) => (PRIORITY.indexOf(a) + 1 || 99) - (PRIORITY.indexOf(b) + 1 || 99));
    if (k === 'st') return vals.sort((a, b) => (STATUS.findIndex(s => s.label === a) + 1 || 99) - (STATUS.findIndex(s => s.label === b) + 1 || 99));
    if (k === 'month') return vals.sort().reverse();
    if (k === 'flag') return FLAGS.filter(f => vals.includes(f));
    return vals.sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  // ---------------------------------------------------------------- carregamento
  function load(raw, { title, reference, audit = [], demo = false }) {
    if (!raw.length) throw new Error('Nenhuma linha de projeto encontrada.');
    S.data = clean(raw);
    S.ref = reference || todayISO();
    S.f = {}; S.q = ''; S.tab = 0; S.page = 0; S.demo = demo; S.title = title;
    last.clear();
    $('ref').value = S.ref; $('q').value = '';
    derive(S.data, S.ref);
    const withId = S.data.filter(r => r.id).length, distinct = S.data.ids.size;
    $('auditSummary').textContent = `${title} · ${S.data.length} linhas importadas · ${distinct} IDs distintos · ${S.data.length - withId} sem ID · ${withId - distinct} repetições mantidas · ${new Set(S.data.map(r => r.equipe)).size} equipes`;
    $('auditBody').innerHTML = audit.map(a => `<div>${esc(a)}</div>`).join('') +
      '<div>Tratamentos aplicados: espaços extras removidos, datas convertidas (serial do Excel, dd/mm/aaaa ou ISO), percentuais normalizados (0–100) e status padronizados.</div>';
    $('msg').textContent = '';
    $('intro').hidden = true; $('panel').hidden = false;
    ['btnCsv', 'btnPrint'].forEach(id => $(id).hidden = false);
    $('demoBadge').hidden = !demo;
    document.body.classList.toggle('is-demo', demo);
    buildSelects();
    render(true);
  }

  async function importFile(file) {
    try {
      const sheets = await window.readXlsx(file);
      const { rows, audit, reference } = sheetsToRows(sheets);
      load(rows, { title: file.name, reference, audit, demo: /ficticio|exemplo|demo/i.test(file.name) });
    } catch (e) {
      $('msg').textContent = 'Não foi possível importar: ' + (e.message || 'arquivo inválido') +
        ' Confira se o arquivo é .xlsx e se há uma linha de cabeçalho com “ID” ou “Projeto”.';
    }
  }

  async function loadDemo() {
    try {                     // caminho preferido: importa a planilha real de exemplo pelo mesmo leitor XLSX
      const res = await fetch('data/projetos_ficticios.xlsx');
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      blob.name = 'projetos_ficticios.xlsx';
      const { rows, audit, reference } = sheetsToRows(await window.readXlsx(blob));
      load(rows, { title: 'projetos_ficticios.xlsx', reference, audit, demo: true });
    } catch {                 // aberto via file:// — usa a mesma base em JS
      const d = window.PI_DEMO;
      if (!d) { $('msg').textContent = 'Base de exemplo indisponível.'; return; }
      load(d.rows.map(r => ({ ...r, origem: 'Base de exemplo' })), { title: 'Base de exemplo (offline)', reference: d.reference, audit: ['Base fictícia carregada de js/demo-data.js'], demo: true });
    }
  }

  // ---------------------------------------------------------------- filtros
  function buildSelects() {
    $('selects').innerHTML = FILTERS.map(([k, l]) => `<label><span>${l}</span><select id="f_${k}" data-k="${k}"></select></label>`).join('');
  }
  function refreshSelects() {
    for (const [k] of FILTERS) {
      const sel = $('f_' + k), base = S.data.filter(r => match(r, k)), counts = new Map();
      for (const r of base) for (const v of (k === 'flag' ? r.flags : [r[k]])) if (v) counts.set(v, (counts.get(v) || 0) + 1);
      const all = order(k, [...new Set(S.data.flatMap(r => k === 'flag' ? r.flags : [r[k]]).filter(Boolean))]);
      sel.innerHTML = '<option value="">Todos</option>' + all.map(v =>
        `<option value="${esc(v)}"${counts.get(v) ? '' : ' disabled'}>${esc(k === 'month' ? monthLabel(v) : v)} (${counts.get(v) || 0})</option>`).join('');
      sel.value = S.f[k] || '';
      sel.closest('label').classList.toggle('on', !!S.f[k]);
    }
    const chips = FILTERS.filter(([k]) => S.f[k]).map(([k, l]) =>
      `<button type="button" class="chip" data-unset="${k}">${l}: <b>${esc(k === 'month' ? monthLabel(S.f[k]) : S.f[k])}</b><span aria-hidden="true">×</span></button>`);
    if (S.q) chips.unshift(`<button type="button" class="chip" data-unset="q">Pesquisa: <b>${esc(S.q)}</b><span aria-hidden="true">×</span></button>`);
    $('chips').innerHTML = chips.join('');
  }
  function setFilter(k, v) {
    if (k === 'q') { S.q = v; $('q').value = v; } else S.f[k] = S.f[k] === v ? '' : v;
    S.page = 0; render();
  }
  function clearFilters() { S.f = {}; S.q = ''; $('q').value = ''; S.page = 0; render(); }

  // ---------------------------------------------------------------- componentes visuais
  const kpi = (key, label, n, sub, color, opts = {}) =>
    `<article class="kpi${opts.filter ? ' click' : ''}" style="--c:${color}"${opts.filter ? ` data-filter="${opts.filter[0]}" data-value="${esc(opts.filter[1])}" tabindex="0" role="button"` : ''}${opts.tip ? ` data-tip="${esc(opts.tip)}"` : ''}>
      <span>${label}</span><b data-anim="n" data-key="kpi-${key}" data-v="${n}" data-d="${opts.d || 0}" data-suf="${opts.suf || ''}">0</b><small>${esc(sub)}</small></article>`;

  function countBy(rows, k) { const m = new Map(); for (const r of rows) { const v = r[k] || 'Não informado'; m.set(v, (m.get(v) || 0) + 1); } return m; }

  function bars(id, title, rows, k, { sub = '', limit = 12, sortFn, valueFn, tipFn } = {}) {
    let list = [...countBy(rows, k)];
    if (sortFn) list.sort(sortFn); else list.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
    let rest = 0;
    if (list.length > limit) { rest = list.slice(limit).reduce((s, x) => s + x[1], 0); list = list.slice(0, limit); }
    const max = Math.max(1, ...list.map(x => x[1]));
    return `<article class="card"><header><h3>${title}</h3>${sub ? `<small>${sub}</small>` : ''}</header>
      <div class="bars">${list.map(([v, n]) => `<button type="button" class="bar${S.f[k] === v ? ' on' : ''}" data-filter="${k}" data-value="${esc(v)}" data-tip="${esc(tipFn ? tipFn(v, n) : `${v}: ${n} projeto${n > 1 ? 's' : ''} · ${pctTxt(n, rows.length)} da seleção`)}">
        <span class="lbl">${esc(v)}</span><span class="track"><i data-anim="w" data-key="${id}-${esc(v)}" data-v="${100 * n / max}"></i></span><span class="val">${valueFn ? valueFn(v, n) : n}</span></button>`).join('')}
      ${rest ? `<p class="more">+ ${rest} em outros grupos</p>` : ''}${list.length ? '' : '<p class="empty">Sem dados na seleção.</p>'}</div></article>`;
  }

  function legend() {
    return `<div class="legend">${STATUS.map(s => `<span><i style="background:${s.c}"></i>${s.label}</span>`).join('')}</div>`;
  }

  function teamStack(rows, title = 'Comparação de entregas por equipe') {
    const teams = new Map();
    for (const r of rows) { if (!teams.has(r.equipe)) teams.set(r.equipe, []); teams.get(r.equipe).push(r); }
    const list = [...teams].sort((a, b) => b[1].length - a[1].length);
    const max = Math.max(1, ...list.map(x => x[1].length));
    return `<article class="card"><header><h3>${title}</h3><small>Projetos por situação · clique na equipe para filtrar</small></header>${legend()}
      <div class="stack-list">${list.map(([team, items]) => {
        const c = countBy(items, 'st'), done = c.get('Concluído') || 0, canc = c.get('Cancelado') || 0;
        return `<button type="button" class="stack-row${S.f.equipe === team ? ' on' : ''}" data-filter="equipe" data-value="${esc(team)}" data-tip="${esc(team + ': ' + STATUS.map(s => `${s.label} ${c.get(s.label) || 0}`).join(' · '))}">
          <span class="lbl">${esc(team)}<small>${items.length} projetos · ${pctTxt(done, items.length - canc)} concluídos</small></span>
          <span class="stack" style="width:${100 * items.length / max}%">${STATUS.map(s => { const n = c.get(s.label) || 0; return n ? `<i style="background:${s.c}" data-anim="w" data-key="stk-${esc(team)}-${s.k}" data-v="${100 * n / items.length}"></i>` : ''; }).join('')}</span></button>`;
      }).join('') || '<p class="empty">Sem dados na seleção.</p>'}</div></article>`;
  }

  function donut(rows) {
    const total = rows.length, C = 2 * Math.PI * 70, c = countBy(rows, 'st');
    const segs = [...STATUS.map(s => [s.label, s.c]), ...[...c.keys()].filter(k => !ST[k]).map(k => [k, '#CFCAD8'])];
    let off = 0;
    const arcs = segs.map(([label, color]) => {
      const n = c.get(label) || 0, len = total ? C * n / total : 0;
      const el = `<circle r="70" cx="90" cy="90" fill="none" stroke="${color}" stroke-width="22" data-anim="arc" data-key="donut-${esc(label)}" data-v="${Math.max(0, len - (n && n < total ? 2 : 0))}" data-o="${-off}" stroke-dasharray="0 1000" transform="rotate(-90 90 90)"><title>${esc(label)}: ${n}</title></circle>`;
      off += len; return el;
    }).join('');
    return `<article class="card"><header><h3>Situação dos projetos</h3><small>Clique em uma situação para filtrar</small></header>
      <div class="donut"><svg viewBox="0 0 180 180" role="img" aria-label="Distribuição por situação"><circle r="70" cx="90" cy="90" fill="none" stroke="#F1EBFC" stroke-width="22"/>${arcs}
        <text x="90" y="86" text-anchor="middle" class="d-num" data-anim="n" data-key="donut-total" data-v="${total}">0</text><text x="90" y="108" text-anchor="middle" class="d-lbl">projetos</text></svg>
        <div class="d-legend">${segs.map(([label, color]) => { const n = c.get(label) || 0; return n || ST[label] ? `<button type="button" class="${S.f.st === label ? 'on' : ''}" data-filter="st" data-value="${esc(label)}"><i style="background:${color}"></i><span>${esc(label)}</span><b>${n}</b><small>${pctTxt(n, total)}</small></button>` : ''; }).join('')}</div></div></article>`;
  }

  function monthly(rows, title = 'Evolução mensal das entregas') {
    const done = rows.filter(r => r.month);
    if (!done.length) return `<article class="card wide"><header><h3>${title}</h3></header><p class="empty">Sem entregas com data de conclusão na seleção.</p></article>`;
    const c = countBy(done, 'month'), keys = [...c.keys()].sort();
    const months = []; let [y, m] = keys[0].split('-').map(Number);
    const endKey = keys[keys.length - 1];
    while (true) { const k = `${y}-${String(m).padStart(2, '0')}`; months.push(k); if (k >= endKey) break; m++; if (m > 12) { m = 1; y++; } }
    const max = Math.max(...c.values()), dense = months.length > 14;
    const cum = []; months.reduce((s, k, i) => (cum[i] = s + (c.get(k) || 0)), 0);
    return `<article class="card wide"><header><h3>${title}</h3><small>Projetos concluídos por mês de conclusão · total ${done.length} · média ${fmt(done.length / months.length, 1)} por mês</small></header>
      <div class="cols${dense ? ' dense' : ''}">${months.map((k, i) => { const n = c.get(k) || 0, showVal = !dense || n === max || i === months.length - 1;
        return `<button type="button" class="col${S.f.month === k ? ' on' : ''}" data-filter="month" data-value="${k}" data-tip="${monthLabel(k)}: ${n} entrega${n === 1 ? '' : 's'} · acumulado ${cum[i]}">
          <span class="cv">${showVal && n ? n : ''}</span><span class="cbar"><i data-anim="h" data-key="mon-${k}" data-v="${100 * n / max}"></i></span><span class="cl">${!dense || i % 2 === (months.length - 1) % 2 ? monthLabel(k) : ''}</span></button>`; }).join('')}</div></article>`;
  }

  function columnsSimple(title, sub, entries, key) {
    const max = Math.max(1, ...entries.map(e => e[1]));
    return `<article class="card"><header><h3>${title}</h3><small>${sub}</small></header><div class="cols">${entries.map(([l, n]) =>
      `<div class="col" data-tip="${esc(l)}: ${n}"><span class="cv">${n}</span><span class="cbar"><i data-anim="h" data-key="${key}-${esc(l)}" data-v="${100 * n / max}"></i></span><span class="cl">${esc(l)}</span></div>`).join('')}</div></article>`;
  }

  const pill = r => `<span class="pill" style="--c:${statusColor(r.st)}">${esc(r.st)}</span>`;
  const prog = r => r.pct == null ? '<span class="muted">—</span>' : `<span class="prog" aria-label="${r.pct}% concluído"><i style="width:${r.pct}%"></i></span><span class="pv">${r.pct}%</span>`;
  const flagChips = r => r.flags.map(f => `<span class="flag ${f === 'Prazo prorrogado' ? 'soft' : ''}">${esc(f)}</span>`).join('');

  function item(r, note) {
    return `<button type="button" class="item" data-open="${r._i}">
      <span class="it-main"><strong>${esc(r.projeto)}</strong><small>${esc(r.id || 'Sem ID')} · ${esc(r.gerente)} · ${esc(r.area)}${r.repeat ? ' · <em>ID repetido</em>' : ''}</small></span>
      <span>${pill(r)}</span><span class="it-prog">${prog(r)}</span>
      <span class="it-date"><small>Prazo vigente</small>${br(r.prazo)}</span>
      <span class="it-date"><small>Última atualização</small>${br(r.ultima_atualizacao)}</span>
      <span class="it-note"><small>${note === 'res' ? 'Conclusão em ' + br(r.conclusao) : 'Último andamento'}</small>${esc(r.andamento || 'Sem andamento registrado')}${r.flags.length ? `<span class="flags">${flagChips(r)}</span>` : ''}</span></button>`;
  }

  function groups(list, note) {
    const g = new Map();
    for (const r of list) { if (!g.has(r.equipe)) g.set(r.equipe, []); g.get(r.equipe).push(r); }
    const open = g.size <= 1;
    return `<div class="group-tools"><button type="button" class="btn ghost sm" data-expand="1">Expandir todos</button><button type="button" class="btn ghost sm" data-expand="0">Recolher todos</button></div>` +
      ([...g].sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([team, items]) => `<details class="team"${open ? ' open' : ''}><summary><h3>${esc(team)}</h3>
        <span>${items.length} projetos · ${items.filter(r => r.done).length} concluídos · ${items.filter(r => r.flags.includes('Prazo vencido')).length} com prazo vencido</span></summary>
        <div class="items">${items.sort((x, y) => x.gerente.localeCompare(y.gerente, 'pt-BR') || x.projeto.localeCompare(y.projeto, 'pt-BR')).map(r => item(r, note)).join('')}</div></details>`).join('')
        || '<p class="empty card">Nenhum projeto para esses filtros.</p>');
  }

  // ---------------------------------------------------------------- abas
  function viewOverview(a) {
    const c = countBy(a, 'st'), n = l => c.get(l) || 0, canc = n('Cancelado'), done = n('Concluído');
    const att = a.filter(r => r.attention), fl = f => a.filter(r => r.flags.includes(f)).length;
    return `<div class="kpis">
      ${kpi('total', 'Total de projetos', a.length, 'Na seleção atual', '#3B1F5E')}
      ${kpi('done', 'Concluídos', done, pctTxt(done, a.length) + ' da seleção', statusColor('Concluído'), { filter: ['st', 'Concluído'] })}
      ${kpi('run', 'Em execução', n('Em execução'), pctTxt(n('Em execução'), a.length) + ' da seleção', statusColor('Em execução'), { filter: ['st', 'Em execução'] })}
      ${kpi('pend', 'Pendentes', n('Pendente'), pctTxt(n('Pendente'), a.length) + ' da seleção', statusColor('Pendente'), { filter: ['st', 'Pendente'] })}
      ${kpi('back', 'Backlog', n('Backlog'), pctTxt(n('Backlog'), a.length) + ' da seleção', statusColor('Backlog'), { filter: ['st', 'Backlog'] })}
      ${kpi('canc', 'Cancelados', canc, pctTxt(canc, a.length) + ' da seleção', statusColor('Cancelado'), { filter: ['st', 'Cancelado'] })}
      ${kpi('rate', 'Taxa de conclusão', a.length - canc ? 100 * done / (a.length - canc) : 0, `${done} de ${a.length - canc} · exclui ${canc} cancelados`, '#B8923A', { d: 1, suf: '%', tip: `Concluídos ÷ (total − cancelados) = ${done} ÷ ${a.length - canc}. Sobre o total da seleção: ${pctTxt(done, a.length)}.` })}
    </div>
    <div class="grid g2">${teamStack(a)}${donut(a)}</div>
    <div class="grid g3">${bars('area', 'Distribuição por área', a, 'area', { sub: 'Área demandante' })}
      ${bars('prio', 'Projetos por prioridade', a, 'prioridade', { sortFn: (x, y) => (PRIORITY.indexOf(x[0]) + 1 || 99) - (PRIORITY.indexOf(y[0]) + 1 || 99) })}
      ${bars('cat', 'Distribuição por categoria', a, 'categoria')}</div>
    <div class="grid g2b">${monthly(a)}
      <article class="card call"><header><h3>Pontos de atenção</h3><small>Projetos em execução ou pendentes, sem conclusão</small></header>
        <p class="big"><b data-anim="n" data-key="att" data-v="${att.length}">0</b> projetos pedem atenção</p>
        <ul><li><button type="button" data-filter="flag" data-value="Prazo vencido"><b>${fl('Prazo vencido')}</b> com prazo vencido</button></li>
        <li><button type="button" data-filter="flag" data-value="Atualização há mais de 7 dias"><b>${fl('Atualização há mais de 7 dias')}</b> sem atualização há mais de 7 dias</button></li>
        <li><button type="button" data-filter="flag" data-value="Sem andamento registrado"><b>${fl('Sem andamento registrado')}</b> sem andamento registrado</button></li>
        <li><button type="button" data-filter="flag" data-value="Prazo prorrogado"><b>${fl('Prazo prorrogado')}</b> com prazo prorrogado</button></li></ul>
        <button type="button" class="btn primary sm" data-tab="2">Ver prazos e atenção →</button></article></div>`;
  }

  function teamTable(a) {
    const teams = new Map();
    for (const r of a) { if (!teams.has(r.equipe)) teams.set(r.equipe, []); teams.get(r.equipe).push(r); }
    const rows = [...teams].map(([t, it]) => {
      const c = countBy(it, 'st'), n = l => c.get(l) || 0, pr = it.filter(r => r.prorrog > 0);
      return { t, total: it.length, done: n('Concluído'), rate: it.length - n('Cancelado') ? 100 * n('Concluído') / (it.length - n('Cancelado')) : 0,
        run: n('Em execução'), pend: n('Pendente'), back: n('Backlog'), late: it.filter(r => r.flags.includes('Prazo vencido')).length,
        pr: pr.length, avg: pr.length ? pr.reduce((s, r) => s + r.prorrog, 0) / pr.length : 0 };
    }).sort((x, y) => y.total - x.total);
    return `<article class="card wide"><header><h3>Comparação entre equipes</h3><small>Clique em uma linha para filtrar a equipe</small></header><div class="table-wrap"><table class="tt">
      <thead><tr><th>Equipe</th><th>Projetos</th><th>Concluídos</th><th>Taxa de conclusão</th><th>Em execução</th><th>Pendentes</th><th>Backlog</th><th>Prazo vencido</th><th>Prorrogados</th><th>Média de prorrogação</th></tr></thead>
      <tbody>${rows.map(x => `<tr class="${S.f.equipe === x.t ? 'on' : ''}" data-filter="equipe" data-value="${esc(x.t)}" tabindex="0"><th>${esc(x.t)}</th><td>${x.total}</td><td>${x.done}</td>
        <td><span class="rate"><i data-anim="w" data-key="rate-${esc(x.t)}" data-v="${x.rate}"></i></span>${fmt(x.rate, 1)}%</td><td>${x.run}</td><td>${x.pend}</td><td>${x.back}</td>
        <td class="${x.late ? 'warn' : ''}">${x.late}</td><td>${x.pr}</td><td>${x.pr ? fmt(x.avg, 0) + ' dias' : '—'}</td></tr>`).join('')}</tbody></table></div></article>`;
  }

  function viewTeams(a) {
    return `<div class="grid g2">${teamStack(a)}${bars('ger', 'Distribuição por gerente', a, 'gerente', { limit: 20, sub: 'Clique para filtrar o gerente' })}</div>
      ${teamTable(a)}<h2 class="sec">Projetos por equipe</h2>${groups(a)}`;
  }

  function viewDeadlines(a) {
    const active = a.filter(r => r.active), late = a.filter(r => r.flags.includes('Prazo vencido'));
    const withBoth = a.filter(r => r.prazo_original && r.prazo_atualizado), pr = a.filter(r => r.prorrog > 0);
    const avg = pr.length ? pr.reduce((s, r) => s + r.prorrog, 0) / pr.length : 0;
    const stale = a.filter(r => r.flags.includes('Atualização há mais de 7 dias')).length;
    const bands = [['1–30', 1, 30], ['31–60', 31, 60], ['61–90', 61, 90], ['91–120', 91, 120], ['> 120', 121, 1e9]]
      .map(([l, lo, hi]) => [l + ' dias', pr.filter(r => r.prorrog >= lo && r.prorrog <= hi).length]);
    const att = a.filter(r => r.attention).sort((x, y) => y.atraso - x.atraso);
    return `<div class="kpis">
      ${kpi('late', 'Prazos vencidos', late.length, `de ${active.length} projetos ativos (${pctTxt(late.length, active.length)})`, '#B24A6B', { filter: ['flag', 'Prazo vencido'] })}
      ${kpi('pr', 'Prazos prorrogados', pr.length, `${pctTxt(pr.length, withBoth.length)} dos projetos com prazo`, '#9B7BE0', { filter: ['flag', 'Prazo prorrogado'] })}
      ${kpi('avg', 'Média de prorrogação', avg, 'entre os projetos prorrogados', '#5B2D8E', { d: 0, suf: ' dias' })}
      ${kpi('max', 'Maior prorrogação', pr.length ? Math.max(...pr.map(r => r.prorrog)) : 0, 'no projeto mais prorrogado', '#3B1F5E', { suf: ' dias' })}
      ${kpi('stale', 'Sem atualização recente', stale, 'ativos com andamento há mais de 7 dias', '#C29A3F', { filter: ['flag', 'Atualização há mais de 7 dias'] })}
    </div>
    <div class="grid g3">${bars('late', 'Prazos vencidos por equipe', late, 'equipe', { sub: 'Projetos ativos com prazo vigente anterior à data de referência' })}
      ${bars('prt', 'Prorrogações por equipe', pr, 'equipe', { sub: 'Valor: quantidade · média de dias', valueFn: (v, n) => `${n} · ${fmt(pr.filter(r => r.equipe === v).reduce((s, r) => s + r.prorrog, 0) / n, 0)}d` })}
      ${columnsSimple('Prorrogações por faixa', 'Prazo atualizado − prazo original', bands, 'band')}</div>
    <div class="callout">Consideramos <b>ativos</b> os projetos em execução ou pendentes sem data de conclusão. <b>Prazo vigente</b> é o prazo atualizado (ou o original, se não houver atualização). Um projeto pode ter mais de um alerta.</div>
    <h2 class="sec">Pontos de atenção · ${att.length} projetos</h2>${groups(att)}`;
  }

  function viewResults(a) {
    const done = a.filter(r => r.done), dated = done.filter(r => r.conclusao);
    const both = dated.filter(r => r.prazo), ok = both.filter(r => r.conclusao <= r.prazo);
    const bothO = dated.filter(r => r.prazo_original), okO = bothO.filter(r => r.conclusao <= r.prazo_original);
    const canc = a.filter(r => r.sk === 'canc').length;
    return `<div class="kpis">
      ${kpi('rdone', 'Concluídos', done.length, pctTxt(done.length, a.length) + ' da seleção', statusColor('Concluído'))}
      ${kpi('rrate', 'Taxa de conclusão', a.length - canc ? 100 * done.length / (a.length - canc) : 0, `${done.length} de ${a.length - canc} · exclui ${canc} cancelados`, '#B8923A', { d: 1, suf: '%', tip: `Concluídos ÷ (total − cancelados). Sobre o total da seleção: ${pctTxt(done.length, a.length)}.` })}
      ${kpi('ok', 'No prazo vigente', ok.length, `${pctTxt(ok.length, both.length)} de ${both.length} com prazo`, '#5B2D8E')}
      ${kpi('okO', 'No prazo original', okO.length, `${pctTxt(okO.length, bothO.length)} de ${bothO.length} com prazo original`, '#9B7BE0')}
      ${kpi('lateD', 'Após o prazo vigente', both.length - ok.length, 'Conclusão depois do prazo atualizado', '#B24A6B')}
      ${kpi('nod', 'Sem data de conclusão', done.length - dated.length, 'Concluídos sem mês de entrega', '#8E8A99')}
    </div>${monthly(done)}
    <div class="grid g2">${bars('rteam', 'Conclusões por equipe', done, 'equipe', { tipFn: (v, n) => `${v}: ${n} concluídos` })}${bars('rcat', 'Conclusões por categoria', done, 'categoria')}</div>
    <h2 class="sec">Projetos concluídos</h2>${groups(done, 'res')}`;
  }

  const COLS = [['id', 'ID'], ['projeto', 'Projeto'], ['equipe', 'Equipe'], ['gerente', 'Gerente'], ['st', 'Status'], ['pct', '%'], ['prazo', 'Prazo vigente'], ['ultima_atualizacao', 'Atualização'], ['flags', 'Alertas']];
  const PAGE = 25;
  function viewProjects(a) {
    const { k, dir } = S.sort;
    const val = r => k === 'flags' ? r.flags.length : k === 'pct' ? (r.pct ?? -1) : (r[k] || '');
    const list = [...a].sort((x, y) => { const p = val(x), q = val(y); if (p === '' || q === '') return (p === '') - (q === ''); return (typeof p === 'number' ? p - q : String(p).localeCompare(String(q), 'pt-BR', { numeric: true })) * dir; });
    const pages = Math.max(1, Math.ceil(list.length / PAGE)); S.page = Math.min(S.page, pages - 1);
    const slice = list.slice(S.page * PAGE, S.page * PAGE + PAGE);
    return `<article class="card wide"><header><h3>Lista de projetos</h3><small>${list.length} projetos · clique em um projeto para ver os detalhes · clique no título da coluna para ordenar</small></header>
      <div class="table-wrap"><table class="pt"><thead><tr>${COLS.map(([c, l]) => `<th><button type="button" data-sort="${c}" class="${k === c ? 'on' : ''}">${l}${k === c ? (dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}</tr></thead>
      <tbody>${slice.map(r => `<tr data-open="${r._i}" tabindex="0"><td class="mono">${esc(r.id || '—')}</td><td><strong>${esc(r.projeto)}</strong><small>${esc(r.area)} · ${esc(r.categoria)}</small></td>
        <td>${esc(r.equipe)}</td><td>${esc(r.gerente)}</td><td>${pill(r)}</td><td class="nowrap">${prog(r)}</td><td>${br(r.prazo)}${r.prorrog ? `<small>+${r.prorrog} dias</small>` : ''}</td><td>${br(r.ultima_atualizacao)}</td>
        <td>${r.flags.filter(f => f !== 'Prazo prorrogado').map(f => `<span class="dot" data-tip="${esc(f)}"></span>`).join('') || '<span class="muted">—</span>'}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">Nenhum projeto para esses filtros.</td></tr>'}</tbody></table></div>
      <div class="pager"><button type="button" class="btn ghost sm" data-page="-1" ${S.page ? '' : 'disabled'}>← Anterior</button><span>Página ${S.page + 1} de ${pages}</span><button type="button" class="btn ghost sm" data-page="1" ${S.page < pages - 1 ? '' : 'disabled'}>Próxima →</button></div></article>`;
  }

  // ---------------------------------------------------------------- render
  let lastTab = -1;
  function render(fresh) {
    if (!S.data.length) return;
    const a = S.data.filter(r => match(r));
    refreshSelects();
    $('tabs').innerHTML = TABS.map((t, i) => `<button type="button" role="tab" aria-selected="${S.tab === i}" class="${S.tab === i ? 'on' : ''}" data-tab="${i}">${t}</button>`).join('');
    const head = `<div class="view-head"><h2>${TABS[S.tab]}</h2><span>${a.length} de ${S.data.length} projetos</span></div>`;
    const out = $('out');
    out.innerHTML = head + [viewOverview, viewTeams, viewDeadlines, viewResults, viewProjects][S.tab](a);
    if (fresh || lastTab !== S.tab) {
      if (fresh) last.clear();
      tween(420, p => { out.style.opacity = p; out.style.transform = `translateY(${(1 - p) * 10}px)`; });
    }
    lastTab = S.tab;
    animate(out);
  }

  // ---------------------------------------------------------------- detalhe individual
  function openDetail(i) {
    const r = S.data[i]; if (!r) return;
    const steps = [['Início', r.inicio], ['Prazo original', r.prazo_original], ['Prazo atualizado', r.prazo_atualizado], ['Conclusão', r.conclusao]];
    $('drawerBody').innerHTML = `<p class="eyebrow">${esc(r.id || 'Sem ID')}${r.repeat ? ' · ID repetido na planilha' : ''}</p>
      <h2 id="dTitle">${esc(r.projeto)}</h2>
      <div class="d-tags">${pill(r)}<span class="tag">Prioridade ${esc(r.prioridade)}</span><span class="tag">${esc(r.categoria)}</span></div>
      <div class="d-prog">${prog(r)}</div>
      ${r.flags.length ? `<div class="flags">${flagChips(r)}</div>` : ''}
      <dl class="d-grid"><div><dt>Equipe</dt><dd>${esc(r.equipe)}</dd></div><div><dt>Gerente</dt><dd>${esc(r.gerente)}</dd></div>
        <div><dt>Área</dt><dd>${esc(r.area)}</dd></div><div><dt>Última atualização</dt><dd>${br(r.ultima_atualizacao)}</dd></div></dl>
      <h3>Linha do tempo</h3><ol class="timeline">${steps.map(([l, d]) => `<li class="${d ? 'ok' : ''}"><span>${l}</span><b>${br(d)}</b></li>`).join('')}</ol>
      ${r.prorrog ? `<p class="note">Prazo prorrogado em <b>${r.prorrog} dias</b>.</p>` : ''}
      ${r.atraso ? `<p class="note warn">Prazo vigente vencido há <b>${r.atraso} dias</b> na data de referência.</p>` : ''}
      <h3>Descrição</h3><p>${esc(r.descricao || '—')}</p>
      <h3>Último andamento · ${br(r.ultima_atualizacao)}</h3><p>${esc(r.andamento || 'Sem andamento registrado')}</p>
      <p class="origin">Origem: ${esc(r.origem)}${r.statusOriginal && r.statusOriginal !== r.st ? ` · status original “${esc(r.statusOriginal)}”` : ''}</p>
      <button type="button" class="btn ghost sm" data-filter="equipe" data-value="${esc(r.equipe)}" data-closeafter>Filtrar ${esc(r.equipe)}</button>`;
    const dr = $('drawer'), card = dr.querySelector('.drawer-card'), bg = dr.querySelector('.drawer-bg');
    dr.classList.add('open'); dr.setAttribute('aria-hidden', 'false');
    tween(360, p => { bg.style.opacity = p; card.style.opacity = p; card.style.transform = `translateX(${(1 - p) * 48}px)`; });
    card.querySelector('.close').focus({ preventScroll: true });
  }
  function closeDetail() {
    const dr = $('drawer'); if (!dr.classList.contains('open')) return;
    const card = dr.querySelector('.drawer-card'), bg = dr.querySelector('.drawer-bg');
    tween(240, p => { bg.style.opacity = 1 - p; card.style.opacity = 1 - p; card.style.transform = `translateX(${p * 48}px)`; if (p >= 1) { dr.classList.remove('open'); dr.setAttribute('aria-hidden', 'true'); } });
  }

  // ---------------------------------------------------------------- exportação CSV
  function exportCsv() {
    const a = S.data.filter(r => match(r));
    const cols = [['id', 'ID'], ['projeto', 'Projeto'], ['area', 'Área'], ['categoria', 'Categoria'], ['prioridade', 'Prioridade'], ['st', 'Status'], ['equipe', 'Equipe'], ['gerente', 'Gerente'],
      ['pct', '% de conclusão'], ['inicio', 'Data de início'], ['prazo_original', 'Prazo original'], ['prazo_atualizado', 'Prazo atualizado'], ['conclusao', 'Data de conclusão'],
      ['ultima_atualizacao', 'Última atualização'], ['prorrog', 'Dias de prorrogação'], ['flags', 'Alertas'], ['descricao', 'Descrição'], ['andamento', 'Último andamento']];
    const cell = v => { v = Array.isArray(v) ? v.join(' | ') : (/^\d{4}-\d\d-\d\d$/.test(v) ? br(v) : v ?? ''); return /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v; };
    const csv = '﻿' + [cols.map(c => c[1]).join(';'), ...a.map(r => cols.map(([k]) => cell(r[k])).join(';'))].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `project-insights_selecao_${S.ref}.csv` });
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $('msg').textContent = `CSV exportado com ${a.length} projetos da seleção atual.`;
  }

  // ---------------------------------------------------------------- eventos
  const tip = $('tip');
  document.addEventListener('mouseover', e => { const t = e.target.closest('[data-tip]'); if (!t) { tip.classList.remove('on'); return; } tip.textContent = t.dataset.tip; tip.classList.add('on'); });
  document.addEventListener('mousemove', e => {
    if (!tip.classList.contains('on')) return;
    const w = tip.offsetWidth, x = Math.min(innerWidth - w - 12, e.clientX + 14), y = e.clientY + 18 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 12 : e.clientY + 18;
    tip.style.transform = `translate(${x}px,${y}px)`;
  });

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-filter],[data-tab],[data-open],[data-unset],[data-sort],[data-page],[data-expand],[data-close]');
    if (!el) return;
    if (el.dataset.close !== undefined) return closeDetail();
    if (el.dataset.tab !== undefined) { S.tab = +el.dataset.tab; S.page = 0; render(); $('tabs').scrollIntoView({ block: 'nearest', behavior: VIDEO ? 'auto' : 'smooth' }); return; }
    if (el.dataset.open !== undefined) return openDetail(+el.dataset.open);
    if (el.dataset.unset !== undefined) { const k = el.dataset.unset; if (k === 'q') setFilter('q', ''); else { S.f[k] = ''; render(); } return; }
    if (el.dataset.sort) { const k = el.dataset.sort; S.sort = { k, dir: S.sort.k === k ? -S.sort.dir : 1 }; render(); return; }
    if (el.dataset.page) { S.page += +el.dataset.page; render(); return; }
    if (el.dataset.expand !== undefined) { document.querySelectorAll('#out details.team').forEach(d => d.open = el.dataset.expand === '1'); return; }
    if (el.dataset.filter) { if (el.hasAttribute('data-closeafter')) { closeDetail(); S.f[el.dataset.filter] = ''; } setFilter(el.dataset.filter, el.dataset.value); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeDetail();
    if (e.key === 'Enter' && e.target.matches('tr[data-open],tr[data-filter],.kpi.click')) e.target.click();
  });

  $('filters').addEventListener('submit', e => e.preventDefault());
  $('filters').addEventListener('change', e => { if (e.target.dataset.k) { S.f[e.target.dataset.k] = e.target.value; S.page = 0; render(); } });
  let qTimer;
  $('q').addEventListener('input', e => { clearTimeout(qTimer); qTimer = setTimeout(() => { S.q = e.target.value.trim(); S.page = 0; render(); }, 180); });
  $('btnClear').addEventListener('click', clearFilters);
  $('ref').addEventListener('change', e => { if (!iso(e.target.value)) return; S.ref = e.target.value; derive(S.data, S.ref); render(); });
  for (const id of ['btnImport', 'btnImport2']) $(id).addEventListener('click', () => $('file').click());
  for (const id of ['btnDemo', 'btnDemo2']) $(id).addEventListener('click', loadDemo);
  $('file').addEventListener('change', e => { const f = e.target.files[0]; if (f) importFile(f); e.target.value = ''; });
  $('btnCsv').addEventListener('click', exportCsv);
  $('btnPrint').addEventListener('click', () => window.print());
  window.addEventListener('beforeprint', () => document.querySelectorAll('#out details.team').forEach(d => d.open = true));

  // API mínima para testes automatizados e para o roteiro do vídeo
  window.PI = { state: S, loadDemo, importFile, load, render, openDetail, closeDetail, clearFilters, setFilter, sheetsToRows, clean, derive, iso,
    selection: () => S.data.filter(r => match(r)) };
  // GitHub Pages: abre direto com a base fictícia. Use ?vazio para ver a tela de importação.
  const params = new URLSearchParams(location.search);
  if (!VIDEO && !params.has('vazio')) { $('intro').hidden = true; loadDemo(); }
})();
