/* As minhas casas — portfólio guardado no navegador (localStorage 'pc_casas'), estimativa mensal de cada casa.
   Estimativa: CASAS.estimate (mesma fórmula da página Vender) + CASAS.monthly (referência do INE levada a cada
   mês pela avaliação bancária do concelho). */
(function () {
  'use strict';
  var KEY = 'pc_casas';
  var $ = function (id) { return document.getElementById(id); };
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var MESF = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var TIPN = { '1': 'T0/T1', '2': 'T2', '3': 'T3', '4': 'T4+' };
  function grp(n) { return String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function eur(v) { return (v < 0 ? '−' : '') + grp(Math.round(v / 1000) * 1000) + ' €'; }
  function pct(x) { var r = Math.round(x * 1000) / 10; return (r > 0 ? '+' : r < 0 ? '−' : '') + String(Math.abs(r)).replace('.', ',') + '%'; }
  function mlab(m, longo) { var y = m.slice(0, 4), i = +m.slice(5, 7) - 1; return (longo ? MESF : MES)[i] + (longo ? ' de ' : ' ') + y; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function save(L) { try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) {} }

  var DATA = null, AVM = null;

  function chart(el, pts, compra) {
    var W = Math.max(280, el.clientWidth), H = W < 520 ? 190 : 220, L = 64, R = 14, T = 12, B = 26, pw = W - L - R, ph = H - T - B;
    var vs = pts.map(function (p) { return p[1]; }).concat(compra && compra.preco ? [compra.preco] : []);
    var mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs), pad = (mx - mn) * 0.12 || mx * 0.05;
    var y0 = mn - pad, y1 = mx + pad, step = Math.pow(10, Math.floor(Math.log10((y1 - y0) / 3)));
    [1, 2, 2.5, 5, 10].some(function (m) { if ((y1 - y0) / (step * m) <= 4) { step *= m; return true; } });
    var X = function (i) { return L + i / (pts.length - 1) * pw; }, Y = function (v) { return T + ph - (v - y0) / (y1 - y0) * ph; };
    var s = ['<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Estimativa mensal do valor da casa" style="display:block">'];
    for (var g = Math.ceil(y0 / step) * step; g <= y1; g += step) {
      s.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(g).toFixed(1) + '" y2="' + Y(g).toFixed(1) + '" stroke="#D8CFBC" stroke-dasharray="2 3"/>');
      s.push('<text x="' + (L - 6) + '" y="' + (Y(g) + 4).toFixed(1) + '" text-anchor="end" font-family="Courier Prime, monospace" font-size="11" fill="#6E655A">' + grp(g / 1000) + ' mil</text>');
    }
    pts.forEach(function (p, i) {
      if (p[0].slice(5) === '01') s.push('<text x="' + X(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-family="Courier Prime, monospace" font-size="11" fill="#6E655A">' + p[0].slice(0, 4) + '</text>');
    });
    if (compra && compra.preco) {
      s.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(compra.preco).toFixed(1) + '" y2="' + Y(compra.preco).toFixed(1) + '" stroke="#6E655A" stroke-width="1"/>');
      s.push('<text x="' + (L + 4) + '" y="' + (Y(compra.preco) - 5).toFixed(1) + '" font-family="Courier Prime, monospace" font-size="11" fill="#6E655A">preço de compra</text>');
    }
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join('');
    s.push('<path d="' + d + '" fill="none" stroke="#9B1C1C" stroke-width="2.25" stroke-linejoin="round"/>');
    pts.forEach(function (p, i) { s.push('<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="6" fill="transparent"><title>' + mlab(p[0], true) + ': ' + eur(p[1]) + '</title></circle>'); });
    var l = pts[pts.length - 1];
    s.push('<circle cx="' + X(pts.length - 1).toFixed(1) + '" cy="' + Y(l[1]).toFixed(1) + '" r="4" fill="#9B1C1C"/>');
    s.push('</svg>');
    el.innerHTML = s.join('');
  }

  function render() {
    var L = load(), box = $('mc-list'), tot = 0, tot12 = 0, n = 0, lastM = '';
    if (!L.length) {
      box.innerHTML = '<div class="mc-empty"><p>Ainda não tem casas guardadas.</p><p>Calcule o valor da sua casa na página <a href="/vender">Vender</a> e carregue em <b>Guardar nas minhas casas</b>. Passa a ver aqui a estimativa de cada mês.</p></div>';
      $('mc-sum').innerHTML = ''; return;
    }
    box.innerHTML = '';
    L.forEach(function (c, idx) {
      var p = new URLSearchParams(c.q), est = CASAS.estimate(DATA, p), ser = est && CASAS.monthly(DATA, AVM, est);
      var card = document.createElement('section'); card.className = 'mc-card';
      if (!est || !ser) {
        card.innerHTML = '<h2>' + esc(c.nome) + '</h2><p>Não foi possível calcular esta casa (a zona deixou de ter dados no INE).</p><p><a href="/vender?' + esc(c.q) + '">Rever</a> · <button class="mc-del" data-i="' + idx + '">Apagar</button></p>';
        box.appendChild(card); return;
      }
      var pts = ser.pts, last = pts[pts.length - 1], y = pts.length > 12 ? pts[pts.length - 13] : null;
      tot += last[1]; if (y) tot12 += y[1]; n++; lastM = last[0];
      var zona = est.g.n + (est.g.l === 6 && est.mun ? ' · ' + est.mun.n : ' (concelho)');
      var desc = (est.tipo === 'mo' ? 'Moradia' : 'Apartamento') + (est.tip ? ' ' + TIPN[est.tip] : '') + ' · ' + Math.round(est.area) + ' m² brutos' + (est.estado === 'nv' ? ' · nova' : '');
      var compra = c.compra && c.compra.preco ? c.compra : null, gain = compra ? last[1] - compra.preco : null;
      card.innerHTML =
        '<div class="mc-head"><div><h2>' + esc(c.nome) + '</h2><p class="mc-z">' + esc(zona) + ' · ' + esc(desc) + '</p></div>' +
        '<div class="mc-v"><span class="mc-big">' + eur(last[1]) + '</span><span class="mc-m">estimativa de ' + mlab(last[0], true) + '</span></div></div>' +
        '<div class="mc-kpis">' +
        (y ? '<span><b>' + pct(last[1] / y[1] - 1) + '</b> em 12 meses</span>' : '') +
        (compra ? '<span><b>' + (gain >= 0 ? '+' : '−') + eur(Math.abs(gain)) + '</b> (' + pct(last[1] / compra.preco - 1) + ') desde a compra' + (compra.data ? ', ' + esc(mlab(compra.data, false)) : '') + '</span>' : '') +
        '<span>intervalo provável ' + eur(last[1] * 0.9) + ' – ' + eur(last[1] * 1.1) + '</span></div>' +
        '<div class="mc-chart"></div>' +
        '<p class="mc-note">' + (ser.method === 'av' ? 'Avaliação bancária de moradias do concelho (média de 3 meses), mês a mês' : 'Preço de venda do INE (12 meses até ' + mlab(ser.ineEnd, false) + ') levado a cada mês pela avaliação bancária (média de 3 meses) ' + (ser.local ? 'do concelho' : 'de Portugal (o concelho tem poucas avaliações)')) + ', × características da casa' + (est.adj.items.length ? ' (' + esc(CASAS.describe(est.adj)) + ')' : '') + '.</p>' +
        '<p class="mc-act"><a href="/vender?' + esc(c.q) + '">Ver o cálculo completo</a> · <button class="mc-edit" data-i="' + idx + '">Preço de compra</button> · <button class="mc-del" data-i="' + idx + '">Apagar</button></p>';
      box.appendChild(card);
      var cv = card.querySelector('.mc-chart'); chart(cv, pts, compra); cv._redraw = function () { chart(cv, pts, compra); };
    });
    $('mc-sum').innerHTML = n ? '<div class="mc-total"><span class="mc-tl">' + (n > 1 ? n + ' casas · valor total estimado' : 'Valor estimado') + ' em ' + mlab(lastM, true) + '</span><span class="mc-tv">' + eur(tot) + '</span>' + (tot12 ? '<span class="mc-tc">' + pct(tot / tot12 - 1) + ' em 12 meses</span>' : '') + '</div>' : '';
    box.querySelectorAll('.mc-del').forEach(function (b) { b.addEventListener('click', function () { var L = load(); var c = L[+b.dataset.i]; if (c && confirmDel(c.nome)) { L.splice(+b.dataset.i, 1); save(L); render(); } }); });
    box.querySelectorAll('.mc-edit').forEach(function (b) { b.addEventListener('click', function () { editCompra(+b.dataset.i); }); });
  }
  function confirmDel(nome) { return window.confirm('Apagar "' + nome + '" das suas casas?'); }
  function editCompra(i) {
    var L = load(), c = L[i]; if (!c) return;
    var cur = c.compra || {};
    var preco = window.prompt('Preço de compra (€), em branco para não usar:', cur.preco ? String(cur.preco) : '');
    if (preco === null) return;
    preco = parseFloat(String(preco).replace(/[^\d,.]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.'));
    var data = preco ? window.prompt('Mês da compra (AAAA-MM), opcional:', cur.data || '') : '';
    c.compra = preco ? { preco: preco, data: /^\d{4}-\d{2}$/.test(data || '') ? data : '' } : null;
    save(L); render();
  }

  $('mc-export').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(load(), null, 1)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'minhas-casas.json'; a.click();
  });
  $('mc-import').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return;
    f.text().then(function (t) {
      try { var add = JSON.parse(t); if (!Array.isArray(add)) throw 0; var L = load(); add.forEach(function (c) { if (c && c.q && !L.some(function (x) { return x.q === c.q; })) L.push(c); }); save(L); render(); }
      catch (err) { window.alert('Ficheiro inválido.'); }
    });
  });

  Promise.all([fetch('/data/habitacao.json').then(function (r) { return r.json(); }), fetch('/data/avaliacao_mensal.json').then(function (r) { return r.json(); })])
    .then(function (r) { DATA = r[0]; AVM = r[1]; render(); })
    .catch(function () { $('mc-list').innerHTML = '<p>Não foi possível carregar os dados. Tente recarregar a página.</p>'; });
  var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { document.querySelectorAll('.mc-chart').forEach(function (c) { c._redraw && c._redraw(); }); }, 150); });
})();
