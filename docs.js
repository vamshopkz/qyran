/* Qyran — чтение файлов прямо на устройстве: Word, Excel, PowerPoint (это zip с XML), PDF (pdf.js), обычный текст. */
(function () {
  async function inflate(buf) {
    const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  async function unzip(ab) {
    const v = new DataView(ab), u8 = new Uint8Array(ab), out = {};
    let e = ab.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('zip');
    let p = v.getUint32(e + 16, true);
    const n = v.getUint16(e + 10, true), td = new TextDecoder();
    for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) {
      const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      const name = td.decode(u8.subarray(p + 46, p + 46 + nl));
      const st = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
      const raw = u8.subarray(st, st + cs);
      out[name] = async () => td.decode(m === 8 ? await inflate(raw) : raw);
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const all = (d, tag) => Array.from(d.getElementsByTagName('*')).filter((x) => x.localName === tag);
  const num = (s) => +(/(\d+)\.xml$/.exec(s) || [0, 0])[1];

  async function docx(z) {
    const d = xml(await z['word/document.xml']());
    return all(d, 'p').map((p) => all(p, 't').map((t) => t.textContent).join('')).join('\n');
  }
  async function xlsx(z) {
    const ss = z['xl/sharedStrings.xml'] ? all(xml(await z['xl/sharedStrings.xml']()), 'si').map((x) => all(x, 't').map((t) => t.textContent).join('')) : [];
    const names = Object.keys(z).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => num(a) - num(b));
    let out = '';
    for (const [i, k] of names.entries()) {
      out += 'Лист ' + (i + 1) + '\n';
      for (const r of all(xml(await z[k]()), 'row')) {
        out += all(r, 'c').map((c) => { const v = all(c, 'v')[0], ty = c.getAttribute('t'); return ty === 's' ? ss[+(v ? v.textContent : 0)] || '' : ty === 'inlineStr' ? all(c, 't').map((t) => t.textContent).join('') : v ? v.textContent : ''; }).join(' | ') + '\n';
        if (out.length > 200000) return out;
      }
    }
    return out;
  }
  async function pptx(z) {
    const names = Object.keys(z).filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a, b) => num(a) - num(b));
    let out = '';
    for (const [i, k] of names.entries()) out += 'Слайд ' + (i + 1) + '\n' + all(xml(await z[k]()), 'p').map((p) => all(p, 't').map((t) => t.textContent).join('')).filter(Boolean).join('\n') + '\n\n';
    return out;
  }
  let pdfLib = null;
  async function pdf(ab) {
    if (!pdfLib) { pdfLib = await import(new URL('vendor/pdf.min.mjs', document.baseURI).href); pdfLib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', document.baseURI).href; }
    const d = await pdfLib.getDocument({ data: ab }).promise;
    let out = '';
    for (let i = 1; i <= d.numPages && out.length < 200000; i++) {
      const c = await (await d.getPage(i)).getTextContent();
      out += 'Страница ' + i + '\n' + c.items.map((x) => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n\n';
    }
    return { text: out, pages: d.numPages };
  }
  window.QY_READ = async function (file, ext) {
    if (ext === 'pdf') return pdf(await file.arrayBuffer());
    if (['docx', 'xlsx', 'pptx'].includes(ext)) {
      const z = await unzip(await file.arrayBuffer());
      return { text: await { docx, xlsx, pptx }[ext](z), pages: null };
    }
    let s = await file.text();
    if (ext === 'html' || ext === 'htm') s = new DOMParser().parseFromString(s, 'text/html').body.innerText || s;
    return { text: s, pages: null };
  };
  /* длинный файл не помещается в память модели: берём начало и куски, где есть слова из вопроса */
  window.QY_PICK = function (text, q, limit) {
    text = text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (text.length <= limit) return { text, cut: false };
    const size = Math.min(900, Math.max(260, Math.floor(limit / 5))), parts = [];
    /* режем по концу предложения, чтобы не разрывать факты */
    for (let i = 0; i < text.length;) { let e = Math.min(text.length, i + size); if (e < text.length) { const m = text.slice(i + Math.floor(size * 0.6), e).search(/[.!?\n](?=\s[^.!?\n]*$)/); if (m > 0) e = i + Math.floor(size * 0.6) + m + 1; } parts.push({ i, s: text.slice(i, e) }); i = e; }
    const words = (q.toLowerCase().match(/[\p{L}\d]{4,}/gu) || []).map((w) => w.slice(0, Math.max(4, w.length - 3)));
    const num = /когда|сколько|какая|какой|высот|год|дат|цен|населен|when|how|қашан|қанша/i.test(q);
    /* слово, которое есть в каждом куске, ничего не подсказывает; редкое — подсказывает */
    const rare = {}; words.forEach((w) => { rare[w] = 1 + 3 * (1 - parts.filter((p) => p.s.toLowerCase().includes(w)).length / parts.length); });
    parts.forEach((p, k) => { const l = p.s.toLowerCase(); p.r = words.reduce((a, w) => a + Math.min(3, l.split(w).length - 1) * rare[w], 0); if (num && p.r && /\d/.test(l)) p.r += 1; p.r = p.r + (k === 0 ? 1000 : 0); });
    const hit = parts.some((p) => p.r > 0 && p.r < 1000);
    if (!hit) { const step = Math.max(1, Math.floor(parts.length / Math.floor(limit / size))); parts.forEach((p, k) => { if (k % step === 0) p.r += 1; }); }
    const pick = [...parts].sort((a, b) => b.r - a.r || a.i - b.i).slice(0, Math.max(1, Math.floor(limit / size))).sort((a, b) => a.i - b.i);
    return { text: pick.map((p) => p.s).join('\n…\n'), cut: true };
  };
})();
