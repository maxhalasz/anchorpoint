/* Som do Ledger. Quase tudo é sintetizado na hora; três amostras vêm de ../aud/.
   Só começa depois de um toque (regra do navegador). ledger.js chama view() e appear(). */
(function(){
  'use strict';
  var AC = window.AudioContext || window.webkitAudioContext;
  var KEY = 'lg3_mute';
  var FUNDO = .2;   /* volume do fundo (zumbido de cada tela e ruídos soltos); o que a mão toca fica em 1 */

  function rand(a, b){ return a + Math.random() * (b - a); }

  /* ---------- os sons (recebem o contexto, pra poderem ser medidos fora da página) ---------- */
  function engine(ac, out, smp, front){
    var cache = {}, E = {}, hand = front || out;   /* o roçar do cursor é da mão, não do fundo */
    function noiseBuf(brown){
      var k = brown ? 'b' : 'w';
      if (cache[k]) return cache[k];
      var n = ac.sampleRate * 4, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0), last = 0, i, w;
      for (i = 0; i < n; i++) {
        w = Math.random() * 2 - 1;
        if (brown) { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
      }
      return (cache[k] = b);
    }
    function gain(v){ var g = ac.createGain(); g.gain.value = v === undefined ? 1 : v; return g; }
    function filt(type, f, q){ var n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q !== undefined) n.Q.value = q; return n; }
    function panner(p){ if (!ac.createStereoPanner) return gain(1); var n = ac.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, p || 0)); return n; }
    function chain(){ for (var i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]); return arguments[arguments.length - 1]; }
    function env(g, t, a, peak, d){
      g.gain.setValueAtTime(.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(.0002, peak), t + a);
      g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
    }
    function noise(t, dur, brown){
      var s = ac.createBufferSource(); s.buffer = noiseBuf(brown); s.loop = true;
      s.start(t, Math.random() * 3); if (dur) s.stop(t + dur);
      return s;
    }
    function osc(type, f, t, dur){ var o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.start(t); if (dur) o.stop(t + dur); return o; }
    function grain(t, o){
      var g = gain(0); env(g, t, o.a, o.peak, o.d);
      chain(noise(t, o.a + o.d + .05), filt(o.type || 'bandpass', o.f, o.q || 1), g, panner(o.p), out);
    }

    /* papel */
    E.rustle = function(t, v, p){
      for (var i = 0, n = 5 + (Math.random() * 3 | 0); i < n; i++)
        grain(t + rand(0, .2), {f: rand(1700, 6200), q: rand(.6, 1.5), a: rand(.003, .02), d: rand(.02, .09), peak: rand(.12, .34) * v, p: p});
    };
    E.slide = function(t, v, p){
      var f = filt('bandpass', 800, .8), g = gain(0);
      f.frequency.setValueAtTime(rand(600, 900), t); f.frequency.exponentialRampToValueAtTime(rand(2300, 3200), t + .2);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.44 * v, t + .05); g.gain.setTargetAtTime(.0001, t + .15, .05);
      chain(noise(t, .5), f, g, panner(p), out);
    };
    E.flip = function(t, v, p){
      var g = gain(0);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.06 * v, t + .06);
      g.gain.linearRampToValueAtTime(.2 * v, t + .2); g.gain.exponentialRampToValueAtTime(.0001, t + .36);
      chain(noise(t, .4), filt('highpass', 1400, .6), g, panner(p), out);
      grain(t + .2, {f: 2400, q: 1.2, a: .002, d: .05, peak: .2 * v, p: p});
      grain(t + .27, {f: 4800, q: 1, a: .002, d: .03, peak: .12 * v, p: p});
    };
    E.scratch = function(t, v, p){
      for (var i = 0, n = 4 + (Math.random() * 3 | 0); i < n; i++)
        grain(t + i * rand(.045, .075), {f: rand(3200, 5200), q: 3, a: .012, d: rand(.025, .05), peak: .32 * v, p: p});
    };

    /* madeira, metal, água */
    E.thud = function(t, v, p){
      var o = osc('sine', 118, t, .3), g = gain(0);
      o.frequency.exponentialRampToValueAtTime(46, t + .16);
      env(g, t, .004, .42 * v, .2); chain(o, g, panner(p), out);
      grain(t, {type: 'lowpass', f: 520, a: .002, d: .05, peak: .34 * v, p: p});
    };
    E.tick = function(t, v, p){
      grain(t, {type: 'highpass', f: 3200, a: .001, d: .014, peak: .3 * v, p: p});
      var g = gain(0); env(g, t, .001, .055 * v, .03); chain(osc('sine', rand(1800, 2500), t, .06), g, panner(p), out);
    };
    E.creak = function(t, v, p){
      var dur = rand(.6, 1.3), n = 40, i, f = rand(62, 110), pitch = new Float32Array(n), vol = new Float32Array(n);
      var o = ac.createOscillator(), g = gain(0), f1 = filt('bandpass', rand(480, 760), 11), f2 = filt('bandpass', rand(1350, 1900), 9), mix = gain(1);
      for (i = 0; i < n; i++) {
        f *= 1 + rand(-.07, .08); pitch[i] = f;
        vol[i] = Math.sin(Math.PI * i / (n - 1)) * (Math.random() < .25 ? rand(.05, .3) : rand(.6, 1)) * v;
      }
      o.type = 'sawtooth';
      o.frequency.setValueCurveAtTime(pitch, t, dur);
      g.gain.setValueCurveAtTime(vol, t, dur);
      o.connect(f1); o.connect(f2); f1.connect(mix); f2.connect(mix); chain(mix, g, panner(p), out);
      o.start(t); o.stop(t + dur + .05);
    };
    E.drip = function(t, v, p){
      var o = osc('sine', 820, t, .2), g = gain(0), d = ac.createDelay(1), fb = gain(.34), lp = filt('lowpass', 1800), pn = panner(p);
      o.frequency.exponentialRampToValueAtTime(rand(1500, 1900), t + .045);
      env(g, t, .004, .16 * v, .11); d.delayTime.value = .23;
      chain(o, g, pn, out); g.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(pn);
    };
    E.sample = function(name, t, o){
      var b = smp[name]; if (!b) return false;
      var s = ac.createBufferSource(), g = gain(0), rate = o.rate || 1, dur = Math.min(o.dur, (b.duration - o.off) / rate), fade = o.fade || .02;
      s.buffer = b; s.playbackRate.value = rate;
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.v, t + fade);
      g.gain.setValueAtTime(o.v, t + Math.max(fade, dur - o.tail)); g.gain.linearRampToValueAtTime(.0001, t + dur);
      chain(s, filt('lowpass', o.lp || 6000), g, panner(o.p), out);
      s.start(t, o.off); s.stop(t + dur + .05);
      return true;
    };
    E.knock = function(t, v, p){
      var at = [.95, 2.85, 4.95, 6.7, 8.45];
      if (E.sample('knock', t, {off: at[Math.random() * at.length | 0], dur: 1.3, tail: .4, v: .34 * v, p: p, lp: 900, rate: .82})) return;
      E.thud(t, v * .7, p); E.thud(t + .26, v * .5, p);
    };
    E.groan = function(t, v, p){
      if (E.sample('groan', t, {off: rand(1, 13), dur: rand(2.6, 4.6), tail: 1.4, fade: 1, v: .46 * v, p: p, lp: 1100, rate: rand(.6, .82)})) return;
      var g = gain(0), f = filt('lowpass', 260, 4), i, o;
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.14 * v, t + 1.2); g.gain.linearRampToValueAtTime(.0001, t + 3.4);
      for (i = 0; i < 2; i++) { o = osc('sawtooth', 48 + i * 1.7, t, 3.5); o.frequency.linearRampToValueAtTime(38 + i * 2.3, t + 3.4); o.connect(f); }
      chain(f, g, panner(p), out);
    };
    E.breath = function(t, v, p){
      var f = filt('bandpass', 520, 2.2), g = gain(0);
      f.frequency.setValueAtTime(380, t); f.frequency.linearRampToValueAtTime(760, t + 1.4); f.frequency.linearRampToValueAtTime(320, t + 3.2);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.28 * v, t + 1.4); g.gain.linearRampToValueAtTime(.0001, t + 3.2);
      chain(noise(t, 3.3), f, g, panner(p), out);
    };

    /* fita e estática */
    E.burst = function(t, v){
      var dur = .5, g = gain(0), x = t, i, q, gg;
      g.gain.setValueAtTime(.0001, t);
      while (x < t + dur) { g.gain.setValueAtTime(Math.random() < .3 ? .0001 : rand(.12, .34) * v, x); x += rand(.015, .055); }
      g.gain.setValueAtTime(.0001, t + dur + .02);
      chain(noise(t, dur + .05), filt('bandpass', 1500, .4), g, out);
      for (i = 0; i < 5; i++) {
        q = t + rand(0, dur - .08); gg = gain(0); env(gg, q, .002, .06 * v, .04);
        chain(osc('square', rand(180, 1700), q, .06), gg, panner(rand(-.8, .8)), out);
      }
    };
    E.reel = function(t, v, p){
      var i, x = t, a, g = gain(0);
      for (i = 0; i < 24; i++) {
        a = Math.min(1, (i + 1) / 6) * Math.min(1, (24 - i) / 8);
        grain(x, {f: 2100, q: 2.5, a: .001, d: .018, peak: .38 * v * a, p: p});
        grain(x + .004, {type: 'lowpass', f: 300, a: .001, d: .03, peak: .26 * v * a, p: p});
        x += .056;
      }
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.1 * v, t + .3); g.gain.setTargetAtTime(.0001, t + 1.1, .2);
      chain(osc('sawtooth', 54, t, 1.9), filt('lowpass', 220), g, panner(p), out);
    };
    E.cut = function(t, v){
      var g = gain(0);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.32 * v, t + .22); g.gain.setValueAtTime(.0001, t + .226);
      chain(noise(t, .24), filt('bandpass', 2400, .5), g, out);
      E.thud(t + .24, .8 * v, 0);
    };

    /* ---------- o fundo de cada tela ---------- */
    E.bed = function(kind){
      var t = ac.currentTime, bus = gain(0), src = [], api = {}, fric = gain(0);
      bus.gain.setValueAtTime(.0001, t); bus.gain.linearRampToValueAtTime(1, t + (kind === 'rare' ? 3 : 1.6)); bus.connect(out);
      function loop(brown){ var s = noise(t, 0, brown); src.push(s); return s; }
      function o(type, f){ var x = osc(type, f, t); src.push(x); return x; }
      function lfo(param, rate, depth){ var d = gain(depth); o('sine', rate).connect(d); d.connect(param); }
      chain(loop(false), filt('bandpass', kind === 'page' ? 1900 : 2700, .9), fric, hand);
      function rub(speed, on){
        var n = ac.currentTime;
        fric.gain.cancelScheduledValues(n);
        fric.gain.setTargetAtTime(on ? Math.min(.11, speed * .05) : 0, n, .025);
        fric.gain.setTargetAtTime(0, n + .09, .06);
      }

      if (kind === 'index' || kind === 'page') {
        var room = gain(kind === 'index' ? .2 : .13);
        chain(loop(true), filt('lowpass', kind === 'index' ? 240 : 430), room, bus);
        lfo(room.gain, .067, room.gain.value * .45);
        if (kind === 'index') { chain(o('sine', 50), gain(.012), bus); chain(o('sine', 150.4), gain(.005), bus); }
        else chain(loop(false), filt('highpass', 6500), gain(.006), bus);
        api.move = function(x, y, speed, paper){ rub(speed, paper); };
      } else if (kind === 'still') {
        var a = o('sine', 3120), b = o('sine', 3121.6), hi = gain(.008), sub = gain(.09);
        a.connect(hi); b.connect(hi); hi.connect(bus); lfo(hi.gain, .11, .006);
        chain(o('sine', 43), sub, bus); chain(loop(true), filt('lowpass', 160), gain(.16), bus);
        api.move = function(x, y){
          var n = ac.currentTime;
          b.frequency.setTargetAtTime(3121.6 + (x - .5) * 90, n, .25);     /* o batimento muda com o cursor */
          sub.gain.setTargetAtTime(.05 + y * .09, n, .3);
        };
      } else {
        /* arquivo raro: estática que "sintoniza" com o cursor + um acorde torto que vai subindo */
        var tune = filt('bandpass', 1100, 1.3), st = gain(.12), pad = gain(0), f1 = filt('bandpass', 640, 7), f2 = filt('bandpass', 1080, 8), saws = [];
        chain(loop(false), tune, st, bus); lfo(st.gain, 5.3, .035);
        pad.gain.setValueAtTime(.0001, t); pad.gain.linearRampToValueAtTime(.34, t + 6);
        [98, 146.8, 185, 207.7].forEach(function(f, i){ var x = o('sawtooth', f); lfo(x.frequency, 4.4 + i * .43, f * .011); x.connect(f1); x.connect(f2); saws.push(x); });
        f1.connect(pad); f2.connect(pad); pad.connect(bus); lfo(f1.frequency, .09, 170); lfo(f2.frequency, .13, 240);
        if (smp.air) { var s = ac.createBufferSource(); s.buffer = smp.air; s.loop = true; chain(s, gain(1.1), bus); s.start(t, rand(0, 20)); src.push(s); }
        api.move = function(x, y, speed){
          var n = ac.currentTime;
          tune.frequency.setTargetAtTime(280 * Math.pow(15, Math.max(0, Math.min(1, x))), n, .06);
          st.gain.cancelScheduledValues(n);
          st.gain.setTargetAtTime(.12 + Math.min(.22, speed * .09), n, .03);
          st.gain.setTargetAtTime(.12, n + .1, .15);
          saws.forEach(function(w, i){ w.detune.setTargetAtTime((y - .5) * (i % 2 ? 260 : -260), n, .3); });
        };
      }
      api.stop = function(){
        var n = ac.currentTime;
        bus.gain.cancelScheduledValues(n); bus.gain.setValueAtTime(bus.gain.value, n); bus.gain.linearRampToValueAtTime(.0001, n + .6);
        src.forEach(function(s){ try { s.stop(n + .65); } catch (e) {} });
        setTimeout(function(){ bus.disconnect(); fric.disconnect(); }, 900);
      };
      return api;
    };
    return E;
  }

  /* ---------- quando tocar o quê ---------- */
  var EVENTS = {                      /* ruídos soltos de fundo: [nome, peso] */
    index: {first: [2.5, 5], gap: [6, 17], list: [['creak', 3], ['knock', 1.2], ['drip', 1.4], ['groan', 1.2], ['rustle', 1.5]]},
    page:  {first: [5, 10], gap: [11, 28], list: [['creak', 2], ['drip', 1], ['rustle', 1.5], ['knock', .7]]},
    still: {first: [3, 7], gap: [8, 18], list: [['breath', 3], ['groan', 1], ['drip', 1]]},
    rare:  {first: [1.2, 2.5], gap: [1.2, 4.5], list: [['burst', 2], ['knock', .6], ['breath', 1]]}
  };
  var ac = null, meter = null, E = null, B = null, bed = null, bedName = '', want = '', timer = 0, smp = {}, muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch (e) {}

  function load(){
    [['knock', '../aud/knock.mp3'], ['groan', '../aud/samples/metal_groan_low.mp3'], ['air', '../aud/samples/radio_static_longwave.mp3']].forEach(function(p){
      if (!window.fetch) return;
      fetch(p[1]).then(function(r){ if (!r.ok) throw 0; return r.arrayBuffer(); })
        .then(function(a){ return new Promise(function(ok, no){ ac.decodeAudioData(a, ok, no); }); })
        .then(function(b){ smp[p[0]] = b; }).catch(function(){});   /* sem a amostra, sai a versão sintetizada */
    });
  }
  function unlock(){
    if (muted || !AC) return;
    if (!ac) {
      ac = new AC();
      var master = ac.createGain(), comp = ac.createDynamicsCompressor();
      master.gain.value = .95; comp.threshold.value = -14; comp.ratio.value = 6;
      meter = ac.createAnalyser(); meter.fftSize = 2048;
      master.connect(comp); comp.connect(meter); meter.connect(ac.destination);
      var low = ac.createGain(); low.gain.value = FUNDO; low.connect(master);
      E = engine(ac, master, smp);              /* o que responde à mão */
      B = engine(ac, low, smp, master);         /* o fundo */
      load();
    }
    if (ac.state === 'suspended' && !document.hidden) ac.resume();
    if (want && bedName !== want) start(want);
  }
  function fire(list){
    var total = 0, i, k;
    for (i = 0; i < list.length; i++) total += list[i][1];
    k = Math.random() * total;
    for (i = 0; i < list.length - 1; i++) { k -= list[i][1]; if (k <= 0) break; }
    var n = list[i][0], p = rand(-.9, .9), v = rand(.4, .8), t = ac.currentTime + .02;
    if (n === 'burst') B.burst(t, v * .6); else B[n](t, v, p);
  }
  function schedule(name, first){
    var c = EVENTS[name], r = first ? c.first : c.gap;
    timer = setTimeout(function(){
      if (bedName !== name) return;
      if (!muted && ac.state === 'running') fire(c.list);
      schedule(name);
    }, 1000 * rand(r[0], r[1]));
  }
  function start(name){
    if (bed) bed.stop();
    clearTimeout(timer);
    bed = B.bed(name); bedName = name;
    schedule(name, true);
  }
  function view(name){
    var from = want; want = name;
    if (!ac || muted || bedName === name) return;
    if (from === 'rare' && name !== 'rare') E.cut(ac.currentTime + .005, 1);
    if (name === 'rare') E.burst(ac.currentTime + .005, 1);
    start(name);
  }
  function appear(){ if (ac && !muted) E.reel(ac.currentTime + .01, 1, 0); }

  /* ---------- o que a mão faz ---------- */
  function hit(el, sel){ return el && el.closest ? el.closest(sel) : null; }
  function kindOf(el){
    if (hit(el, '.neg, .sback')) return '';                 /* a troca de tela já faz o som */
    if (hit(el, 'a.item.print, a.item.blank')) return 'print';
    if (hit(el, 'a.item.money, a.item.list')) return 'board';
    if (hit(el, 'a.item')) return 'slip';
    if (hit(el, 'a')) return 'link';
    if (hit(el, '.x')) return 'bar';
    if (hit(el, '.ph-print, .pics, .slot')) return 'photo';
    if (hit(el, '.static')) return 'static';
    if (hit(el, '.sheet, .core, .refs, .item')) return 'paper';
    return 'table';
  }
  function panOf(ev){ return ev.clientX / window.innerWidth * 1.6 - .8; }

  ['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach(function(n){
    document.addEventListener(n, function(ev){ if (!hit(ev.target, '.snd')) unlock(); }, true);
  });
  document.addEventListener('click', function(ev){
    if (hit(ev.target, '.snd')) return;
    unlock();
    if (!ac || muted) return;
    var k = kindOf(ev.target), p = panOf(ev), t = ac.currentTime + .005;
    if (k === 'print') { E.slide(t, 1, p); E.thud(t + .17, .6, p); }
    else if (k === 'slip') { E.rustle(t, 1.2, p); E.thud(t + .1, .32, p); }
    else if (k === 'board') { E.rustle(t, 1, p); E.scratch(t + .12, 1, p); }
    else if (k === 'link') E.flip(t, 1, p);
    else if (k === 'bar') E.scratch(t, 1.3, p);                /* caneta na tarja */
    else if (k === 'photo') { E.tick(t, 1, p); E.thud(t + .01, .45, p); }
    else if (k === 'static') E.burst(t, .7);
    else if (k === 'paper') E.rustle(t, .6, p);
    else if (k === 'table') E.thud(t, .36, p);
  }, true);

  var over = null, lastHover = 0;
  document.addEventListener('pointerover', function(ev){
    if (ev.pointerType === 'touch') return;
    var el = hit(ev.target, 'a, .x, .ph-print, .pics');
    if (el === over) return;
    over = el;
    if (!el || !ac || muted || performance.now() - lastHover < 70) return;
    lastHover = performance.now();
    var p = panOf(ev), t = ac.currentTime + .005;
    if (el.classList.contains('item')) E.rustle(t, .38, p); else E.tick(t, .55, p);
  });

  var lx = 0, ly = 0, lt = 0;
  document.addEventListener('pointermove', function(ev){
    if (!bed || !ac || muted) return;
    var now = performance.now(), dt = now - lt;
    if (dt < 16) return;
    var speed = lt && dt < 200 ? Math.sqrt(Math.pow(ev.clientX - lx, 2) + Math.pow(ev.clientY - ly, 2)) / dt : 0;
    lx = ev.clientX; ly = ev.clientY; lt = now;
    bed.move(ev.clientX / window.innerWidth, ev.clientY / window.innerHeight, speed, !!hit(ev.target, '.item, .sheet'));
  }, {passive: true});

  var sy = window.pageYOffset;
  window.addEventListener('scroll', function(){
    var d = Math.abs(window.pageYOffset - sy); sy = window.pageYOffset;
    if (bed && ac && !muted && (bedName === 'page' || bedName === 'index')) bed.move(.5, .5, d / 22, true);
  }, {passive: true});

  document.addEventListener('visibilitychange', function(){
    if (!ac) return;
    if (document.hidden) ac.suspend(); else if (!muted) ac.resume();
  });

  /* liga e desliga, no canto */
  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'snd';
  btn.innerHTML = '<svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true"><path d="M1 5h3l4-4v12l-4-4H1z" fill="currentColor"/>' +
    '<path class="w" d="M11 4.5c1.4 1.4 1.4 3.6 0 5M13.5 2.5c2.5 2.5 2.5 6.5 0 9" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
    '<path class="m" d="M11 4.5l5 5M16 4.5l-5 5" stroke="currentColor" stroke-width="1.3"/></svg>';
  function paint(){ btn.setAttribute('aria-pressed', muted ? 'true' : 'false'); btn.setAttribute('aria-label', muted ? 'sound off' : 'sound on'); }
  btn.addEventListener('click', function(){
    muted = !muted;
    try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) {}
    paint();
    if (muted) { if (ac) ac.suspend(); }
    else { unlock(); if (ac) ac.resume(); }
  });
  paint();
  document.body.appendChild(btn);

  window.LSND = {
    view: view, appear: appear,
    /* só pra teste */
    _engine: engine,
    _state: function(){ return {ac: ac && ac.state, want: want, bed: bedName, muted: muted, samples: Object.keys(smp).sort()}; },
    _level: function(){
      if (!meter) return null;
      var d = new Float32Array(meter.fftSize), s = 0, pk = 0, i;
      meter.getFloatTimeDomainData(d);
      for (i = 0; i < d.length; i++) { s += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); }
      return {rms: Math.sqrt(s / d.length), peak: pk};
    }
  };
})();
