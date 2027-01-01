/* Modulação de terror do Voice Lab.
   Velocidade oscilante: o playbackRate da gravação principal segue uma curva pré-calculada, então tom e andamento
   mudam juntos (como fita). A curva é função da POSIÇÃO na gravação e da semente: preview, export, estimativa de
   duração e cursor usam a mesma conta, e uma queda cai sempre no mesmo trecho. */
(function(root){
  var STEP = 0.005;        // s de saída entre pontos da curva
  var MIN_RATE = 0.06;

  function rand(seed, k, salt){          // 0..1 determinístico
    var t = (seed * 374761393 + k * 668265263 + salt * 2246822519) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function noise(seed, x, salt){         // ruído suave -1..1
    var k = Math.floor(x), f = x - k, s = f * f * (3 - 2 * f);
    return (rand(seed, k, salt) * (1 - s) + rand(seed, k + 1, salt) * s) * 2 - 1;
  }
  /* forma de uma queda (0..1..0): cai rápido, volta devagar */
  function dropShape(x){
    if(x <= 0 || x >= 1) return 0;
    var a = 0.3, y = x < a ? x / a : 1 - (x - a) / (1 - a);
    return y * y * (3 - 2 * y);
  }
  /* eventos aleatórios: um por fatia de 60/porMin segundos de gravação */
  function eventsIn(seed, salt, perMin, from, to){
    var out = [];
    if(!(perMin > 0)) return out;
    var slot = 60 / perMin;
    for(var k = Math.max(0, Math.floor(from / slot)); k * slot < to; k++){
      var at = (k + 0.1 + 0.8 * rand(seed, k, salt)) * slot;
      if(at >= from && at < to) out.push({at:at, r:rand(seed, k, salt + 1), r2:rand(seed, k, salt + 2), k:k});
    }
    return out;
  }

  function dropEffect(m, u, bufDur){
    var mult = 1;
    function apply(at, dir, depth, len){
      var e = dropShape((u - at) / len);
      if(e <= 0) return;
      mult *= dir < 0 ? 1 - e * depth * 0.9 : 1 + e * depth * 0.9;
    }
    if(m.drops > 0){
      var slot = 60 / m.drops, k0 = Math.floor(u / slot);
      for(var k = Math.max(0, k0 - Math.ceil(m.dropLen * 1.4 / slot) - 1); k <= k0; k++){
        var at = (k + 0.1 + 0.8 * rand(m.seed, k, 11)) * slot;
        var dir = m.dropDir === 'up' ? 1 : m.dropDir === 'mix' ? (rand(m.seed, k, 13) < 0.35 ? 1 : -1) : -1;
        apply(at, dir, m.dropDepth * (0.6 + 0.4 * rand(m.seed, k, 12)), m.dropLen * (0.6 + 0.8 * rand(m.seed, k, 14)));
      }
    }
    var pos = bufDur > 0 ? u % bufDur : u;     // marcas manuais repetem junto com o loop
    (m.marks || []).forEach(function(mk){ apply(mk.u, mk.dir || -1, mk.depth, mk.len); });
    if(pos !== u) (m.marks || []).forEach(function(mk){ var e = dropShape((pos - mk.u) / mk.len); if(e > 0) mult *= (mk.dir || -1) < 0 ? 1 - e * mk.depth * 0.9 : 1 + e * mk.depth * 0.9; });
    return mult;
  }

  function semitonesAt(m, u, bufDur){
    var s = 0;
    if(m.wow > 0) s += m.wow * 3 * Math.sin(2 * Math.PI * m.wowRate * u + 1.7 * noise(m.seed, u * m.wowRate * 0.7, 1));
    if(m.flutter > 0) s += m.flutter * 0.8 * (Math.sin(2 * Math.PI * 9.3 * u) * 0.6 + noise(m.seed, u * 17, 2) * 0.6);
    if(m.drift > 0) s += m.drift * 5 * noise(m.seed, u * 0.35, 3);
    if(m.drag > 0) s -= m.drag * 12 * Math.min(1, u / Math.max(0.1, bufDur));
    return s;
  }

  /* plano de velocidade: {base, mod, bufDur, u0, targetDur} -> {dur, u0, u1, loop, curve, posAt(t), timeOf(u)} */
  function plan(o){
    var base = o.base || 1, bufDur = o.bufDur, u0 = o.u0 || 0, m = o.mod && o.mod.on ? o.mod : null;
    var natural = (bufDur - u0) / base;

    function rate(u, t, loopDur){
      if(!m) return base;
      var r = base * Math.pow(2, semitonesAt(m, u, bufDur) / 12) * dropEffect(m, u, bufDur);
      if(m.spinUp > 0) r *= Math.sqrt(Math.min(1, 0.02 + (u - u0) / (base * m.spinUp / 2)));
      if(m.spinDown > 0){
        if(loopDur) r *= Math.max(0, Math.min(1, (loopDur - t) / m.spinDown));
        else r *= Math.sqrt(Math.min(1, Math.max(0, bufDur - u) / (base * m.spinDown / 2)));
      }
      return Math.max(MIN_RATE, Math.min(4, r));
    }
    function walk(loopDur){
      var rates = [], pos = [], t = 0, u = u0, r;
      var limit = loopDur || Math.max(60, natural * 20);
      while(t < limit && (loopDur || u < bufDur)){
        r = rate(u, t, loopDur);
        rates.push(r); pos.push(u);
        u += r * STEP; t += STEP;
      }
      var dur = loopDur || (u > bufDur && rates.length ? t - (u - bufDur) / rates[rates.length - 1] : t);
      rates.push(rates[rates.length - 1] || base); pos.push(u);
      return {rates:rates, pos:pos, dur:dur, u1:loopDur ? u : bufDur};
    }

    var w = walk(0), loop = false;
    if(o.targetDur > 0 && o.targetDur > w.dur){ w = walk(o.targetDur); loop = true; }

    function posAt(t){
      var i = Math.max(0, Math.min(w.pos.length - 1.001, t / STEP)), k = Math.floor(i);
      return w.pos[k] + (w.pos[k + 1] - w.pos[k]) * (i - k);
    }
    function timeOf(u){
      var a = 0, b = w.pos.length - 1;
      while(b - a > 1){ var c = (a + b) >> 1; if(w.pos[c] <= u) a = c; else b = c; }
      var d = w.pos[b] - w.pos[a];
      return (a + (d > 0 ? Math.max(0, Math.min(1, (u - w.pos[a]) / d)) : 0)) * STEP;
    }
    return {dur:w.dur, u0:u0, u1:w.u1, loop:loop, base:base, variable:!!m, curve:Float32Array.from(w.rates),
      curveDur:(w.rates.length - 1) * STEP, posAt:posAt, timeOf:timeOf,
      rateAt:function(t){ return w.rates[Math.max(0, Math.min(w.rates.length - 1, Math.round(t / STEP)))]; }};
  }

  function applyRate(param, p, when){
    if(p.variable) param.setValueCurveAtTime(p.curve, when, Math.max(0.01, p.curveDur));
    else param.value = p.base;
  }

  /* ---------------- grafo: falhas e voz corrompida ---------------- */
  function reversed(ctx, buf){
    var r = ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
    for(var c = 0; c < buf.numberOfChannels; c++){
      var a = buf.getChannelData(c), b = r.getChannelData(c);
      for(var i = 0, n = a.length; i < n; i++) b[i] = a[n - 1 - i];
    }
    return r;
  }
  function tailFor(m){
    if(!m || !m.on || !(m.echo > 0)) return 0;
    return 0.5 + m.echo * 4;
  }
  /* teto suave: linear até 0,8 e arredonda até 0,98 (efeitos somados passariam de 1 e estalariam no arquivo) */
  function limiter(ctx, dest){
    var pre = ctx.createGain(); pre.gain.value = 0.25;
    var ws = ctx.createWaveShaper(), n = 4097, curve = new Float32Array(n);
    for(var i = 0; i < n; i++){
      var x = (i / (n - 1) * 2 - 1) * 4, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a <= 0.8 ? a : 0.8 + 0.18 * Math.tanh((a - 0.8) / 0.18));
    }
    ws.curve = curve; pre.connect(ws); ws.connect(dest);
    return pre;
  }
  /* Devolve o nó onde a voz deve entrar; a saída vai pra `dest`. */
  function buildFx(ctx, dest, m, p, voiceBuf, start){
    var entry = ctx.createGain();
    if(!m || !m.on) return entry.connect(dest), entry;
    var end = start + p.dur;
    dest = limiter(ctx, dest);
    function gain(v){ var g = ctx.createGain(); g.gain.value = v; return g; }
    function osc(freq, type){ var o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq; o.start(start); o.stop(end + tailFor(m)); return o; }

    var gate = gain(1), mix = gain(1);
    entry.connect(gate); gate.connect(mix);

    /* cortes de sinal e disco travado, nos pontos da gravação */
    var holes = [];
    eventsIn(m.seed, 21, m.cuts, p.u0, p.u1).forEach(function(e){
      holes.push({t:p.timeOf(e.at), len:0.05 + e.r * 0.35});
    });
    eventsIn(m.seed, 31, m.stutter, p.u0, p.u1).forEach(function(e){
      var slice = (m.stutterLen / 1000) * (0.7 + 0.6 * e.r), reps = 3 + Math.floor(e.r2 * 5);
      var t = p.timeOf(e.at), r = p.rateAt(t), at = voiceBuf.duration > 0 ? e.at % voiceBuf.duration : e.at;
      if(at + slice > voiceBuf.duration) return;
      var len = Math.min(slice * reps / r, p.dur - t);
      if(len <= 0.02) return;
      var s = ctx.createBufferSource(); s.buffer = voiceBuf; s.playbackRate.value = r;
      s.loop = true; s.loopStart = at; s.loopEnd = at + slice;
      s.connect(mix); s.start(start + t, at); s.stop(start + t + len);
      holes.push({t:t, len:len});
    });
    holes.sort(function(a, b){ return a.t - b.t; });
    var free = 0;
    holes.forEach(function(h){
      var t = start + h.t, to = t + h.len;
      if(t < free) return;
      gate.gain.setValueAtTime(1, t); gate.gain.linearRampToValueAtTime(0, t + 0.004);
      gate.gain.setValueAtTime(0, to); gate.gain.linearRampToValueAtTime(1, to + 0.004);
      free = to + 0.005;
    });

    var node = mix;
    if(m.drive > 0){
      var ws = ctx.createWaveShaper(), n = 2048, curve = new Float32Array(n), k = 1 + m.drive * 30;
      for(var i = 0; i < n; i++){ var x = i / (n - 1) * 2 - 1; curve[i] = Math.tanh(k * x) / Math.tanh(k) * (1 - 0.45 * m.drive); }
      ws.curve = curve; ws.oversample = '2x';
      node.connect(ws); node = ws;
    }
    if(m.ring > 0){        // modulação em anel: timbre não humano
      var sum = gain(1), dry = gain(1 - m.ring), wet = gain(0);
      node.connect(dry); dry.connect(sum);
      node.connect(wet); wet.connect(sum);
      var car = gain(m.ring * 1.3); osc(m.ringFreq).connect(car); car.connect(wet.gain);
      node = sum;
    }
    if(m.tremor > 0){
      var tr = gain(1 - m.tremor / 2), td = gain(m.tremor / 2);
      osc(6.5).connect(td); td.connect(tr.gain);
      node.connect(tr); node = tr;
    }
    if(m.drown > 0){       // afogado: abafa e o abafamento sobe e desce
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2 + m.drown * 6;
      var f = 9000 * Math.pow(0.07, m.drown); lp.frequency.value = f;
      var depth = gain(f * 0.6); osc(0.45).connect(depth); depth.connect(lp.frequency);
      node.connect(lp); node = lp;
    }

    var out = gain(1); node.connect(out); out.connect(dest);
    if(m.double > 0){      // vozes duplicadas desafinadas (atraso modulado = tom oscilando)
      [[0.027, 0.0035, 0.7], [0.055, 0.007, 0.31]].forEach(function(v){
        var d = ctx.createDelay(0.2); d.delayTime.value = v[0];
        var dg = gain(v[1]); osc(v[2]).connect(dg); dg.connect(d.delayTime);
        var g = gain(m.double * 0.7); node.connect(d); d.connect(g); g.connect(dest);
      });
    }
    if(m.echo > 0){
      var dl = ctx.createDelay(1); dl.delayTime.value = 0.34;
      var damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 1700;
      var fb = gain(0.25 + m.echo * 0.45), send = gain(m.echo * 0.7);
      node.connect(dl); dl.connect(damp); damp.connect(fb); fb.connect(dl); damp.connect(send); send.connect(dest);
    }
    if(m.reverse > 0){     // a própria gravação ao contrário, por baixo
      var rv = ctx.createBufferSource(); rv.buffer = reversed(ctx, voiceBuf); rv.loop = true;
      applyRate(rv.playbackRate, p, start);
      var rg = gain(m.reverse * 0.6); rv.connect(rg); rg.connect(dest);
      rv.start(start, p.u0 % voiceBuf.duration); rv.stop(end);
    }
    return entry;
  }

  /* ---------------- controles ---------------- */
  var DEFAULTS = {on:false, wow:0, wowRate:0.6, flutter:0, drift:0, drag:0, drops:0, dropDepth:0.6, dropLen:1.2, dropDir:'down',
    spinUp:0, spinDown:0, cuts:0, stutter:0, stutterLen:140, drive:0, ring:0, ringFreq:45, tremor:0, drown:0,
    'double':0, echo:0, reverse:0, seed:7, marks:[]};
  var GROUPS = [
    ['Velocidade instável (muda o tom junto)', [
      ['wow', 'oscilação lenta', 0, 1, 0.01], ['wowRate', 'ritmo da oscilação (Hz)', 0.05, 3, 0.05],
      ['flutter', 'tremido rápido', 0, 1, 0.01], ['drift', 'deriva sem padrão', 0, 1, 0.01],
      ['drag', 'vai morrendo até o fim', 0, 1, 0.01]]],
    ['Quedas', [
      ['drops', 'quedas por minuto', 0, 30, 1], ['dropDepth', 'profundidade', 0.1, 1, 0.01],
      ['dropLen', 'duração de cada (s)', 0.2, 5, 0.1],
      ['dropDir', 'sentido', [['down', 'só quedas'], ['mix', 'quedas e disparadas'], ['up', 'só disparadas']]],
      ['spinUp', 'arranque no começo (s)', 0, 6, 0.1], ['spinDown', 'fita parando no fim (s)', 0, 10, 0.1]]],
    ['Falhas', [
      ['cuts', 'cortes de sinal por minuto', 0, 40, 1], ['stutter', 'disco travado por minuto', 0, 20, 1],
      ['stutterLen', 'tamanho do trecho preso (ms)', 40, 600, 10]]],
    ['Voz corrompida', [
      ['double', 'vozes desafinadas', 0, 1, 0.01], ['ring', 'metálico (anel)', 0, 1, 0.01], ['ringFreq', 'frequência do anel (Hz)', 15, 400, 1],
      ['drown', 'afogado', 0, 1, 0.01], ['tremor', 'tremor de volume', 0, 1, 0.01], ['drive', 'saturação', 0, 1, 0.01],
      ['echo', 'eco que sobra', 0, 1, 0.01], ['reverse', 'ao contrário por baixo', 0, 1, 0.01]]]
  ];
  var PRESETS = [
    ['Desligado', {on:false}],
    ['Fita morrendo', {wow:0.35, flutter:0.2, drift:0.2, drag:0.35, drops:4, dropDepth:0.55, dropLen:1.6, spinDown:5}],
    ['Quedas bruscas', {drops:9, dropDepth:0.85, dropLen:1.1, wow:0.1}],
    ['Algo puxando a fita', {drift:0.8, wow:0.4, wowRate:0.25, drops:5, dropDir:'mix', dropDepth:0.5, dropLen:2.4}],
    ['Disco travado', {stutter:8, stutterLen:160, cuts:5, flutter:0.15}],
    ['Afogado', {drown:0.7, wow:0.45, wowRate:0.35, echo:0.3}],
    ['Não é mais a pessoa', {'double':0.65, ring:0.25, ringFreq:38, drift:0.3, reverse:0.25, echo:0.25}],
    ['Sinal se desfazendo', {cuts:18, stutter:4, drive:0.35, flutter:0.5, drops:3, dropDir:'mix', dropLen:0.6}]
  ];
  function fresh(values){
    var m = Object.assign({}, DEFAULTS, values || {});
    m.marks = (m.marks || []).map(function(x){ return Object.assign({}, x); });
    return m;
  }

  /* ui(container, onChange): desenha o painel; devolve {get, set, addMark} */
  function ui(box, onChange){
    var m = fresh(), els = {};
    function el(tag, cls, text){ var e = document.createElement(tag); if(cls) e.className = cls; if(text !== undefined) e.textContent = text; return e; }
    function changed(){ sync(); onChange(); }

    var top = el('div', 'panel'); top.style.maxWidth = '1200px'; top.style.marginBottom = '12px';
    var h = el('h2'), lab = el('label'), chk = el('input'); chk.type = 'checkbox';
    lab.style.cssText = 'display:flex;align-items:center;gap:7px;cursor:pointer';
    lab.appendChild(chk); lab.appendChild(document.createTextNode(' Modulação ligada')); h.appendChild(lab); top.appendChild(h);
    chk.addEventListener('change', function(){ m.on = chk.checked; changed(); });
    var row = el('div', 'preset');
    PRESETS.forEach(function(pr){
      var b = el('button', '', pr[0]); b.type = 'button';
      b.addEventListener('click', function(){
        m = fresh(Object.assign({on:true, seed:m.seed, marks:m.marks}, pr[1])); changed();
      });
      row.appendChild(b);
    });
    var dice = el('button', '', '🎲 sortear outros pontos'); dice.type = 'button';
    dice.addEventListener('click', function(){ m.seed = 1 + Math.floor(Math.random() * 100000); changed(); });
    row.appendChild(dice); top.appendChild(row);
    top.appendChild(el('p', 'sub', 'Vale pra gravação principal (não pras camadas). Shift + clique na onda marca uma queda naquele ponto, com a profundidade e a duração escolhidas abaixo. Os mesmos pontos saem no export.'));
    var marksBox = el('div', 'preset'); marksBox.style.marginBottom = '0'; top.appendChild(marksBox);
    box.appendChild(top);

    var grid = el('div', 'grid2');
    GROUPS.forEach(function(g){
      var panel = el('div', 'panel'); panel.appendChild(el('h2', '', g[0]));
      g[1].forEach(function(c){
        var key = c[0], line = el('div', 'row'); line.appendChild(el('label', '', c[1]));
        var input, val = null;
        if(Array.isArray(c[2])){
          input = el('select');
          c[2].forEach(function(o){ var op = el('option', '', o[1]); op.value = o[0]; input.appendChild(op); });
          input.addEventListener('change', function(){ m[key] = input.value; m.on = true; changed(); });
          line.appendChild(input);
        } else {
          input = el('input'); input.type = 'range'; input.min = c[2]; input.max = c[3]; input.step = c[4];
          val = el('span', 'val');
          input.addEventListener('input', function(){ val.textContent = input.value; });
          input.addEventListener('change', function(){ m[key] = +input.value; m.on = true; changed(); });
          line.appendChild(input); line.appendChild(val);
        }
        els[key] = {input:input, val:val};
        panel.appendChild(line);
      });
      grid.appendChild(panel);
    });
    box.appendChild(grid);

    function sync(){
      chk.checked = m.on;
      Object.keys(els).forEach(function(k){
        els[k].input.value = m[k];
        if(els[k].val) els[k].val.textContent = m[k];
      });
      marksBox.textContent = '';
      m.marks.forEach(function(mk, i){
        var b = el('button', '', 'queda em ' + mk.u.toFixed(1) + 's ✕'); b.type = 'button';
        b.addEventListener('click', function(){ m.marks.splice(i, 1); changed(); });
        marksBox.appendChild(b);
      });
    }
    sync();
    return {
      get:function(){ return m; },
      set:function(v){ m = fresh(v); sync(); },
      addMark:function(u){
        m.marks.push({u:Math.round(u * 10) / 10, depth:m.dropDepth, len:m.dropLen, dir:m.dropDir === 'up' ? 1 : -1});
        m.marks.sort(function(a, b){ return a.u - b.u; });
        m.on = true; changed();
      }
    };
  }

  var api = {plan:plan, applyRate:applyRate, limiter:limiter, buildFx:buildFx, tailFor:tailFor, ui:ui, fresh:fresh, DEFAULTS:DEFAULTS, PRESETS:PRESETS};
  if(typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VoiceMod = api;
})(typeof window !== 'undefined' ? window : this);
