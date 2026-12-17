/* Composição do vídeo (1080×1350, 30 fps, 60 s).
 * Tudo é função do tempo t (segundos): render.py chama window.seek(t) quadro a quadro,
 * com o relógio do navegador controlado pelo Playwright (page.clock). Abrindo o arquivo
 * por um servidor local sem ?render, a composição toca em tempo real para pré-visualização.
 * O dashboard exibido é o index.html real, carregado em um iframe e operado por cliques.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const eio = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const eo = p => 1 - Math.pow(1 - p, 3);
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const fade = (t, a, b, d = .5) => Math.min(eo(prog(t, a, a + d)), 1 - eio(prog(t, b - d, b)));
  const brd = s => s ? s.split('-').reverse().join('/') : '';
  const fmt = (n, d = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const DEMO = window.PI_DEMO;

  // ------------------------------------------------------------ legendas (também exportadas para .srt)
  const CAPTIONS = [
    [0.35, 2.0, 'Mais de 400 projetos.', 'hook'], [1.85, 3.5, 'Uma demanda de última hora.', 'hook'], [3.35, 5.9, 'Uma entrega antes do recesso.', 'hook'],
    [6.4, 12.8, 'Quais informações realmente importam para a gestão?'],
    [13.4, 20.8, 'Extração, tratamento e transformação dos dados'],
    [21.5, 29.8, 'Uma visão executiva de todo o portfólio.'],
    [30.3, 33.2, 'Importação da planilha XLSX, direto no navegador'],
    [33.4, 35.9, 'Filtros integrados: um clique filtra a equipe'],
    [36.0, 38.3, 'Backlog da equipe em destaque'],
    [38.5, 41.7, 'Comparação de entregas entre equipes'],
    [41.9, 45.6, 'Prazos vencidos e média de dias de prorrogação'],
    [45.8, 49.7, 'Detalhamento individual de cada projeto'],
    [50.3, 56.8, 'De centenas de registros a uma visão estratégica.'],
    [57.3, 60.0, 'Tereza Figueiredo · github.com/Terezafigueiredo', 'sig'],
  ];
  window.CAPTIONS = CAPTIONS;

  // ------------------------------------------------------------ planilha fictícia
  const COLS = [['id', 'ID', 80], ['projeto', 'Projeto', 300], ['area', 'Área', 110], ['categoria', 'Categoria', 190], ['prioridade', 'Prioridade', 96],
    ['status', 'Status', 112], ['equipe', 'Equipe', 130], ['gerente', 'Gerente', 170], ['percentual', '% de conclusão', 120], ['inicio', 'Data de início', 118],
    ['prazo_original', 'Prazo original', 118], ['prazo_atualizado', 'Prazo atualizado', 130], ['conclusao', 'Data de conclusão', 140],
    ['ultima_atualizacao', 'Última atualização', 148], ['descricao', 'Descrição', 520], ['andamento', 'Último andamento', 420]];
  const KEY = new Set([5, 6, 7, 8, 10, 11, 12, 13]);
  const TAGS = [[5, 'Status'], [6, 'Equipe'], [7, 'Gerente'], [8, '% concluído'], [10, 'Prazo original'], [11, 'Prazo atualizado'], [12, 'Conclusão'], [13, 'Atualização']];
  const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function sheetHTML(n) {
    const letters = COLS.map((c, i) => `<th data-c="${i}">${String.fromCharCode(65 + i)}</th>`).join('');
    const head = COLS.map((c, i) => `<td class="${KEY.has(i) ? 'k' : ''}" data-c="${i}">${c[1]}</td>`).join('');
    const body = DEMO.rows.slice(0, n).map((r, j) => `<tr><td class="n">${j + 2}</td>${COLS.map(([k], i) => {
      const v = /^\d{4}-\d\d-\d\d$/.test(r[k]) ? brd(r[k]) : r[k];
      return `<td class="${KEY.has(i) ? 'k' : ''}${k === 'percentual' ? ' num' : ''}" data-c="${i}">${esc(v)}</td>`; }).join('')}</tr>`).join('');
    return `<colgroup><col style="width:46px">${COLS.map(c => `<col style="width:${c[2]}px">`).join('')}</colgroup>
      <thead><tr><th></th>${letters}</tr></thead><tbody><tr class="h"><td class="n">1</td>${head}</tr>${body}</tbody>`;
  }
  $('sheet').innerHTML = sheetHTML(140);
  $('sheetMini').innerHTML = sheetHTML(60);
  const colX = []; { let x = 46; COLS.forEach(c => { colX.push([x, c[2]]); x += c[2]; }); }
  $('colTags').innerHTML = TAGS.map(([i, l], j) => `<span class="ctag" data-i="${i}" style="opacity:0">${l}</span>`).join('');
  const sheetView = document.querySelector('.sheet-view');
  const fieldsBox = $('etlFields');
  fieldsBox.innerHTML = COLS.map((c, i) => `<span class="${KEY.has(i) ? '' : 'ctx'}">${c[1]}</span>`).join('');

  // ------------------------------------------------------------ iframe do dashboard
  const app = $('app');
  let W, doc, IND = [];
  const q = sel => doc && doc.querySelector(sel);
  function loadDashboard() {
    W.PI.load(W.PI_DEMO.rows.map(r => ({ ...r, origem: 'Projetos · linha ' })), { title: 'projetos_ficticios.xlsx', reference: W.PI_DEMO.reference, audit: ['Projetos: 450 linhas de projetos', 'Sobre: sem cabeçalho de projetos (ignorada)'], demo: true });
  }
  app.addEventListener('load', () => {
    W = app.contentWindow; doc = app.contentDocument;
    loadDashboard();
    const d = W.PI.state.data, canc = d.filter(r => r.sk === 'canc').length, done = d.filter(r => r.done).length;
    const pr = d.filter(r => r.prorrog > 0);
    IND = [['Taxa de conclusão', 100 * done / (d.length - canc), 1, '%'], ['Prazos vencidos', d.filter(r => r.flags.includes('Prazo vencido')).length, 0, ''],
      ['Prazos prorrogados', pr.length, 0, ''], ['Média de prorrogação', pr.reduce((s, r) => s + r.prorrog, 0) / pr.length, 0, ' dias']];
    $('etlInd').innerHTML = IND.map(([l]) => `<div><small>${l}</small><b>0</b></div>`).join('');
    document.fonts.ready.then(() => { window.READY = true; });
  });

  // ------------------------------------------------------------ roteiro de interação (segundos)
  // move: cursor vai até o elemento; click: clique com destaque + ação real no dashboard
  const MOVES = [
    { a: 30.5, b: 31.2, sel: '#btnImport' },
    { a: 33.0, b: 33.9, sel: '.stack-row[data-value="Equipe Atlas"] .lbl' },
    { a: 35.0, b: 35.8, sel: '.kpi[data-value="Backlog"]' },
    { a: 36.9, b: 37.6, sel: '#btnClear' },
    { a: 38.1, b: 38.8, sel: '[data-tab="1"]' },
    { a: 39.6, b: 40.6, sel: '.tt tbody tr:nth-child(2) th' },
    { a: 41.3, b: 41.9, sel: '[data-tab="2"]' },
    { a: 43.0, b: 43.8, sel: '.kpi[data-value="Prazo vencido"]' },
    { a: 45.0, b: 45.7, sel: '#out details.team summary' },
    { a: 46.3, b: 47.0, sel: '#out details.team[open] .item' , ax: .3 },
    { a: 48.6, b: 49.2, sel: '.drawer .close' },
  ];
  const CLICKS = [
    { t: 31.3, sel: '#btnImport', act: () => { W.PI.loadDemo(); } },
    { t: 34.1, sel: '.stack-row[data-value="Equipe Atlas"]' },
    { t: 36.0, sel: '.kpi[data-value="Backlog"]' },
    { t: 37.8, sel: '#btnClear' },
    { t: 39.0, sel: '[data-tab="1"]' },
    { t: 42.0, sel: '[data-tab="2"]' },
    { t: 44.0, sel: '.kpi[data-value="Prazo vencido"]' },
    { t: 45.9, sel: '#out details.team summary' },
    { t: 47.2, sel: '#out details.team[open] .item' },
    { t: 49.35, sel: '.drawer .close' },
  ];
  // rolagem dentro do dashboard
  const SCROLLS = [
    { a: 25.2, b: 26.6, sel: '#out .grid.g2', off: 90 },
    { a: 28.9, b: 29.9, y: 0 },
    { a: 32.0, b: 33.0, sel: '#out .kpis', off: 70 },
    { a: 39.2, b: 40.2, sel: '#out .tt', off: 120 },
    { a: 40.7, b: 41.3, y: 0 },
    { a: 42.4, b: 43.0, sel: '#out .kpis', off: 70 },
    { a: 44.3, b: 45.0, sel: '#out h2.sec', off: 30 },
  ];
  // câmera: zoom (z) em torno de um ponto do palco
  const CAM = [
    { t: 20.9, z: 1, ax: 540, ay: 700, ty: 70 }, { t: 21.7, z: 1, ax: 540, ay: 700, ty: 0 },
    { t: 24.6, z: 1.08, ax: 540, ay: 640 }, { t: 25.4, z: 1.08, ax: 540, ay: 640 }, { t: 28.6, z: 1.12, ax: 540, ay: 760 },
    { t: 29.8, z: 1, ax: 540, ay: 640 }, { t: 33.0, z: 1, ax: 540, ay: 640 }, { t: 34.2, z: 1.16, ax: 300, ay: 760 },
    { t: 37.0, z: 1.16, ax: 300, ay: 760 }, { t: 38.0, z: 1, ax: 540, ay: 640 }, { t: 39.2, z: 1, ax: 540, ay: 640 },
    { t: 40.3, z: 1.05, ax: 540, ay: 600 }, { t: 41.0, z: 1, ax: 540, ay: 640 }, { t: 42.6, z: 1, ax: 540, ay: 640 },
    { t: 43.4, z: 1.14, ax: 540, ay: 520 }, { t: 44.6, z: 1.14, ax: 540, ay: 520 }, { t: 45.2, z: 1, ax: 540, ay: 640 },
    { t: 47.4, z: 1, ax: 540, ay: 640 }, { t: 48.2, z: 1.12, ax: 900, ay: 560 }, { t: 49.2, z: 1.12, ax: 900, ay: 560 }, { t: 49.6, z: 1, ax: 540, ay: 640 },
  ];
  const CMP = { z: .48, tx: 560 - 40 * .48, ty: 360 - 112 * .48 };

  // ------------------------------------------------------------ helpers de estado
  const done = new Set();
  const once = (k, fn) => { if (!done.has(k)) { done.add(k); fn(); } };
  let cur = [760, 1000], moveFrom = {}, scrollFrom = {};
  function point(sel, ax = .5, ay = .5) {
    const el = q(sel); if (!el) return null;
    const r = el.getBoundingClientRect(), f = app.getBoundingClientRect(), k = f.width / app.offsetWidth;
    return [f.left + (r.left + r.width * ax) * k, f.top + (r.top + r.height * ay) * k];
  }
  function camAt(t) {
    if (t >= 50) return null;
    let i = CAM.length - 1;
    while (i > 0 && CAM[i].t > t) i--;
    const a = CAM[i], b = CAM[i + 1] || a, p = b === a ? 1 : eio(prog(t, a.t, b.t));
    return { z: lerp(a.z, b.z, p), ax: lerp(a.ax, b.ax, p), ay: lerp(a.ay, b.ay, p), ty: lerp(a.ty || 0, b.ty || 0, p) };
  }

  // ------------------------------------------------------------ quadro
  function seek(t) {
    // --- cenas 1 e 2: planilha
    const sheetO = t < 13.4 ? 1 - eio(prog(t, 12.7, 13.4)) : 0;
    $('sheetScene').style.opacity = sheetO;
    if (sheetO > 0) {
      const p2 = eio(prog(t, 6.0, 7.4));
      const z = lerp(.62, .843, p2), tx = lerp(0, 40 - 822 * .843, p2), ty = lerp(0, 230, p2);
      $('sheetCam').style.transform = `translate(${tx}px,${ty}px) scale(${z})`;
      sheetView.scrollTop = t < 6.5 ? 2100 * eio(prog(t, 0, 6.5)) : 2100 + 60 * (t - 6.5);
      sheetView.style.filter = `blur(${lerp(3.4, 0, eio(prog(t, 5.6, 7.0)))}px)`;
      $('scrim').style.opacity = 1 - eio(prog(t, 5.4, 6.4));
      $('hook').style.opacity = 1 - eio(prog(t, 5.3, 6.0));
      document.querySelectorAll('#hook p').forEach(p => { const a = +p.dataset.in, k = eo(prog(t, a, a + .6)); p.style.opacity = k; p.style.transform = `translateY(${(1 - k) * 26}px)`; });
      $('sheet').classList.toggle('focus', t >= 7.0);
      TAGS.forEach(([i], j) => {
        const on = t >= 7.2 + j * .42;
        document.querySelectorAll(`#sheet [data-c="${i}"]`).forEach(c => c.classList.toggle('on', on));
      });
      document.querySelectorAll('.ctag').forEach((tag, j) => {
        const i = +tag.dataset.i, k = eo(prog(t, 7.2 + j * .42, 7.7 + j * .42));
        const [x, w] = colX[i];
        tag.style.left = (tx + (x + w / 2) * z) + 'px';
        tag.style.top = (ty - (j % 2 ? 66 : 126) + (1 - k) * 18) + 'px';
        tag.style.opacity = k;
      });
    }

    // --- cena 3: ETL
    const etlO = fade(t, 12.9, 21.3, .6);
    $('etlScene').style.opacity = etlO;
    if (etlO > 0) {
      [['st1', 13.3], ['st2', 15.5], ['st3', 17.9]].forEach(([id, a]) => { const k = eo(prog(t, a, a + .6)); const el = $(id); el.style.opacity = k; el.style.transform = `translateY(${(1 - k) * 30}px)`; });
      $('etlRows').textContent = Math.round(450 * eo(prog(t, 13.6, 14.8)));
      fieldsBox.querySelectorAll('span').forEach((s, i) => { s.style.opacity = eo(prog(t, 13.9 + i * .08, 14.3 + i * .08)); });
      fieldsBox.classList.toggle('pick', t >= 15.0);
      document.querySelectorAll('#etlChecks li').forEach((li, i) => { const k = eo(prog(t, 16.0 + i * .42, 16.4 + i * .42)); li.style.opacity = k; li.style.transform = `translateX(${(1 - k) * 24}px)`; });
      document.querySelectorAll('#etlInd div').forEach((d, i) => {
        const a = 18.3 + i * .3, k = eo(prog(t, a, a + .5)), [, v, dd, suf] = IND[i] || [];
        d.style.opacity = k; d.style.transform = `scale(${.94 + .06 * k})`;
        if (IND[i]) d.querySelector('b').textContent = fmt(v * eo(prog(t, a, a + 1.2)), dd) + suf;
      });
      document.querySelectorAll('#flow i').forEach((d, i) => { d.style.top = (((t * .32 + i / 3) % 1) * 760) + 'px'; });
    }

    // --- cenas 4 e 5: dashboard real
    if (W) {
      if (t >= 21.25) once('reveal', () => { W.scrollTo(0, 0); loadDashboard(); });
      for (const c of CLICKS) if (t >= c.t) once('c' + c.t, () => { const el = q(c.sel); if (c.act) c.act(); else if (el) el.click(); });
      for (const s of SCROLLS) {
        if (t < s.a) continue;
        const key = 's' + s.a;
        if (!scrollFrom[key]) {
          const el = s.sel ? q(s.sel) : null;
          scrollFrom[key] = [W.scrollY, s.sel ? (el ? el.getBoundingClientRect().top + W.scrollY - (s.off || 0) : W.scrollY) : s.y];
        }
        if (t <= s.b + .05) { const [y0, y1] = scrollFrom[key]; W.scrollTo(0, lerp(y0, y1, eio(prog(t, s.a, s.b)))); }
      }
      if (t >= 49.75) once('reset', () => {
        const dr = doc.getElementById('drawer'); dr.classList.remove('open');
        W.PI.state.tab = 0; W.PI.clearFilters(); W.scrollTo(0, 0);
      });
    }
    const dashO = t < 50 ? fade(t, 20.9, 49.95, .6) : eo(prog(t, 50.0, 50.6)) * (1 - eio(prog(t, 56.7, 57.2)));
    $('dashScene').style.opacity = dashO;
    const c = camAt(t);
    if (c) { $('cam').style.transformOrigin = `${c.ax}px ${c.ay}px`; $('cam').style.transform = `translate(0px,${c.ty}px) scale(${c.z})`; }
    else { $('cam').style.transformOrigin = '0 0'; $('cam').style.transform = `translate(${CMP.tx}px,${CMP.ty}px) scale(${CMP.z})`; }
    const toast = fade(t, 31.4, 33.6, .35);
    $('toast').style.opacity = toast; $('toast').style.transform = `translate(-50%,${(1 - eo(prog(t, 31.4, 31.8))) * -20}px)`;
    $('toastTxt').textContent = t < 31.9 ? 'Lendo planilha…' : '450 linhas · 16 colunas · importação concluída';

    // --- cursor
    const curO = fade(t, 30.1, 49.8, .4);
    const cursor = $('cursor'); cursor.style.opacity = curO;
    if (curO > 0 && W) {
      for (const m of MOVES) {
        if (t < m.a || t > m.b + .9) continue;
        const target = point(m.sel, m.ax ?? .5, m.ay ?? .5); if (!target) continue;
        if (!moveFrom[m.a]) moveFrom[m.a] = cur.slice();
        const from = moveFrom[m.a], p = eio(prog(t, m.a, m.b));
        const dx = target[0] - from[0], dy = target[1] - from[1], dist = Math.hypot(dx, dy) || 1, bend = Math.sin(Math.PI * p) * Math.min(80, dist * .14);
        cur = [lerp(from[0], target[0], p) - dy / dist * bend, lerp(from[1], target[1], p) + dx / dist * bend];
      }
      cursor.style.transform = `translate(${cur[0]}px,${cur[1]}px)`;
      const lastClick = CLICKS.filter(k => t >= k.t).pop();
      const ct = lastClick ? t - lastClick.t : 9;
      const ring = cursor.querySelector('.ring'), arrow = cursor.querySelector('svg');
      ring.style.opacity = ct < .5 ? .95 * (1 - ct / .5) : 0;
      ring.style.transform = `scale(${.3 + 1.0 * eo(clamp(ct / .5))})`;
      arrow.style.transform = `scale(${ct < .14 ? .84 : 1})`;
    }

    // --- cena 6: comparação
    $('cmpScene').style.opacity = t < 50 ? 0 : eo(prog(t, 50.0, 50.6)) * (1 - eio(prog(t, 56.7, 57.2)));
    $('sheetMini').parentElement.style.transform = `scale(.5) translateY(${-Math.max(0, t - 50) * 40}px)`;

    // --- cena 7: assinatura
    const sig = eo(prog(t, 56.9, 57.6));
    $('sigScene').style.opacity = sig;
    document.querySelectorAll('.sig > *').forEach((el, i) => { const k = eo(prog(t, 57.0 + i * .14, 57.6 + i * .14)); el.style.opacity = k; el.style.transform = `${el.classList.contains('sig-mark') ? 'rotate(45deg) ' : ''}translateY(${(1 - k) * 22}px)`; });

    // --- camada fixa
    $('badge').style.opacity = fade(t, 0.2, 57.0, .5);
    $('badge').style.background = t >= 13 && t < 21.1 ? 'rgba(255,255,255,.12)' : '';
    $('badge').style.color = t >= 13 && t < 21.1 ? '#E9D7A8' : '';
    $('brand').style.opacity = fade(t, 21.0, 49.9, .6);
    $('topfade').style.opacity = fade(t, 21.0, 49.9, .6);
    const cap = CAPTIONS.find(([a, b, , kind]) => !kind && t >= a && t < b);
    $('caption').style.opacity = cap ? fade(t, cap[0], cap[1], .35) : 0;
    $('caption').style.transform = cap ? `translateY(${(1 - eo(prog(t, cap[0], cap[0] + .35))) * 16}px)` : '';
    if (cap) $('capTxt').textContent = cap[2];
  }
  window.seek = seek;

  // pré-visualização em tempo real (sem ?render)
  if (!/render/.test(location.search)) {
    let t0 = null;
    const loop = now => { if (window.READY) { t0 ??= now; const t = ((now - t0) / 1000) % 60; seek(t); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
})();
