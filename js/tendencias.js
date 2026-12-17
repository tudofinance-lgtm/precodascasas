/* Tendências do mercado — gráficos de linhas a partir de /data/tendencias.json (sem bibliotecas). */
(function () {
  var INK = '#1C1A17', RED = '#9B1C1C', OLIVE = '#6B6A2E', MUTE = '#6E655A', GRID = '#D8CFBC';
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var MESF = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var START = 2011;

  function n(v, d) { var s = Math.abs(v).toFixed(d || 0).split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' '); return (v < 0 ? '−' : '') + s.join(','); }
  function pct(v) { return (v >= 0 ? '+' : '−') + n(Math.abs(v) * 100, 1) + '%'; }
  function tnum(p) {   // '2024-03' → 2024.208 ; '2024-Q1' → 2024.125 (meio do período)
    var q = p.match(/^(\d{4})-Q(\d)$/); if (q) return +q[1] + (q[2] * 3 - 1.5) / 12;
    var m = p.match(/^(\d{4})-(\d{2})$/); return +m[1] + (m[2] - 0.5) / 12;
  }
  function plabel(p, longo) {
    var q = p.match(/^(\d{4})-Q(\d)$/); if (q) return q[2] + '.º trim. ' + q[1];
    var m = p.match(/^(\d{4})-(\d{2})$/); return (longo ? MESF : MES)[+m[2] - 1] + (longo ? ' de ' : ' ') + m[1];
  }
  // média móvel de k períodos (só onde há k valores seguidos)
  function ma(pts, k) {
    var out = [];
    for (var i = k - 1; i < pts.length; i++) { var s = 0; for (var j = i - k + 1; j <= i; j++) s += pts[j][1]; out.push([pts[i][0], s / k]); }
    return out;
  }
  function valAt(pts, p) { for (var i = pts.length - 1; i >= 0; i--) if (pts[i][0] === p) return pts[i][1]; return null; }
  function shiftP(p, months) {
    var q = p.match(/^(\d{4})-Q(\d)$/);
    if (q) { var k = +q[1] * 4 + (+q[2] - 1) - months / 3; return Math.floor(k / 4) + '-Q' + (k % 4 + 1); }
    var m = p.match(/^(\d{4})-(\d{2})$/); var t = +m[1] * 12 + (+m[2] - 1) - months;
    return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0');
  }
  // Sinal: variação num ano da média móvel, e se essa variação está a aumentar ou a diminuir face a 3 meses antes
  function signal(trend) {
    var last = trend[trend.length - 1], p = last[0];
    var a = valAt(trend, shiftP(p, 12)), b = valAt(trend, shiftP(p, 3)), c = b !== null ? valAt(trend, shiftP(shiftP(p, 3), 12)) : null;
    if (a === null) return null;
    var yoy = last[1] / a - 1, prev = (b !== null && c) ? b / c - 1 : null;
    var acc = prev === null ? 0 : yoy - prev, txt, cls;
    if (yoy > 0.02) { txt = acc >= -0.005 ? 'A subir e a acelerar' : 'A subir, mas a abrandar'; cls = acc >= -0.005 ? 'up' : 'upslow'; }
    else if (yoy < -0.02) { txt = acc <= 0.005 ? 'A descer' : 'A descer, mas menos'; cls = acc <= 0.005 ? 'down' : 'downslow'; }
    else { txt = 'Estável'; cls = 'flat'; }
    var arrow = { up: '↑', upslow: '↗', flat: '→', down: '↓', downslow: '↘' }[cls];
    return { yoy: yoy, txt: txt, cls: cls, arrow: arrow, p: p };
  }

  function chart(el, lines, o) {
    var W = Math.max(280, el.clientWidth), mob = W < 560, H = mob ? 250 : 300;
    var L = mob ? 50 : 58, R = 12, T = 14, B = 28, pw = W - L - R, ph = H - T - B;
    var all = []; lines.forEach(function (ln) { ln.pts = ln.pts.filter(function (p) { return tnum(p[0]) >= START; }); ln.pts.forEach(function (p) { all.push(p); }); });
    var x0 = Math.min.apply(null, all.map(function (p) { return tnum(p[0]); })), x1 = Math.max.apply(null, all.map(function (p) { return tnum(p[0]); }));
    var vmin = Math.min.apply(null, all.map(function (p) { return p[1]; })), vmax = Math.max.apply(null, all.map(function (p) { return p[1]; }));
    var y0 = o.zero ? 0 : vmin - (vmax - vmin) * 0.08, y1 = vmax + (vmax - y0) * 0.06;
    var step = Math.pow(10, Math.floor(Math.log10((y1 - y0) / 4))); [1, 2, 2.5, 5, 10].some(function (m) { if ((y1 - y0) / (step * m) <= 5) { step *= m; return true; } });
    y0 = Math.floor(y0 / step) * step;
    var X = function (t) { return L + (t - x0) / (x1 - x0) * pw; }, Y = function (v) { return T + ph - (v - y0) / (y1 - y0) * ph; };
    var s = ['<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + o.label + '" style="display:block;touch-action:pan-y">'];
    for (var g = y0; g <= y1 + 1e-9; g += step) {
      s.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(g).toFixed(1) + '" y2="' + Y(g).toFixed(1) + '" stroke="' + GRID + '" stroke-width="1"' + (g === 0 ? '' : ' stroke-dasharray="2 3"') + '/>');
      s.push('<text x="' + (L - 6) + '" y="' + (Y(g) + 4).toFixed(1) + '" text-anchor="end" font-family="Courier Prime, monospace" font-size="12" fill="' + MUTE + '">' + (mob && g >= 10000 ? n(g / 1000) + ' mil' : n(g)) + '</text>');
    }
    var ys = Math.ceil(x0), ye = Math.floor(x1), every = (ye - ys) / (pw / 46) > 1 ? Math.ceil((ye - ys) / (pw / 46)) : 1;
    var lastLab = -1e9;
    for (var yr = ys; yr <= ye; yr++) {
      if ((yr - ys) % every) continue;
      s.push('<line x1="' + X(yr).toFixed(1) + '" x2="' + X(yr).toFixed(1) + '" y1="' + (T + ph) + '" y2="' + (T + ph + 4) + '" stroke="' + MUTE + '"/>');
      var lx = X(Math.min(yr + 0.5, x1)); if (lx - lastLab < (mob ? 30 : 44)) continue; lastLab = lx;
      s.push('<text x="' + lx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-family="Courier Prime, monospace" font-size="12" fill="' + MUTE + '">' + (mob && every > 1 ? "'" + String(yr).slice(2) : yr) + '</text>');
    }
    lines.forEach(function (ln) {
      var d = ln.pts.map(function (p, i) { return (i ? 'L' : 'M') + X(tnum(p[0])).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join('');
      s.push('<path d="' + d + '" fill="none" stroke="' + ln.color + '" stroke-width="' + (ln.w || 2) + '" stroke-linejoin="round" stroke-linecap="round"' + (ln.op ? ' opacity="' + ln.op + '"' : '') + (ln.dash ? ' stroke-dasharray="' + ln.dash + '"' : '') + '/>');
    });
    s.push('<g class="hv" style="display:none"><line class="hl" y1="' + T + '" y2="' + (T + ph) + '" stroke="' + INK + '" stroke-width="1"/>');
    lines.forEach(function (ln, i) { s.push('<circle class="hd' + i + '" r="4" fill="' + ln.color + '" stroke="#FBF7EE" stroke-width="2"/>'); });
    s.push('</g><rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" fill="transparent" class="hit"/></svg>');
    el.innerHTML = s.join('');
    var svg = el.firstChild, hv = svg.querySelector('.hv'), tip = el.parentNode.querySelector('.ttip');
    function near(ln, t) { var best = null, bd = 1e9; ln.pts.forEach(function (p) { var dd = Math.abs(tnum(p[0]) - t); if (dd < bd) { bd = dd; best = p; } }); return bd < (o.q ? 0.2 : 0.06) ? best : null; }
    function move(ev) {
      var r = svg.getBoundingClientRect(), t = x0 + (ev.clientX - r.left - L) / pw * (x1 - x0);
      if (t < x0 - 0.1 || t > x1 + 0.1) return hide();
      var ref = near(lines[0], t) || lines.map(function (ln) { return near(ln, t); }).filter(Boolean)[0]; if (!ref) return hide();
      var tx = X(tnum(ref[0])); hv.style.display = ''; hv.querySelector('.hl').setAttribute('x1', tx); hv.querySelector('.hl').setAttribute('x2', tx);
      var rows = ['<b>' + plabel(ref[0], true) + '</b>'];
      lines.forEach(function (ln, i) {
        var p = near(ln, tnum(ref[0])), c = hv.querySelector('.hd' + i);
        if (!p) { c.style.display = 'none'; return; }
        c.style.display = ''; c.setAttribute('cx', X(tnum(p[0]))); c.setAttribute('cy', Y(p[1]));
        rows.push('<span style="color:' + ln.color + '">■</span> ' + ln.name + ': ' + o.fmt(p[1]));
      });
      tip.innerHTML = rows.join('<br>'); tip.style.display = 'block';
      var left = tx + 14; if (left + tip.offsetWidth > W) left = tx - tip.offsetWidth - 14;
      tip.style.left = Math.max(0, left) + 'px'; tip.style.top = (T + 4) + 'px';
    }
    function hide() { hv.style.display = 'none'; tip.style.display = 'none'; }
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', hide);
  }

  var CFG = {
    credito: { label: 'Montante de novos créditos à habitação por mês', fmt: function (v) { return n(v) + ' M€'; }, zero: true,
      lines: function (S) { var p = S.linhas.Total; return [{ name: 'Média de 12 meses', pts: ma(p, 12), color: INK, w: 2.5, trend: true }, { name: 'Cada mês', pts: p, color: RED, w: 1.25, op: 0.55 }]; } },
    transacoes: { label: 'Número de casas vendidas por trimestre', fmt: function (v) { return n(v); }, zero: true, q: true,
      lines: function (S) { var p = S.linhas.Total; return [{ name: 'Média de 4 trimestres', pts: ma(p, 4), color: INK, w: 2.5, trend: true }, { name: 'Cada trimestre', pts: p, color: RED, w: 1.25, op: 0.55 }]; } },
    avaliacao: { label: 'Avaliação bancária mediana em euros por metro quadrado', fmt: function (v) { return n(v) + ' €/m²'; },
      lines: function (S) { return [{ name: 'Total', pts: S.linhas.Total, color: INK, w: 2.5, trend: true }, { name: 'Apartamentos', pts: S.linhas.Apartamentos, color: RED, w: 1.75 }, { name: 'Moradias', pts: S.linhas.Moradias, color: OLIVE, w: 1.75 }]; } },
    oferta: { label: 'Casas novas licenciadas e concluídas', fmt: function (v) { return n(v) + ' casas'; }, zero: true,
      lines: function (S, C) { return [{ name: 'Licenciadas (últimos 3 meses)', pts: S.linhas.Total, color: RED, w: 2.25, trend: true }, { name: 'Concluídas no trimestre', pts: C.linhas.Total, color: INK, w: 2.25 }]; } }
  };

  function render(D) {
    var S = D.series, sum = [];
    Object.keys(CFG).forEach(function (k) {
      var box = document.getElementById('tg-' + k); if (!box) return;
      var c = CFG[k], src = k === 'oferta' ? S.licencas : S[k]; if (!src) return;
      var lines = c.lines(src, S.concluidos);
      var trend = lines.filter(function (l) { return l.trend; })[0], sg = signal(k === 'oferta' ? ma(trend.pts, 12) : trend.pts), raw = lines.filter(function (l) { return !l.trend; })[0];
      var last = (k === 'credito' || k === 'transacoes') ? raw.pts[raw.pts.length - 1] : trend.pts[trend.pts.length - 1];
      var kpi = box.querySelector('.kpi');
      kpi.innerHTML = '<span class="kv">' + c.fmt(last[1]) + '</span><span class="kp">' + plabel(last[0], true) + '</span>' +
        (sg ? '<span class="sig ' + sg.cls + '">' + sg.arrow + ' ' + sg.txt + ' · ' + pct(sg.yoy) + ' num ano' + (k === 'credito' || k === 'transacoes' ? ' (média)' : '') + '</span>' : '');
      if (sg) sum.push({ k: k, sg: sg, name: box.getAttribute('data-short') });
      box.querySelector('.lg').innerHTML = lines.map(function (l) { return '<span><i style="background:' + l.color + (l.op ? ';opacity:' + l.op : '') + ';height:' + Math.max(2, l.w) + 'px"></i>' + l.name + '</span>'; }).join('');
      var cv = box.querySelector('.cv'), draw = function () { chart(cv, c.lines(src, S.concluidos), c); };
      draw(); box._draw = draw;
      box.querySelector('.src').textContent = 'Fonte: ' + src.fonte + (k === 'oferta' && S.concluidos ? ' e ' + S.concluidos.fonte : '') + '.';
    });
    var th = document.getElementById('tg-resumo');
    if (th) th.innerHTML = sum.map(function (x) { return '<a href="#tg-' + x.k + '" class="rs ' + x.sg.cls + '"><span class="rn">' + x.name + '</span><span class="ra">' + x.sg.arrow + '</span><span class="rt">' + x.sg.txt + '</span><span class="ry">' + pct(x.sg.yoy) + ' num ano</span></a>'; }).join('');
    var up = document.getElementById('tg-upd'); if (up && D.atualizado) up.textContent = D.atualizado.split('-').reverse().join('/');
    var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { document.querySelectorAll('.tg').forEach(function (b) { b._draw && b._draw(); }); }, 150); });
  }

  fetch('/data/tendencias.json?v=' + Math.floor(Date.now() / 36e5)).then(function (r) { return r.json(); }).then(render).catch(function () {
    document.querySelectorAll('.tg .cv').forEach(function (c) { c.innerHTML = '<p class="err">Não foi possível carregar os dados. Tente recarregar a página.</p>'; });
  });
})();
