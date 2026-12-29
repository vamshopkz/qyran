/* Qyran — калькулятор: маленькая модель ошибается в арифметике, поэтому точные числа считаем сами и даём ей готовыми. */
(function () {
  const n = (s) => parseFloat(String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'));
  const f = (x) => (Math.round(x * 100) / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  const NUM = '(\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?)';
  window.QY_CALC = function (text) {
    const s = ' ' + String(text || '').slice(0, 2000) + ' ', out = [];
    const add = (l) => { if (!out.includes(l) && out.length < 6) out.push(l); };
    /* выражения: 345*27, (12 000 + 500) / 7 */
    for (const m of s.matchAll(/[\d(][\d\s\u00a0.,()]*(?:[+\-−–*×х·/÷:][\s\u00a0]*[\d(][\d\s\u00a0.,()]*)+/gi)) {
      const raw = m[0].trim().replace(/[.,:]+$/, '');
      if (/^\d{1,4}([-–−.:/])\d{1,2}(\1\d{1,4})?$/.test(raw) && !/[*×х]/i.test(raw)) continue;   // даты, время, диапазоны
      const e = raw.replace(/[\s\u00a0\u202f]/g, '').replace(/,/g, '.').replace(/[×х·]/gi, '*').replace(/[÷:]/g, '/').replace(/[−–]/g, '-');
      if (!/^[\d.()+\-*/]+$/.test(e) || !/[+*/]|\d-\d/.test(e)) continue;
      try { const v = Function('"use strict";return(' + e + ')')(); if (Number.isFinite(v)) add(raw + ' = ' + f(v)); } catch (x) { /* не выражение */ }
    }
    const money = [...s.matchAll(new RegExp(NUM + '\\s*(?:₸|тг|тенге|теңге|руб|₽|\\$|¥|юан)', 'gi'))].map((m) => n(m[1]));
    const pct = [...s.matchAll(new RegExp(NUM + '\\s*(?:%|процент|пайыз)', 'gi'))].map((m) => n(m[1]));
    const qm = new RegExp(NUM + '\\s*(?:шт|штук|единиц|дана|пар(?:а|ы)?\\b|упаков|короб)', 'i').exec(s), qty = qm ? n(qm[1]) : 0;
    if (/наценк|үстеме|markup/i.test(s)) {
      if (money.length === 1 && pct.length === 1) {
        const c = money[0], p = c * (1 + pct[0] / 100);
        add('закупка ' + f(c) + ', наценка ' + f(pct[0]) + ' %: цена продажи ' + f(p) + ', прибыль с одной штуки ' + f(p - c));
        if (qty > 1) add('на ' + f(qty) + ' шт.: закупка ' + f(c * qty) + ', выручка ' + f(p * qty) + ', прибыль ' + f((p - c) * qty));
      } else if (money.length === 2 && !pct.length) {
        const [a, b] = money[0] < money[1] ? money : [money[1], money[0]];
        add('закупка ' + f(a) + ', продажа ' + f(b) + ': прибыль ' + f(b - a) + ', наценка ' + f((b - a) / a * 100) + ' %, маржа ' + f((b - a) / b * 100) + ' %');
      }
    } else if (/скидк|жеңілдік|discount/i.test(s) && money.length === 1 && pct.length === 1) {
      add('скидка ' + f(pct[0]) + ' % с ' + f(money[0]) + ': минус ' + f(money[0] * pct[0] / 100) + ', новая цена ' + f(money[0] * (1 - pct[0] / 100)));
    }
    for (const m of s.matchAll(new RegExp(NUM + '\\s*(?:%|процент\\S*)\\s*(?:от|из|of)\\s*' + NUM, 'gi'))) add(f(n(m[1])) + ' % от ' + f(n(m[2])) + ' = ' + f(n(m[1]) * n(m[2]) / 100));
    return out;
  };
})();
