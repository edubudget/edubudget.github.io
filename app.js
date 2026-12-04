'use strict';
var YEARS = [2025, 2026], DEF = 2026, Y = DEF, MM = {}, ODY = {}, DDY = {};
var M = null, OD = {}, DD = {}, app = document.getElementById('app');
function base() { return Y === DEF ? '' : Y + '/'; }
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var comma = function (n) { return Math.round(n).toLocaleString('ko-KR'); };
var SEP = /[\s·ㆍ\-_()\[\]{}.,\/~:'"‘’“”+]/g;
var norm = function (s) { return String(s || '').toLowerCase().replace(SEP, ''); };
function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
function loadOffice(i) { return OD[i] ? Promise.resolve(OD[i]) : getJSON('data/' + base() + 'o/' + i + '.json').then(function (d) { OD[i] = d; return d; }); }
function loadOffice4(i) { return loadOffice(i).then(function (D) { return D.rows4 ? D : getJSON('data/' + base() + 'o4/' + i + '.json').then(function (d) { D.rows4 = d; return D; }); }); }
function loadAll4() { return Promise.all(M.offices.map(function (_, i) { return loadOffice4(i); })); }
function loadAll() { return Promise.all(M.offices.map(function (_, i) { return loadOffice(i); })); }
function loadDetail(o, s) { var k = o + '/' + s; return DD[k] ? Promise.resolve(DD[k]) : getJSON('data/' + base() + 'd/' + k + '.json').then(function (d) { DD[k] = d; return d; }); }

/* 금액 */
function eok(v) {
  if (v == null) return '';
  var e = v / 100000, neg = e < 0; e = Math.abs(e);
  var t;
  if (e >= 10000) { var r = Math.round(e); t = Math.floor(r / 10000) + '조' + (r % 10000 ? ' ' + comma(r % 10000) + '억' : ''); }
  else if (e >= 100) t = comma(e) + '억';
  else if (e >= 0.1 || e === 0) t = e.toFixed(1) + '억';
  else if (e >= 0.01) t = e.toFixed(2) + '억';
  else t = e.toFixed(3) + '억';
  return (neg ? '△' : '') + t;
}
function money(v, unit) {
  if (v == null) return '';
  if (unit === 'chun') return comma(v) + '천 원';
  if (unit === 'mil') { var m = v / 1000; return (Math.abs(m) >= 10 || m === 0 ? comma(m) : m.toFixed(1)) + '백만 원'; }
  return eok(v);
}
var UNITLABEL = { eok: '억 원', mil: '백만 원', chun: '천 원' };
var pct = function (a, b, d) { return b ? (a / b * 100).toFixed(d == null ? 1 : d) + '%' : ''; };
function pdfUrl(o, ref) { return 'orig/' + base() + o + '_' + Math.floor(ref / 10000) + '.pdf#page=' + (ref % 10000); }
function pdfLabel(o, ref) { var f = M.offices[o].files; return M.offices[o].f + ' 세출예산서' + (f.length > 1 ? ' ' + (Math.floor(ref / 10000) + 1) + '권' : '') + ' · PDF ' + (ref % 10000) + '쪽'; }

/* 주소 */
function parseHash() {
  var h = location.hash.replace(/^#\/?/, ''), i = h.indexOf('?');
  var path = (i < 0 ? h : h.slice(0, i)).split('/').map(decodeURIComponent), q = {}, year = DEF;
  if (/^y\d{4}$/.test(path[0])) { year = +path[0].slice(1); path.shift(); if (!path.length) path = ['']; }
  if (i >= 0) h.slice(i + 1).split('&').forEach(function (kv) { var j = kv.indexOf('='); if (j > 0) q[kv.slice(0, j)] = decodeURIComponent(kv.slice(j + 1)); });
  return { path: path, q: q, year: YEARS.indexOf(year) >= 0 ? year : DEF };
}
function mkHash(path, q) {
  var s = '#/' + (Y === DEF ? '' : 'y' + Y + (path.length ? '/' : '')) + path.map(encodeURIComponent).join('/'), a = [];
  Object.keys(q || {}).forEach(function (k) { if (q[k] !== '' && q[k] != null) a.push(k + '=' + encodeURIComponent(q[k])); });
  return s + (a.length ? '?' + a.join('&') : '');
}
function go(path, q, replace) { var h = mkHash(path, q); if (replace) { history.replaceState(null, '', h); route(); } else location.hash = h; }
function oix(name) { for (var i = 0; i < M.offices.length; i++) if (M.offices[i].n === name) return i; return -1; }

/* 막대 목록 */
function barList(cols, head, rows) {
  var g = 'grid-template-columns:' + cols;
  return '<div class="lhead" style="' + g + '">' + head.map(function (h) { return '<div' + (h[1] ? ' class="r"' : '') + '>' + h[0] + '</div>'; }).join('') + '</div>' +
    rows.map(function (r) { return (r.href ? '<a href="' + r.href + '"' : '<div') + ' class="lrow' + (r.cls ? ' ' + r.cls : '') + '"' + (r.attr || '') + ' style="' + g + '">' + r.cells.join('') + (r.href ? '</a>' : '</div>'); }).join('');
}
var bar = function (w, tall) { return '<div class="bar' + (tall ? ' tall' : '') + '"><i style="width:' + Math.max(0, Math.min(100, w)).toFixed(1) + '%"></i></div>'; };

/* ───────── 첫 화면 ───────── */
function vHome() {
  app.className = '';
  app.innerHTML = '<section class="hero"><h1>17개 시도교육청 ' + M.year + '년 본예산</h1>' +
    '<form class="sbox" id="hf"><input id="hq" type="search" placeholder="사업명, 부서명" aria-label="검색어"><button class="btn dark">검색</button></form>' +
    '<div class="chips">' + ['늘봄', '급식', 'AI', '교원연수', '통학'].map(function (w) { return '<a href="' + mkHash(['search'], { q: w }) + '">' + w + '</a>'; }).join('') + '</div>' +
    '<div class="links"><a class="btn" href="' + mkHash(['overview']) + '">개황 ›</a><a class="btn" href="' + mkHash(['compare']) + '">사업별 비교 ›</a><a class="btn" href="' + mkHash(['office']) + '">교육청별 ›</a></div></section>' +
    '<section class="ogrid">' + M.offices.map(function (o) { return '<a href="' + mkHash(['office', o.n]) + '">' + o.n + '</a>'; }).join('') + '</section>';
  document.getElementById('hf').onsubmit = function (e) { e.preventDefault(); go(['search'], { q: document.getElementById('hq').value.trim() }); };
}

/* ───────── 개황 ───────── */
function vOverview() {
  app.className = '';
  var os = M.offices.map(function (o, i) { return { o: o, i: i }; }).sort(function (a, b) { return b.o.t - a.o.t; }), mx = os[0].o.t;
  var nat = M.pol.map(function (_, k) { return M.offices.reduce(function (s, o) { return s + o.p[k]; }, 0); });
  var po = M.pol.map(function (n, k) { return { n: n, v: nat[k] }; }).sort(function (a, b) { return b.v - a.v; });
  app.innerHTML = '<div class="row"><div><h1>' + M.year + '년 본예산 개황</h1><div>세출 합계 <span class="big">' + eok(M.total) + '</span></div></div></div>' +
    '<div class="cols rule"><section style="max-width:500px">' +
    barList('44px minmax(0,1fr) 104px 52px 10px', [['교육청'], [''], ['세출 총액', 1], ['비중', 1], ['']], os.map(function (x) {
      return { href: mkHash(['office', x.o.n]), cells: ['<div class="b">' + x.o.n + '</div>', bar(x.o.t / mx * 100), '<div class="r m">' + eok(x.o.t) + '</div>', '<div class="r g s">' + pct(x.o.t, M.total) + '</div>', '<div class="chev">›</div>'] };
    })) + '</section><section>' +
    barList('150px minmax(0,1fr) 116px 52px 10px', [['정책사업 (17곳 합계)'], [''], ['예산액', 1], ['비중', 1], ['']], po.map(function (p) {
      return { href: mkHash(['compare'], { p: p.n }), cells: ['<div class="m">' + p.n + '</div>', bar(p.v / po[0].v * 100), '<div class="r m">' + eok(p.v) + '</div>', '<div class="r g s">' + pct(p.v, M.total) + '</div>', '<div class="chev">›</div>'] };
    })) + '</section></div>';
}

/* ───────── 교육청별 보기 ───────── */
function officePicker(cur) {
  return '<select id="osel" style="height:44px;min-width:200px;font-weight:700;border:2px solid #1a1a1a;padding:0 10px;background:#fff">' + M.offices.map(function (o) { return '<option' + (o.n === cur ? ' selected' : '') + ' value="' + o.n + '">' + o.f + '</option>'; }).join('') + '</select>';
}
function vOffice(r) {
  app.className = '';
  var name = r.path[1] || '', oi = oix(name);
  if (oi < 0) { go(['office', '세종'], {}, true); return; }
  var O = M.offices[oi], tab = r.q.t || 'ov';
  var tabs = [['ov', '개황'], ['biz', '사업순서'], ['org', '부서순서']];
  app.innerHTML = '<div class="row"><div><a class="s" href="' + mkHash(['overview']) + '">개황</a><div>' + officePicker(name) + '</div></div>' +
    '<div class="seg tabs">' + tabs.map(function (t) { return '<a class="' + (t[0] === tab ? 'on' : '') + '" href="' + mkHash(['office', name], { t: t[0] }) + '" style="padding:10px 16px">' + t[1] + '</a>'; }).join('') + '</div>' +
    '<div class="grow"></div><div>세출 총액 <span class="big">' + eok(O.t) + '</span></div></div><div class="rule" id="ob"></div>';
  document.getElementById('osel').onchange = function () { go(['office', this.value], { t: tab }); };
  var box = document.getElementById('ob');
  if (tab === 'ov') {
    var nat = M.pol.map(function (_, k) { return M.offices.reduce(function (s, o) { return s + o.p[k]; }, 0); });
    var po = M.pol.map(function (n, k) { return { n: n, v: O.p[k], a: nat[k] }; }).sort(function (a, b) { return b.v - a.v; });
    box.innerHTML = '<div class="row s" style="padding:0 10px 14px"><div>세부사업 <b>' + O.ns + '개</b></div><div>부서·기관 <b>' + O.no + '곳</b></div></div>' +
      barList('150px minmax(0,1fr) 110px 56px 80px 10px', [['정책사업'], [''], ['예산액', 1], ['비중', 1], ['전국 비중', 1], ['']], po.map(function (p) {
        return { href: mkHash(['office', name], { t: 'biz', p: p.n }), cells: ['<div class="m">' + p.n + '</div>', bar(p.v / po[0].v * 100), '<div class="r m">' + eok(p.v) + '</div>', '<div class="r b s">' + pct(p.v, O.t) + '</div>', '<div class="r g s">' + pct(p.a, M.total) + '</div>', '<div class="chev">›</div>'] };
      }));
  } else if (tab === 'biz') renderBiz(box, oi, r.q.p);
  else { box.innerHTML = '<p class="load">로딩</p>'; loadOffice(oi).then(function () { renderOrg(box, oi, r.q.g, name); }); }
}
function renderBiz(box, oi, focusPol) {
  var h = '<div class="tree">', lp = null, lu = null, usum = {}, psum = {};
  M.sebu.forEach(function (k, si) { var v = M.amt[si][oi]; if (!v) return; psum[k[0]] = (psum[k[0]] || 0) + v; usum[k[0] + '|' + k[1]] = (usum[k[0] + '|' + k[1]] || 0) + v; });
  M.sebu.forEach(function (k, si) {
    var v = M.amt[si][oi]; if (!v) return;
    if (k[0] !== lp) { h += '<div class="t p" id="pol-' + esc(k[0]) + '"><div>' + esc(k[0]) + '</div><div class="r">' + eok(psum[k[0]]) + '</div><div></div></div>'; lp = k[0]; lu = null; }
    if (k[1] !== lu) { h += '<div class="t u" style="cursor:default"><div>' + esc(k[1]) + '</div><div class="r">' + eok(usum[k[0] + '|' + k[1]]) + '</div><div></div></div>'; lu = k[1]; }
    h += '<div class="t x" data-s="' + si + '"><div>' + esc(k[2]) + '</div><div class="r m">' + eok(v) + '</div><div class="chev">▾</div></div><div class="det" id="det-' + si + '" hidden></div>';
  });
  box.innerHTML = h + '</div>';
  box.onclick = function (e) {
    var t = e.target.closest('.t.x'); if (!t) return;
    var si = +t.dataset.s, d = document.getElementById('det-' + si);
    if (!d.hidden) { d.hidden = true; return; }
    d.hidden = false; d.innerHTML = '<span class="g">로딩</span>';
    loadDetail(oi, si).then(function (rows) { d.innerHTML = detailHtml(oi, rows); }).catch(function () { d.innerHTML = '<span class="g">오류</span>'; });
  };
  if (focusPol) { var el = document.getElementById('pol-' + focusPol); if (el) el.scrollIntoView(); }
}
function detailHtml(oi, rows, fromIdx, toIdx) {
  var first = 0;
  for (var i = 0; i < rows.length; i++) if (rows[i][5]) { first = rows[i][5]; break; }
  var h = '<div class="dtools">' + (first ? '<a target="_blank" rel="noopener" href="' + pdfUrl(oi, first) + '">원본 예산서 ↗</a>' : '') + '</div>';
  h += '<div class="dr g"><div>사업내역</div><div>목</div><div>산출기초</div><div class="r">천 원</div></div>';
  rows.forEach(function (r) {
    var k = r[0], pad = k <= 2 ? 0 : (k - 2) * 14;
    h += '<div class="dr k' + k + '"><div style="padding-left:' + pad + 'px">' + (k === 2 ? '[' + esc(r[1]) + ']' : esc(r[1])) + '</div><div class="g">' + esc(r[2]) + '</div><div class="g">' + esc(r[3]) + '</div><div class="r">' + (r[4] == null ? '' : comma(r[4])) + '</div></div>';
  });
  return h;
}
function renderOrg(box, oi, sel, name) {
  var D = OD[oi], sums = {}, cur = -1;
  D.rows.forEach(function (r) { if (r[0] === 2) sums[r[3]] = (sums[r[3]] || 0) + (r[5] || 0); });
  var list = Object.keys(sums).map(function (g) { return { g: +g, n: D.orgs[g], v: sums[g] }; }).sort(function (a, b) { return b.v - a.v; });
  var gi = -1; list.forEach(function (x) { if (x.n === sel) gi = x.g; }); if (gi < 0) gi = list[0].g;
  var works = [];
  D.rows.forEach(function (r) { if (r[0] === 2 && r[3] === gi) works.push(r); });
  works.sort(function (a, b) { return (b[5] || 0) - (a[5] || 0); });
  var tot = sums[gi], mx = works.length ? works[0][5] : 1;
  box.innerHTML = '<div class="cols"><section style="max-width:400px"><div class="sub" style="padding:0 10px 8px">부서·기관 ' + list.length + '곳</div>' +
    list.map(function (x) { return '<a class="lrow' + (x.g === gi ? ' sel' : '') + '" style="grid-template-columns:minmax(0,1fr) 96px" href="' + mkHash(['office', name], { t: 'org', g: x.n }) + '"><div>' + esc(x.n) + '</div><div class="r">' + eok(x.v) + '</div></a>'; }).join('') +
    '</section><section style="flex:999 1 520px"><div class="row" style="align-items:baseline;margin-bottom:12px"><h1>' + esc(D.orgs[gi]) + '</h1><div>' + eok(tot) + ' · 내역사업 ' + works.length + '개</div></div>' +
    barList('minmax(0,1.1fr) minmax(0,1fr) 90px 10px', [['세세부사업'], ['단위사업 › 세부사업'], ['예산액', 1], ['']], works.map(function (w) {
      var k = M.sebu[w[1]];
      return { cls: 'click', attr: ' data-s="' + w[1] + '" data-n="' + esc(D.subs[w[2]]) + '"', cells: ['<div style="padding:8px 0"><div class="m">' + esc(D.subs[w[2]]) + '</div>' + bar((w[5] || 0) / mx * 100) + '</div>', '<div class="g s">' + esc(k[1]) + ' › ' + esc(k[2]) + '</div>', '<div class="r b">' + eok(w[5]) + '</div>', '<div class="chev">›</div>'] };
    })) + '</section></div>';
  box.onclick = function (e) {
    var t = e.target.closest('.lrow.click'); if (!t) return;
    go(['search'], { q: t.dataset.n, of: M.offices[oi].n, lv: 1 });
  };
}

/* ───────── 찾기 ───────── */
var S = { doc: null };
function hl(text, terms) {
  var t = esc(text); if (!terms.length) return t;
  var re = new RegExp(terms.map(function (w) { return w.split('').map(function (c) { return esc(c).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('[\\s·ㆍ\\-_()\\[\\]]*'); }).join('|'), 'gi');
  return t.replace(re, function (m) { return '<mark>' + m + '</mark>'; });
}
function vSearch(r) {
  var q = r.q;
  var st = { q: q.q || '', lv: q.lv == null ? 3 : +q.lv, of: q.of ? q.of.split(',') : null, p: q.p || '', u: q.u || '', s: q.s || '', unit: q.unit || 'eok', sort: q.sort || 'amt', dir: q.dir || 'desc', g: q.g ? q.g.split(',').map(Number) : [0, 1, 2], sc: q.sc || 'all', n: +(q.n || 200), d: q.d == null || q.d === '' ? -1 : +q.d };
  app.className = st.d >= 0 ? 'wide' : '';
  if (!app.querySelector('#sq')) app.innerHTML = '<form class="sline" id="sf"><input id="sq" type="search" placeholder="사업명, 부서명" aria-label="검색어"><button class="btn dark">검색</button></form><div id="sbody"><p class="load" style="margin-top:20px">로딩</p></div>';
  var inp = document.getElementById('sq'); if (document.activeElement !== inp) inp.value = st.q;
  document.getElementById('sf').onsubmit = function (e) { e.preventDefault(); upd({ q: inp.value.trim(), n: '', sc: '', d: '' }); };
  function upd(ch, replace) {
    var nq = { q: st.q, lv: st.lv === 3 ? '' : st.lv, of: st.of ? st.of.join(',') : '', p: st.p, u: st.u, s: st.s, g: st.g.length === 3 ? '' : (st.g.length ? st.g.join(',') : '9'), unit: st.unit === 'eok' ? '' : st.unit, sort: st.sort === 'amt' ? '' : st.sort, dir: st.dir === 'desc' ? '' : st.dir, sc: st.sc === 'all' ? '' : st.sc, n: st.n === 200 ? '' : st.n, d: '' };
    Object.keys(ch).forEach(function (k) { nq[k] = ch[k]; });
    go(['search'], nq, replace);
  }
  (st.lv === 4 ? loadAll4() : loadAll()).then(function () { renderSearch(st, upd); });
}
function prep(oi) {
  var D = OD[oi]; if (D.hay) return;
  D.hay = D.rows.map(function (r) { var k = M.sebu[r[1]]; return [r[4], r[0] >= 2 ? D.orgs[r[3]] : '', D.subs[r[2]], k[2], k[1]].map(norm).join('\n'); });
  D.orgIxOfSub = {};
  D.orgOfSub = {};   // 내역사업 줄(1) → 그 아래 부서 목록
  var cur = null; D.rows.forEach(function (r, i) { if (r[0] === 1) { cur = i; D.orgOfSub[i] = []; D.orgIxOfSub[i] = []; } else if (r[0] === 2 && cur != null) { D.orgOfSub[cur].push(D.orgs[r[3]]); D.orgIxOfSub[cur].push(r[3]); } });
}
function renderSearch(st, upd) {
  var terms = st.q.split(/\s+/).map(norm).filter(Boolean);
  var onOff = M.offices.map(function (o) { return !st.of || st.of.indexOf(o.n) >= 0; });
  // 세부사업 설명과 맞는지
  var hints = [];
  if (terms.length) M.sebu.forEach(function (k, si) {
    var nm = norm(k[2]), d = norm(M.desc[k[2]] || '');
    if (terms.every(function (t) { return d.indexOf(t) >= 0; }) && !terms.every(function (t) { return nm.indexOf(t) >= 0; })) hints.push(si);
  });
  var res = [], sum = 0, gOn = [false, false, false], gAll = st.g.length === 3;
  st.g.forEach(function (g) { if (g < 3) gOn[g] = true; });
  var inSebu = function (si) { var k = M.sebu[si]; return (!st.p || k[0] === st.p) && (!st.u || k[1] === st.u) && (!st.s || k[2] === st.s); };
  var useTerms = (st.s && st.sc === 'whole') ? [] : terms;
  if (st.lv === 0) {
    M.sebu.forEach(function (k, si) {
      if (!inSebu(si)) return;
      var hay = [k[2], k[1], k[0], st.s ? '' : (M.desc[k[2]] || '')].map(norm).join('\n');
      if (!useTerms.every(function (t) { return hay.indexOf(t) >= 0; })) return;
      M.offices.forEach(function (o, oi) { var v = M.amt[si][oi]; if (onOff[oi] && v) { res.push({ o: oi, si: si, name: k[2], amt: v, ref: 0 }); sum += v; } });
    });
  } else if (st.lv === 4) {
    M.offices.forEach(function (o, oi) {
      if (!onOff[oi]) return; var D = OD[oi];
      if (!D.hay4) D.hay4 = D.rows4.map(function (r) { return [r[3], D.orgs[r[2]], r[6] >= 0 ? D.rows[r[6]][4] : ''].map(norm).join('\n'); });
      D.rows4.forEach(function (r, i) {
        if (!inSebu(r[0])) return;
        if (!gAll && !gOn[D.oc[r[2]]]) return;
        var h = D.hay4[i];
        if (!useTerms.every(function (t) { return h.indexOf(t) >= 0; })) return;
        res.push({ o: oi, si: r[0], name: r[3], sub: D.subs[r[1]] + (r[6] >= 0 ? ' › ' + D.rows[r[6]][4] : ''), org: D.orgs[r[2]], amt: r[4] || 0, ref: r[5] }); sum += r[4] || 0;
      });
    });
  } else {
    M.offices.forEach(function (o, oi) {
      if (!onOff[oi]) return; prep(oi); var D = OD[oi];
      D.rows.forEach(function (r, i) {
        if (r[0] !== st.lv || !inSebu(r[1])) return;
        if (!gAll) {
          if (st.lv === 1) { if (!D.orgIxOfSub[i].some(function (g) { return gOn[D.oc[g]]; })) return; }
          else if (!gOn[D.oc[r[3]]]) return;
        }
        var h = D.hay[i];
        if (!useTerms.every(function (t) { return h.indexOf(t) >= 0; })) return;
        res.push({ o: oi, si: r[1], name: r[4], sub: D.subs[r[2]], org: st.lv === 1 ? D.orgOfSub[i] : D.orgs[r[3]], amt: r[5] || 0, ref: r[6], prev: r[7] }); sum += r[5] || 0;
      });
    });
  }
  var dir = st.dir === 'asc' ? 1 : -1;
  if (st.sort === 'amt') res.sort(function (a, b) { return (a.amt - b.amt) * dir; });
  else if (st.sort === 'ratio') res.sort(function (a, b) { return (a.amt / M.offices[a.o].t - b.amt / M.offices[b.o].t) * dir; });
  else res.sort(function (a, b) { return (a.o - b.o) * (st.dir === 'asc' ? 1 : -1) * -1 || b.amt - a.amt; });
  S.res = res; S.st = st;

  var uniq = function (ix, cond) { var seen = {}, out = []; M.sebu.forEach(function (k) { if (cond(k) && !seen[k[ix]]) { seen[k[ix]] = 1; out.push(k[ix]); } }); return out; };
  var opt = function (label, list, cur) { return '<option value="">' + label + '</option>' + list.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); };
  var allOn = onOff.every(Boolean);
  var aside = '<aside class="flt"><div><h3><span>교육청</span><a href="#" id="oall">전체 선택</a><a href="#" id="onone">전체 해제</a></h3><div class="ocheck">' +
    M.offices.map(function (o, i) { return '<label><input type="checkbox" class="oc" value="' + o.n + '"' + (onOff[i] ? ' checked' : '') + '> ' + o.n + '</label>'; }).join('') + '</div></div>' +
    '<div><h3><span>기관</span></h3>' + ['본청', '교육지원청', '직속기관'].map(function (n, i) { return '<label><input type="checkbox" class="gc" value="' + i + '"' + (gOn[i] ? ' checked' : '') + (st.lv === 0 ? ' disabled' : '') + '> ' + n + '</label>'; }).join('') + '</div>' +
    '<div><h3><span>사업</span></h3><select id="fp">' + opt('정책사업 전체', M.pol, st.p) + '</select><select id="fu">' + opt('단위사업 전체', uniq(1, function (k) { return !st.p || k[0] === st.p; }), st.u) + '</select><select id="fs">' + opt('세부사업 전체', uniq(2, function (k) { return (!st.p || k[0] === st.p) && (!st.u || k[1] === st.u); }), st.s) + '</select></div>' +
    '<div><h3><span>단계</span></h3>' + [[0, '세부사업'], [1, '세세부사업 <span class="g">| 1. 2. 3.</span>'], [3, '사업내역 <span class="g">| 가. 나. 다.</span>'], [4, '사업내역 <span class="g">| 1) 2) 3)</span>']].map(function (x) { return '<label><input type="radio" name="lv" value="' + x[0] + '"' + (st.lv === x[0] ? ' checked' : '') + '> ' + x[1] + '</label>'; }).join('') + '</div>' +
    '<div><h3><span>금액 단위</span></h3><select id="funit">' + Object.keys(UNITLABEL).map(function (k) { return '<option value="' + k + '"' + (st.unit === k ? ' selected' : '') + '>' + UNITLABEL[k] + '</option>'; }).join('') + '</select></div></aside>';

  var arrow = function (key) { return st.sort === key ? (st.dir === 'asc' ? ' ↑' : ' ↓') : ' ↕'; };
  var shown = res.slice(0, st.n);
  S.doc = null;
  if (st.d >= 0 && shown[st.d]) {
    var dx = shown[st.d], dref = dx.ref;
    if (!dref) { var rr = OD[dx.o].rows; for (var j = 0; j < rr.length; j++) if (rr[j][1] === dx.si && rr[j][6]) { dref = rr[j][6]; break; } }
    if (dref) S.doc = { i: st.d, o: dx.o, ref: dref };
  }
  app.className = S.doc ? 'wide' : '';
  var split = !!S.doc;
  var head = '<tr><th class="sort" data-k="office">교육청' + arrow('office') + '</th>' +
    (st.lv === 0 ? '<th>정책사업 › 단위사업</th><th>세부사업</th>' : '<th>부서·기관</th>' + (split ? '' : '<th class="hide-m">단위사업 › 세부사업</th>') + '<th>' + (st.lv === 1 ? '세세부사업' : '사업내역') + '</th>') +
    '<th class="sort r" data-k="amt">예산액' + arrow('amt') + '</th>' + (split ? '' : '<th class="sort r hide-m" data-k="ratio">비율' + arrow('ratio') + '</th>') + '</tr>';
  var body = shown.map(function (x, i) {
    var k = M.sebu[x.si], O = M.offices[x.o], org = Array.isArray(x.org) ? (x.org.length > 2 ? x.org.slice(0, 2).join(', ') + ' 외 ' + (x.org.length - 2) + '곳' : x.org.join(', ')) : x.org;
    return '<tr data-i="' + i + '"' + (S.doc && S.doc.i === i ? ' class="sel"' : '') + '><td class="b" style="white-space:nowrap">' + O.n + '</td>' +
      (st.lv === 0 ? '<td class="g s">' + esc(k[0]) + ' › ' + esc(k[1]) + '</td><td>' + hl(k[2], useTerms) + '</td>' :
        '<td>' + hl(org, useTerms) + '</td>' + (split ? '' : '<td class="g s hide-m">' + esc(k[1]) + ' › ' + hl(k[2], useTerms) + '</td>') + '<td>' + hl(x.name, useTerms) + (st.lv >= 3 && x.sub ? '<div class="g s">' + hl(x.sub, useTerms) + '</div>' : '') + '</td>') +
      '<td class="r b" style="white-space:nowrap">' + money(x.amt, st.unit) + '</td>' + (split ? '' : '<td class="r g s hide-m">' + pct(x.amt, O.t, 2) + '</td>') + '</tr>';
  }).join('');
  var lvName = ['세부사업', '세세부사업', '', '사업내역', '사업내역'][st.lv];
  var hintHtml = '';
  if (st.s && terms.length && M.desc[st.s] && norm(M.desc[st.s]).indexOf(terms[0]) >= 0 || (st.s && st.sc === 'whole')) {
    hintHtml = '<div class="hint"><span>세부사업 <b>' + esc(st.s) + '</b></span><div class="seg"><a class="' + (st.sc === 'whole' ? 'on' : '') + '" href="#" data-sc="whole">전체</a><a class="' + (st.sc !== 'whole' ? 'on' : '') + '" href="#" data-sc="all">검색어</a></div></div>';
  } else if (hints.length && !st.s) {
    hintHtml = '<div class="hint"><span class="g">세부사업</span>' + hints.slice(0, 4).map(function (si) { return '<a href="#" data-hs="' + esc(M.sebu[si][2]) + '">' + esc(M.sebu[si][2]) + ' ›</a>'; }).join('') + '</div>';
  }
  var resHtml = '<section class="res">' + hintHtml + '<div class="rbar"><div>' + (st.q ? '<b>‘' + esc(st.q) + '’</b> ' : '') + lvName + ' <b>' + comma(res.length) + '건</b>' + (terms.length && res.length ? ' · 합계 <b>' + money(sum, st.unit) + '</b>' : '') + '</div></div>' +
    (res.length ? '<table><thead>' + head + '</thead><tbody id="tb">' + body + '</tbody></table>' + (res.length > st.n ? '<button class="more" id="more">더보기</button>' : '') : '<p class="g">없음</p>') + '</section>';
  var docHtml = '';
  if (S.doc) {
    var x = S.doc;
    docHtml = '<section class="doc"><div class="dochead"><b>' + esc(pdfLabel(x.o, x.ref)) + '</b><a target="_blank" rel="noopener" href="' + pdfUrl(x.o, x.ref) + '">새 탭 ↗</a><button id="dclose" aria-label="닫기">×</button></div><iframe title="원본 예산서" src="' + pdfUrl(x.o, x.ref) + '"></iframe></section>';
  }
  var sb = document.getElementById('sbody');
  sb.innerHTML = split ? '<div class="split" style="margin-top:20px">' + resHtml + docHtml + '</div>' : '<div class="swrap">' + aside + resHtml + '</div>';

  var selTr = sb.querySelector('tr.sel'); if (selTr && S.scrollTo !== st.d) { S.scrollTo = st.d; selTr.scrollIntoView({ block: 'nearest' }); }
  if (st.d < 0) S.scrollTo = null;
  sb.onchange = function (e) {
    var t = e.target;
    if (t.classList.contains('oc')) { var on = [].slice.call(sb.querySelectorAll('.oc:checked')).map(function (c) { return c.value; }); upd({ of: on.length === M.offices.length ? '' : (on.length ? on.join(',') : '-') }, true); }
    else if (t.classList.contains('gc')) { var gs = [].slice.call(sb.querySelectorAll('.gc:checked')).map(function (c) { return c.value; }); upd({ g: gs.length === 3 ? '' : (gs.length ? gs.join(',') : '9') }, true); }
    else if (t.id === 'fp') upd({ p: t.value, u: '', s: '', sc: '' }, true);
    else if (t.id === 'fu') upd({ u: t.value, s: '', sc: '' }, true);
    else if (t.id === 'fs') upd({ s: t.value, sc: '' }, true);
    else if (t.name === 'lv') upd({ lv: t.value === '3' ? '' : t.value }, true);
    else if (t.id === 'funit') upd({ unit: t.value === 'eok' ? '' : t.value }, true);
  };
  sb.onclick = function (e) {
    var t = e.target;
    if (t.id === 'oall') { e.preventDefault(); upd({ of: '' }, true); }
    else if (t.id === 'onone') { e.preventDefault(); upd({ of: '-' }, true); }
    else if (t.dataset.hs) { e.preventDefault(); upd({ s: t.dataset.hs, p: '', u: '', sc: 'whole' }); }
    else if (t.dataset.sc) { e.preventDefault(); upd({ sc: t.dataset.sc === 'all' ? '' : 'whole' }, true); }
    else if (t.id === 'more') upd({ n: st.n + 300, d: st.d >= 0 ? st.d : '' }, true);
    else if (t.id === 'dclose') upd({ d: '' }, true);
    else if (t.closest('th.sort')) { var k = t.closest('th.sort').dataset.k; upd({ sort: k === 'amt' ? '' : k, dir: st.sort === k ? (st.dir === 'desc' ? 'asc' : '') : '' }, true); }
    else if (t.closest('tbody tr')) upd({ d: +t.closest('tr').dataset.i }, true);
  };
}
/* ───────── 비교 ───────── */
function vCompare(r) {
  app.className = '';
  var q = r.q, p = q.p || M.sebu[0][0];
  var units = [], seenU = {}; M.sebu.forEach(function (k) { if (k[0] === p && !seenU[k[1]]) { seenU[k[1]] = 1; units.push(k[1]); } });
  var u = units.indexOf(q.u) >= 0 ? q.u : '';
  var sebus = M.sebu.map(function (k, i) { return { k: k, i: i }; }).filter(function (x) { return x.k[0] === p && (!u || x.k[1] === u); });
  var s = q.s && sebus.some(function (x) { return x.k[2] === q.s; }) ? q.s : '';
  var mode = q.m || 'ratio', open = q.o || '';
  var sel = sebus.filter(function (x) { return !s || x.k[2] === s; });
  var vals = M.offices.map(function (O, oi) { var v = sel.reduce(function (a, x) { return a + M.amt[x.i][oi]; }, 0); return { oi: oi, O: O, v: v, r: v / O.t }; });
  var tot = vals.reduce(function (a, x) { return a + x.v; }, 0);
  vals.sort(function (a, b) { return mode === 'ratio' ? b.r - a.r : b.v - a.v; });
  var mx = Math.max.apply(null, vals.map(function (x) { return mode === 'ratio' ? x.r : x.v; })) || 1;
  var title = s || u || p, level = s ? '세부사업' : (u ? '단위사업' : '정책사업');
  var opt = function (label, list, cur) { return (label ? '<option value="">' + label + '</option>' : '') + list.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); };
  var selStyle = 'height:44px;width:100%;border:1px solid #888;padding:0 10px;background:#fff';
  app.innerHTML = '<div class="row"><div style="flex:1 1 220px"><div class="sub">정책사업</div><select id="cp" style="' + selStyle + '">' + opt('', M.pol, p) + '</select></div><div style="flex:1 1 220px"><div class="sub">단위사업</div><select id="cu" style="' + selStyle + '">' + opt('전체', units, u) + '</select></div><div style="flex:1 1 220px"><div class="sub">세부사업</div><select id="cs" style="' + selStyle + '">' + opt('전체', sebus.map(function (x) { return x.k[2]; }), s) + '</select></div></div>' +
    '<div class="row rule" style="align-items:baseline"><h1>' + esc(title) + '</h1><div class="g">' + level + '</div><div>합계 <b>' + eok(tot) + '</b></div><div class="grow"></div><div class="seg"><a class="' + (mode === 'ratio' ? 'on' : '') + '" href="#" data-m="ratio">비율</a><a class="' + (mode === 'amt' ? 'on' : '') + '" href="#" data-m="amt">금액</a></div></div>' +
    '<div style="margin-top:16px">' + vals.map(function (x) {
      return '<div class="lrow click" data-o="' + x.O.n + '" style="grid-template-columns:56px minmax(0,1fr) 76px 110px 10px;gap:12px;min-height:36px;border-bottom:0"><div class="b">' + x.O.n + '</div>' + bar((mode === 'ratio' ? x.r : x.v) / mx * 100, 1) + '<div class="r b">' + (x.r * 100).toFixed(2) + '%</div><div class="r g">' + eok(x.v) + '</div><div class="chev">' + (s ? '▾' : '›') + '</div></div>' + (s && open === x.O.n ? '<div class="det" id="cdet" style="padding-left:68px"><span class="g">로딩</span></div>' : '');
    }).join('') + '</div>';
  var set = function (ch) { var nq = { p: p, u: u, s: s, m: mode === 'ratio' ? '' : mode, o: open }; Object.keys(ch).forEach(function (k) { nq[k] = ch[k]; }); go(['compare'], nq, true); };
  document.getElementById('cp').onchange = function () { set({ p: this.value, u: '', s: '', o: '' }); };
  document.getElementById('cu').onchange = function () { set({ u: this.value, s: '', o: '' }); };
  document.getElementById('cs').onchange = function () { var v = this.value, k = M.sebu.filter(function (k) { return k[0] === p && k[2] === v; })[0]; set({ s: v, u: k ? k[1] : u, o: '' }); };
  app.onclick = function (e) {
    var t = e.target;
    if (t.dataset.m) { e.preventDefault(); set({ m: t.dataset.m === 'ratio' ? '' : 'amt' }); return; }
    var row = t.closest('.lrow.click'); if (!row || parseHash().path[0] !== 'compare') return;
    if (!s) { go(['office', row.dataset.o], { t: 'biz', p: p }); return; }
    set({ o: open === row.dataset.o ? '' : row.dataset.o });
  };
  if (s && open) {
    var oi = oix(open), si = sel[0].i;
    loadOffice(oi).then(function (D) {
      var h = '<div class="dtools"><a href="' + mkHash(['search'], { s: s, of: open, sc: 'whole' }) + '">내역</a></div>', cur = null;
      D.rows.forEach(function (r) {
        if (r[1] !== si) return;
        if (r[0] === 1) h += '<div class="dr k1" style="grid-template-columns:minmax(0,1fr) 110px"><div>' + esc(r[4]) + '</div><div class="r">' + eok(r[5]) + '</div></div>';
        else if (r[0] === 2) h += '<div class="dr" style="grid-template-columns:minmax(0,1fr) 110px"><div style="padding-left:14px">' + esc(r[4]) + '</div><div class="r">' + eok(r[5]) + '</div></div>';
      });
      var el = document.getElementById('cdet'); if (el) el.innerHTML = h;
    });
  }
}

/* ───────── 자료 안내 ───────── */
function vGuide() {
  app.className = '';
  var kv = [['기준', M.year + '년 본예산'], ['출처', '각 교육청 세출예산서'], ['설명', '17개 시도교육청 세출 본예산을 빠르게 찾고 비교하는 용도입니다. 정확한 내용은 원본 예산서를 확인하시기 바랍니다.']];
  app.innerHTML = '<h1>자료 안내</h1><div class="kv rule">' + kv.map(function (x) { return '<div>' + x[0] + '</div><div>' + esc(x[1]) + '</div>'; }).join('') + '</div>' +
    '<h2 style="margin-top:36px">원본 예산서</h2><div style="margin-top:12px;max-width:640px">' +
    barList('56px minmax(0,1fr) minmax(0,1fr)', [['교육청'], [''], ['']], M.offices.map(function (o, oi) {
      return { cells: ['<div class="b">' + o.n + '</div>', '<div class="g s">' + o.f + '</div>', '<div>' + o.files.map(function (f, v) { return '<a target="_blank" rel="noopener" href="orig/' + base() + oi + '_' + v + '.pdf">' + (o.files.length > 1 ? (v + 1) + '권' : '원본') + ' ↗</a>'; }).join(' &nbsp;') + '</div>'] };
    })) + '</div>';
}

/* ───────── 길잡이 ───────── */
function route() {
  var r = parseHash(), name = r.path[0] || '';
  if (r.year !== Y || !M) {
    Y = r.year;
    if (!MM[Y]) { app.innerHTML = '<p class="load">로딩</p>'; getJSON('data/' + base() + 'meta.json').then(function (m) { MM[Y] = m; ODY[Y] = {}; DDY[Y] = {}; M = null; route(); }).catch(function () { app.innerHTML = '<p>오류</p>'; }); return; }
    M = MM[Y]; OD = ODY[Y]; DD = DDY[Y]; S.doc = null; app.innerHTML = '';
  }
  [].forEach.call(document.querySelectorAll('#nav a'), function (a) { a.classList.toggle('on', a.dataset.r === name); a.setAttribute('href', mkHash([a.dataset.r])); });
  document.querySelector('.brand').setAttribute('href', mkHash([]));
  var keep = name === 'office' && r.path[1] ? [name, r.path[1]] : (name ? [name] : []);
  document.getElementById('years').innerHTML = YEARS.map(function (y) { var cur = Y; Y = y; var h = mkHash(keep); Y = cur; return '<a class="' + (y === cur ? 'on' : '') + '" href="' + h + '">' + y + '</a>'; }).join('');
  document.title = '시도교육청 예산 비교 ' + Y;
  app.onclick = null;
  if (name !== 'search') { S.doc = null; S.scrollTo = null; if (app.querySelector('#sq')) app.innerHTML = ''; }
  if (name === '') vHome();
  else if (name === 'overview') vOverview();
  else if (name === 'office') vOffice(r);
  else if (name === 'search') vSearch(r);
  else if (name === 'compare') vCompare(r);
  else if (name === 'guide') vGuide();
  else vHome();
  if (name !== 'search' && name !== 'compare') window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route); route();
