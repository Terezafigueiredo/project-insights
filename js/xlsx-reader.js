/* Leitor XLSX sem dependências.
 * Um .xlsx é um ZIP com XMLs. Lemos o diretório central do ZIP, descompactamos cada
 * parte com DecompressionStream('deflate-raw') e interpretamos os XMLs com DOMParser.
 * Técnica herdada da versão original do painel; aqui ela foi isolada e generalizada.
 */
(function () {
  'use strict';

  async function unzip(buffer) {
    const a = new Uint8Array(buffer), v = new DataView(a.buffer);
    const u16 = i => v.getUint16(i, true), u32 = i => v.getUint32(i, true);
    const dec = new TextDecoder(), entries = new Map();
    let end = a.length - 22;
    while (end >= 0 && u32(end) !== 0x06054b50) end--;            // fim do diretório central
    if (end < 0) throw new Error('Arquivo não é um .xlsx válido.');
    for (let p = u32(end + 16), n = u16(end + 10); n--;) {
      const nameLen = u16(p + 28), local = u32(p + 42);
      const start = local + 30 + u16(local + 26) + u16(local + 28);
      entries.set(dec.decode(a.subarray(p + 46, p + 46 + nameLen)), { start, size: u32(p + 20), method: u16(p + 10) });
      p += 46 + nameLen + u16(p + 30) + u16(p + 32);
    }
    return {
      has: k => entries.has(k),
      async text(k) {
        const e = entries.get(k);
        if (!e) throw new Error('Parte ausente: ' + k);
        const blob = new Blob([a.slice(e.start, e.start + e.size)]);
        if (!e.method) return blob.text();
        return new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      }
    };
  }

  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const colIndex = ref => [...ref.replace(/\d/g, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

  /** Retorna [{name, rows:[[valor,...],...]}] com valores de texto ou número (datas ficam como número serial). */
  async function readXlsx(file) {
    if (typeof DecompressionStream !== 'function') throw new Error('Navegador sem suporte a DecompressionStream. Use Chrome, Edge ou Firefox atualizados.');
    const zip = await unzip(await file.arrayBuffer());
    const book = xml(await zip.text('xl/workbook.xml'));
    const rels = xml(await zip.text('xl/_rels/workbook.xml.rels'));
    const shared = zip.has('xl/sharedStrings.xml')
      ? [...xml(await zip.text('xl/sharedStrings.xml')).querySelectorAll('si')].map(si =>
          [...si.querySelectorAll('t')].map(t => t.textContent).join(''))
      : [];
    const target = id => [...rels.querySelectorAll('Relationship')].find(r => r.getAttribute('Id') === id)?.getAttribute('Target') || '';
    const sheets = [];
    for (const sh of book.querySelectorAll('sheet')) {
      let path = target(sh.getAttribute('r:id'));
      if (!path.includes('worksheets/')) continue;
      path = path.startsWith('/') ? path.slice(1) : 'xl/' + path.replace(/^\.\//, '');
      const doc = xml(await zip.text(path)), rows = [];
      for (const r of doc.querySelectorAll('sheetData row')) {
        const line = []; let next = 0;
        for (const c of r.querySelectorAll('c')) {
          const ref = c.getAttribute('r'), i = ref ? colIndex(ref) : next;
          next = i + 1;
          const type = c.getAttribute('t'), raw = c.querySelector('v')?.textContent ?? '';
          let val = raw;
          if (type === 's') val = shared[+raw] ?? '';
          else if (type === 'inlineStr') val = [...c.querySelectorAll('is t')].map(t => t.textContent).join('');
          else if (type === 'b') val = raw === '1' ? 'VERDADEIRO' : 'FALSO';
          line[i] = typeof val === 'string' ? val.trim() : val;
        }
        rows.push({ n: +r.getAttribute('r') || rows.length + 1, cells: line });
      }
      sheets.push({ name: sh.getAttribute('name'), rows });
    }
    return sheets;
  }

  window.readXlsx = readXlsx;
})();
