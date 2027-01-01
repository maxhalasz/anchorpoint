(function(){
  'use strict';
  var D = window.LEDGER, F = D.files, app = document.getElementById('app');
  var Q = new URLSearchParams(location.search);
  var indexScroll = 0, current = null, armed = false;

  /* lote aberto (1 = tudo o que existe hoje; as expansões virão como 2, 3). ?lote=N força (teste) */
  function lote(){
    var q = parseInt(Q.get('lote'), 10);
    if (q >= 1 && q <= 3) return q;
    try { var s = parseInt(localStorage.getItem('lg3_lote'), 10); if (s >= 1 && s <= 3) return s; } catch (e) {}
    return 1;
  }
  function isOpen(id){ return !!F[id] && F[id].lote <= lote(); }

  function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function txt(s){ return esc(s).replace(/\[\[(\d+)\]\]/g, '<span class="x" style="--w:$1ch" role="img" aria-label="redacted"></span>'); }
  function bars(s){ return new Array(Math.max(4, Math.min(12, Math.round(s.length * .6))) + 1).join('▓'); }
  function rnd(s){ return function(){ s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function pct(v, of){ return (v / of * 100).toFixed(2) + '%'; }

  /* ---------- quadro ---------- */
  function shot(src){ return '<span class="ph" style="background-image:url(img/' + src + '.webp)"></span>'; }
  function tapes(b, h){
    return (b.tape || []).map(function(t){
      return '<span class="tape ' + t[0] + '" style="left:' + pct(t[1], b.w) + ';top:' + pct(t[2], h) + ';--r:' + t[3] + 'deg"></span>';
    }).join('');
  }
  function label(b, h, text){
    if (!b.label) return '';
    var l = b.label;
    return '<span class="label' + (l[3] ? ' wrap' : '') + '" style="left:' + pct(l[0], b.w) + ';top:' + pct(l[1], h) +
           ';--lr:' + l[2] + 'deg' + (l[3] ? ';width:' + l[3] + 'px' : '') + '">' + txt(text) + '</span>';
  }
  function place(b, h){
    return 'left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.w + 'px;--rot:' + b.r + 'deg;--ar:' + (b.w / h).toFixed(3);
  }

  function boardItem(id, i){
    var f = F[id], b = f.board, t = b.t;
    if (!isOpen(id)) {
      var bh = b.bh || b.h, r = rnd(i * 977 + 11);
      return '<div class="item back" aria-hidden="true" style="' + place(b, bh) + ';height:' + bh + 'px;--sx:' + Math.round(r() * 60 - 30) +
             '%;--sy:' + Math.round(r() * 60 - 30) + '%;--sr:' + Math.round(r() * 360) + 'deg">' +
             '<span class="paper"></span>' + (i % 2 ? '<span class="cross" style="--r:' + Math.round(r() * 60 - 30) + 'deg"></span>' : '') + '</div>';
    }
    var head = '<a class="item ' + t + (t === 'list' ? ' wide' : '') + '" href="#' + id + '" aria-label="' + esc(f.title.replace(/\[\[\d+\]\]/g, '')) + '" style="' + place(b, b.h);
    var tail = '</a>';
    if (t === 'print' || t === 'blank') {
      var ph = t === 'blank' ? '<span class="ph empty"></span>' : shot(b.src || f.photos[0][0]);
      var note = b.note ? '<span class="pencil" style="left:' + pct(b.note[0], b.w) + ';top:' + pct(b.note[1], b.h) + '">' + esc(f.note) + '</span>' : '';
      var s2 = b.second, two = !s2 ? '' :
        '<span class="second" style="left:' + pct(s2.dx, b.w) + ';top:' + pct(s2.dy, b.h) + ';width:' + pct(s2.w, b.w) +
        ';aspect-ratio:' + s2.w + '/' + s2.h + ';--r2:' + s2.r + 'deg"><span class="paper">' + shot(s2.src) + '</span><span class="tape ' + s2.tape + '"></span></span>';
      return head + ';height:' + b.h + 'px"><span class="paper">' + ph + '</span>' + tapes(b, b.h) + two + label(b, b.h, f.title) + note + tail;
    }
    if (t === 'money') {
      return head + ';height:' + b.h + 'px"><span class="paper torn" data-sides="b" data-seed="41">money' +
             '<span class="names">Vantreight<br><em>Kelvara</em><br>Pelagos</span></span>' +
             '<svg class="ring" width="112" height="46" viewBox="0 0 112 46"><path d="M14 27C8 12 38 5 62 5s45 6 45 17-24 19-53 19S7 36 9 23C11 12 34 8 50 7" fill="none" stroke="#7c1d14" stroke-width="2.4" stroke-linecap="round"/></svg>' + tail;
    }
    if (t === 'list') {
      var names = f.list.map(function(x){ return '<span class="li">' + esc(x[0]) + '</span>'; }).join('');
      return head + '"><span class="paper torn" data-sides="tr" data-seed="21"><span class="h3">' + esc(f.title) +
             '</span><span class="cols">' + names + '</span></span>' + tail;
    }
    var wave = b.wave ? '<svg class="wave" width="208" height="30" viewBox="0 0 208 30"><path fill="none" stroke="#17180f" stroke-width="1" opacity=".75"/></svg>' : '';
    return head + '"><span class="paper torn" data-sides="tblr" data-seed="' + (i * 7 + 5) + '">' + txt(f.title) + wave + '</span>' + tapes(b, b.h) + tail;
  }

  function renderIndex(){
    var n = 0;
    var items = D.order.map(function(id){
      if (id === '#under') return '<div class="label sect under">under investigation</div>';
      if (id === '#misc') return '<div class="gap"></div>';
      return boardItem(id, ++n);
    }).join('');
    app.innerHTML = '<main class="board"><div class="stage"><div class="label sect anom">anomalies</div>' + items + '</div></main>' +
                    '<div class="vig"></div><div class="dirt"></div>';
  }

  /* ---------- página (A) ---------- */
  function rail(cur){
    var out = '<a class="home" href="#">‹ the ledger</a>';
    D.rail.forEach(function(g){
      out += '<h4>' + g[0] + '</h4>';
      g[1].forEach(function(id){
        var f = F[id], name = f.short || f.title;
        if (!isOpen(id)) out += '<span class="off" aria-hidden="true">' + bars(name) + '</span>';
        else out += '<a href="#' + id + '"' + (id === cur || f.goto === cur ? ' class="on" aria-current="page"' : '') + '>' + esc(name) + '</a>';
      });
    });
    return '<nav class="rail">' + out + '</nav>';
  }
  function refs(f){
    if (!f.links) return '';
    var out = f.links.map(function(id){
      var g = F[id];
      if (!isOpen(id)) return '<div class="r"><b><span class="x" style="--w:' + Math.min(9, Math.max(4, Math.round(g.title.length / 3))) + 'ch"></span></b></div>';
      return '<div class="r"><a href="#' + id + '"><b>' + txt(g.short || g.title) + '</b></a>' + (g.teaser ? '<br>' + esc(g.teaser) : '') + '</div>';
    }).join('');
    return '<aside class="refs">' + out + '</aside>';
  }
  function renderPage(id, f){
    var body = (f.body || []).map(function(p){ return '<p>' + txt(p) + '</p>'; }).join('');
    var pics = f.photos || [], photo = pics.map(function(p, i){
      return '<figure class="ph-print" style="--ar:' + p[1] + '">' + shot(p[0]) + '<span class="tape ' + (i ? 't3' : 't2') + '"></span></figure>';
    }).join('');
    /* sem texto, as fotos são a página: uma só, empilhadas (deitadas) ou lado a lado (em pé) */
    if (photo && !body) photo = '<div class="plates ' + (pics.length < 2 ? 'solo' : pics[0][1] > 1.2 ? 'stack' : 'side') + '">' + photo + '</div>';
    var slot = f.slot ? '<div class="slot"><span class="in"' + (typeof f.slot === 'string' ? ' style="background-image:url(img/' + esc(f.slot) + ')"' : '') + '></span><span class="tape t1"></span></div>' : '';
    var list = f.list ? '<div class="listhead">' + esc(f.listHead) + '</div><ul class="fac">' +
                        f.list.map(function(x){ return '<li><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></li>'; }).join('') + '</ul>' : '';
    var found = f.found ? '<span>found <span class="x dim" style="--w:' + f.found + 'ch"></span></span>' : f.stamp ? '<span>' + esc(f.stamp) + '</span>' : '';
    var draft = f.draft ? '<div class="draft"><span class="tag">rascunho</span>' + f.draft.map(function(p){ return '<p>' + txt(p) + '</p>'; }).join('') + '</div>' : '';
    app.innerHTML =
      '<div class="page"><div class="ground"></div>' + rail(id) +
      '<main class="sheetwrap"><article class="sheet">' +
        '<a class="home small" href="#">‹ the ledger</a>' +
        '<div class="meta"><span>' + esc(f.group === '·' ? '' : f.group) + '</span>' + found + '</div>' +
        '<h1>' + txt(f.head || f.title) + '</h1>' + photo + body + draft + (f.line ? '<p class="under">' + txt(f.line) + '</p>' : '') + slot + list +
      '</article><div class="growth"></div><div class="stain"></div></main>' +
      refs(f) + '<div class="frame"></div><div class="vig"></div><div class="dirt"></div></div>';
  }

  /* ---------- Stillsite (C) ---------- */
  function renderStill(id, f){
    var pos = [[0,32],[184,92],[286,-6]];
    var bgi = 'background-image:url(img/' + f.photos[0][0] + '.webp)';
    var planes = (f.links || []).map(function(l, i){
      var g = F[l], p = pos[i % pos.length], st = 'left:' + p[0] + 'px;top:' + p[1] + 'px';
      if (!isOpen(l)) return '<span class="rp locked" aria-hidden="true" style="' + st + '">' + esc(g.title) + '</span>';
      return '<a class="rp" href="#' + l + '" style="' + st + '">' + txt(g.title) + '</a>';
    }).join('');
    var note = isOpen(f.noteTo) ? '<a class="note" href="#' + f.noteTo + '">' + esc(f.note) + '</a>' : '<div class="note">' + esc(f.note) + '</div>';
    app.innerHTML =
      '<div class="still"><div class="bg" style="' + bgi + '"></div><div class="bg2" style="' + bgi + '"></div><div class="black k1"></div><div class="black k2"></div>' +
      '<div class="glass b g1"></div><div class="glass c g2"></div>' +
      '<main class="still-wrap"><article class="core"><div class="meta"><span>' + esc(f.group) + '</span><a href="#">‹ the ledger</a></div>' +
        '<h1>' + esc(f.title) + '</h1>' + note + f.body.map(function(p){ return '<p>' + txt(p) + '</p>'; }).join('') + '</article>' +
        '<div class="side"><div class="pics" role="img" aria-label="' + esc(f.caption) + '" style="--ar:' + f.photos[0][1] + '">' +
          ['a','b'].map(function(k){ return '<span class="pic ' + k + '" style="' + bgi + '"></span>'; }).join('') + '</div>' +
        '<div class="cap">' + esc(f.caption) + '</div><div class="planes">' + planes + '</div></div></main>' +
      '<div class="frame-cold"></div><div class="vig"></div><div class="dirt"></div></div>';
  }

  /* ---------- o arquivo raro ---------- */
  var rareTimers = [];
  function later(fn, ms){ rareTimers.push(setTimeout(fn, ms)); }
  function clearRare(){ rareTimers.forEach(clearTimeout); rareTimers = []; }

  /* aparece de vez em quando no índice e some em 6 s. ?raro=1 força (teste) */
  function maybeRare(){
    var forced = Q.get('raro') === '1';
    if (!forced) {
      var n = 0;
      try { n = +localStorage.getItem('lg3_n') || 0; } catch (e) {}
      var hit = n >= 8 || Math.random() < .08;
      try { localStorage.setItem('lg3_n', hit ? 0 : n + 1); } catch (e) {}
      if (!hit) return;
    }
    later(function(){
      var stage = app.querySelector('.stage'); if (!stage) return;
      var a = document.createElement('a');
      a.className = 'neg'; a.href = '#0'; a.setAttribute('aria-label', '▓▒░');
      a.innerHTML = '<i></i><i></i><i></i><i></i>';
      a.addEventListener('click', function(){ armed = true; });     /* só abre clicando na tira */
      stage.appendChild(a);
      if (window.LSND) LSND.appear();
      later(function(){ a.classList.add('gone'); later(function(){ a.remove(); }, 900); }, 6000);
    }, forced ? 700 : 1500 + Math.random() * 3000);
  }

  function renderRare(){
    var bg = 'background-image:url(img/' + (Math.random() < .5 ? 'n1b.webp' : 'n2.webp') + ')';   /* sorteia a cada abertura */
    app.innerHTML = '<div class="static"><div class="sbg" style="' + bg + '"></div><div class="float" aria-hidden="true"><i></i></div><div class="field" aria-hidden="true"></div>' +
                    '<div class="scan"></div><a class="sback" href="#">‹ th▒ l▓dger</a><div class="vig"></div><div class="dirt"></div></div>';
    var F_ = app.querySelector('.field'), r = rnd(90317), i;
    var W = ['unison','carrier','phoneme','throat','it repeats','on the line','listener','hymn','resonance','breath','they answer','do not read aloud','spreads','no author','harmonic','before speech','one voice','recursion','who started','not a song','intake','again again','heard once','echo returns','remainder','consonant','mouth','open','quiet room','it learns the shape'];
    var BAD = '▓▒░█▌▐▄▀�¬¦§¤÷×≠∅⌁⌇';
    function junk(){ return BAD[Math.floor(r() * BAD.length)]; }
    function corrupt(t, k){
      var o = '';
      for (var j = 0; j < t.length; j++) { var ch = t[j]; if (ch !== ' ' && r() < k) ch = junk(); o += ch; if (r() < k * .35) o += ch; }
      return o;
    }
    function add(text, cls, x, y, size, op, extra){
      var e = document.createElement('div'); e.className = 'w ' + cls; e.textContent = text;
      e.style.cssText = 'left:' + x + 'px;top:' + y + 'px;font-size:' + size + 'px;opacity:' + op + ';' + (extra || '');
      F_.appendChild(e);
    }
    function box(cls, css){ var e = document.createElement('div'); e.className = cls; e.style.cssText = css; F_.appendChild(e); }
    /* fatias do fundo deslocadas */
    for (i = 0; i < 11; i++) {
      var h = 4 + r() * 26, y = r() * 880;
      box('slice', bg + ';top:' + y + 'px;height:' + h + 'px;background-position:' + ((r() - .5) * 180) + 'px ' + (-y) + 'px;filter:brightness(' + (1.4 + r() * 1.4) + ')');
    }
    /* colunas de lixo */
    for (i = 0; i < 9; i++) {
      var col = '', n = 8 + Math.floor(r() * 26);
      for (var j = 0; j < n; j++) {
        var m = 3 + Math.floor(r() * 16), ln = '';
        for (var q = 0; q < m; q++) ln += r() < .6 ? junk() : '0123456789ABCDEF'[Math.floor(r() * 16)];
        col += ln + '\n';
      }
      add(col, 'd', Math.floor(r() * 1360), Math.floor(r() * 700), 9 + Math.floor(r() * 5), .12 + r() * .22, 'line-height:1.15');
    }
    /* palavras soltas */
    for (i = 0; i < 58; i++) {
      var t = W[Math.floor(r() * W.length)], k = r(), cls = k < .34 ? 'g' : (k < .58 ? 's' : 'd');
      var size = r() < .12 ? 44 + r() * 54 : 11 + r() * 17, op = .16 + r() * r() * .8, x = -60 + r() * 1440, yy = r() * 880, ex = '';
      if (r() < .14) ex += 'transform:rotate(90deg);';
      if (r() < .3) ex += 'letter-spacing:' + (r() * .5) + 'em;';
      if (r() < .2) ex += 'text-shadow:-4px 0 rgba(150,60,50,.8),4px 0 rgba(60,120,120,.8);';
      if (cls === 's') size *= .62;
      add(corrupt(t, .08 + r() * .3), cls, x, yy, size, op, ex);
    }
    for (i = 0; i < 14; i++) add(corrupt('it repeats', i * .05), 'g', 214 + i * 3, 300 + i * 9, 34, .1 + i * .035);
    for (i = 0; i < 9; i++) box('blk', 'left:' + (r() * 1360) + 'px;top:' + (r() * 860) + 'px;width:' + (20 + r() * 190) + 'px;height:' + (3 + r() * 18) + 'px;opacity:' + (.25 + r() * .6));
  }

  /* ---------- acabamento ---------- */
  function torn(el, i){
    var w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    var r = rnd((+el.dataset.seed || i + 1) * 977 + 3), sides = el.dataset.sides, amp = 7, st = 6, v = amp / 2, pts = [], x, y;
    function j(side){
      if (sides.indexOf(side) < 0) return 0;
      v = Math.max(0, Math.min(amp, v + (r() - .5) * amp * .75));
      return v + r() * 1.6;
    }
    for (x = 0; x < w; x += st) pts.push([x, j('t')]);
    for (y = 0; y < h; y += st) pts.push([w - j('r'), y]);
    for (x = w; x > 0; x -= st) pts.push([x, h - j('b')]);
    for (y = h; y > 0; y -= st) pts.push([j('l'), y]);
    el.style.clipPath = 'polygon(' + pts.map(function(p){ return p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px'; }).join(',') + ')';
    el.style.backgroundPosition = (i * 37 % 100) + '% ' + (i * 61 % 100) + '%';
  }
  function waves(){
    var p = app.querySelector('.wave path'); if (!p) return;
    var r = rnd(4242), d = 'M0 15';
    for (var i = 2; i <= 208; i += 2) {
      var e = Math.sin(i / 208 * Math.PI) * 13 * (.25 + .75 * Math.abs(Math.sin(i / 17)));
      d += ' L' + i + ' ' + (15 + (r() - .5) * 2 * e).toFixed(1);
    }
    p.setAttribute('d', d);
  }
  function fit(){
    var vw = window.innerWidth, vh = window.innerHeight, narrow = vw < 940 || vw / vh < 1;
    document.body.classList.toggle('narrow', narrow);
    var stage = app.querySelector('.stage');
    if (stage) {
      if (narrow) stage.style.transform = '';
      else {
        var s = Math.min(vw / 1440, vh / 900);
        stage.style.transform = 'translate(' + ((vw - 1440 * s) / 2) + 'px,' + ((vh - 900 * s) / 2) + 'px) scale(' + s + ')';
      }
    }
    var field = app.querySelector('.field');
    if (field) {
      var k = Math.max(vw / 1440, vh / 900);
      field.style.transform = 'translate(' + ((vw - 1440 * k) / 2) + 'px,' + ((vh - 900 * k) / 2) + 'px) scale(' + k + ')';
    }
    Array.prototype.forEach.call(app.querySelectorAll('.torn'), torn);
  }

  function sound(name){ if (window.LSND) LSND.view(name); }
  function route(){
    var id = location.hash.replace(/^#\/?/, '');
    if (current === '') indexScroll = window.pageYOffset;
    clearRare();
    if (id === '0' && (armed || Q.get('raro') === '1')) {
      armed = false; current = id; document.body.className = 'view-static';
      renderRare(); fit(); window.scrollTo(0, 0); sound('rare');
      return;
    }
    if (id === '0') { history.replaceState(null, '', location.pathname + location.search); id = ''; }   /* sem o clique na tira: silêncio, e o endereço volta a servir */
    if (!Object.prototype.hasOwnProperty.call(F, id)) id = '';
    var f = id ? F[id] : null;
    if (f && f.goto && isOpen(id)) { id = f.goto; f = F[id]; }
    if (f && !isOpen(id)) {               /* trancado: silêncio */
      history.replaceState(null, '', location.pathname + location.search);
      id = ''; f = null;
    }
    current = id;
    document.body.className = (f ? (f.style === 'still' ? 'view-still' : 'view-page') : 'view-index') + (Q.get('v') === 'moss' ? ' moss' : '');
    if (!f) renderIndex();
    else if (f.style === 'still') renderStill(id, f);
    else renderPage(id, f);
    fit(); waves();
    sound(!f ? 'index' : f.style === 'still' ? 'still' : 'page');
    if (!f) maybeRare();
    window.scrollTo(0, f ? 0 : indexScroll);
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('resize', fit);
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && current) location.hash = ''; });
  route();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();
