/* Reverb do Voice Lab: a resposta ao impulso é sintetizada aqui e usada num ConvolverNode.
   Partes: primeiros reflexos (paredes), cauda difusa com decaimento próprio pra grave, médio e agudo,
   ressonâncias (tubo/metal), eco batido entre paredes paralelas, mola, oscilação da cauda, inversão e corte seco.
   Gerador com semente fixa: o preview e o export têm exatamente o mesmo reverb. */
(function(root){
  var MAX_LEN = 16;     // s

  var DEFAULTS = {preset:'sala', wet:0.3, dry:1, scope:'tudo',
    decay:1.2, predelay:10, size:0.35, damp:0.5, bass:1, lowcut:80, highcut:9000, early:0.5, density:0.9, swell:0, width:0.8,
    reso:0, resoHz:110, metal:0, flutter:0, flutterMs:22, spring:0, wobble:0, reverse:0, gate:0};

  function rng(seed){
    var s = seed >>> 0 || 1;
    return function(){ s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function lpCoef(hz, sr){ return 1 - Math.exp(-2 * Math.PI * Math.min(hz, sr * 0.45) / sr); }

  /* devolve [Float32Array, Float32Array] */
  function impulse(params, sr){
    var p = Object.assign({}, DEFAULTS, params);
    var decay = Math.max(0.05, Math.min(MAX_LEN, p.decay));
    var pre = Math.floor(p.predelay / 1000 * sr);
    var rtLow = decay * p.bass, rtHigh = decay * (1 - 0.92 * p.damp);
    var body = Math.min(MAX_LEN, Math.max(decay, rtLow) * 1.05 + p.swell);
    var len = pre + Math.floor(body * sr);
    if(p.gate > 0) len = Math.min(len, pre + Math.floor(p.gate * sr));
    len = Math.max(len, Math.floor(0.03 * sr));
    var out = [new Float32Array(len), new Float32Array(len)];

    var aLow = lpCoef(350, sr), aHigh = lpCoef(3200, sr);
    var kLow = Math.exp(-6.91 / (rtLow * sr)), kMid = Math.exp(-6.91 / (decay * sr)), kHigh = Math.exp(-6.91 / (rtHigh * sr));
    var shared = rng(101);

    for(var ch = 0; ch < 2; ch++){
      var d = out[ch], r = rng(2000 + ch * 977), mono = rng(5555);
      var l1 = 0, l2 = 0, eL = 1, eM = 1, eH = 1;
      var swellN = Math.max(1, Math.floor((p.swell || 0.004 + p.size * 0.05) * sr));
      /* cauda difusa; densidade baixa = grãos separados (dá pra ouvir cada rebatida) */
      var prob = p.density >= 1 ? 1 : 0.004 + Math.pow(p.density, 3) * 0.996;
      for(var i = pre; i < len; i++){
        var j = i - pre;
        var own = r() * 2 - 1, com = mono() * 2 - 1;
        var white = com + (own - com) * p.width;
        if(prob < 1) white = r() < prob ? white / Math.sqrt(prob) : 0;
        l1 += aLow * (white - l1); l2 += aHigh * (white - l2);
        var v = l1 * eL * 1.6 + (l2 - l1) * eM + (white - l2) * eH;
        var att = j < swellN ? j / swellN : 1;
        d[i] = v * att * (p.swell > 0 ? att : 1) * (1 - p.early * 0.35);
        eL *= kLow; eM *= kMid; eH *= kHigh;
      }

      /* primeiros reflexos */
      if(p.early > 0){
        var e = rng(300 + ch * 13), n = 7 + Math.floor(p.size * 14);
        for(var k = 0; k < n; k++){
          var ms = 3 + Math.pow((k + e()) / n, 1.3) * (12 + p.size * 140);
          var at = pre + Math.floor(ms / 1000 * sr);
          var amp = p.early * 9 * (e() < 0.5 ? -1 : 1) * (0.5 + 0.5 * e()) / (1 + ms / 25);
          for(var w = 0; w < 24 && at + w < len; w++) d[at + w] += amp * Math.exp(-w / (2 + p.damp * 10)) * 0.5;
        }
      }

      /* ressonâncias: harmônicas (tubo) que viram parciais tortas (chapa de metal) */
      if(p.reso > 0){
        var m = rng(700 + ch * 31);
        var tubo = [1, 2, 3, 4, 5, 6, 7], chapa = [1, 1.59, 2.14, 2.65, 3.16, 4.1, 5.43];
        for(var h = 0; h < 7; h++){
          var f = p.resoHz * (tubo[h] + (chapa[h] - tubo[h]) * p.metal) * (1 + (m() - 0.5) * 0.012 * p.width);
          if(f > sr * 0.4) continue;
          var wn = 2 * Math.PI * f / sr, cos = Math.cos(wn), sin = Math.sin(wn);
          var re = Math.cos(m() * 6.28), im = Math.sin(m() * 6.28);
          var env = p.reso * 0.11 / (1 + h * 0.35), kr = Math.exp(-6.91 / (decay * (1 - 0.08 * h * p.damp) * sr));
          for(var q = pre; q < len; q++){
            d[q] += re * env;
            var t = re * cos - im * sin; im = re * sin + im * cos; re = t; env *= kr;
          }
        }
      }

      /* eco batido entre duas paredes */
      if(p.flutter > 0){
        var step = Math.max(8, p.flutterMs) / 1000 * sr, f2 = rng(900 + ch);
        for(var x = 1; pre + x * step < len; x++){
          var pos = pre + Math.floor(x * step * (1 + ch * 0.004 * p.width));
          var a = p.flutter * 11 * Math.pow(10, -3 * (x * step / sr) / decay) * (x % 2 ? 1 : -0.8);
          for(var y = 0; y < 40 && pos + y < len; y++) d[pos + y] += a * (f2() * 2 - 1) * Math.exp(-y / 9);
        }
      }

      /* mola: cada volta é um "piu" que desce de frequência */
      if(p.spring > 0){
        var loop = 0.037 + ch * 0.0023 * p.width, chirp = Math.floor(0.028 * sr);
        for(var z = 0; z * loop < body; z++){
          var s0 = pre + Math.floor((z * loop + 0.004) * sr), g = p.spring * 1.3 * Math.pow(10, -3 * z * loop / decay), ph = 0;
          for(var u = 0; u < chirp && s0 + u < len; u++){
            var frac = u / chirp;
            ph += 2 * Math.PI * (4200 * Math.pow(0.05, frac) + 150) / sr;
            d[s0 + u] += g * Math.sin(ph) * Math.sin(Math.PI * frac);
          }
        }
      }

      /* cauda que oscila de afinação */
      if(p.wobble > 0){
        var src = Float32Array.from(d), dep = p.wobble * 0.004 * sr, rate = 2 * Math.PI * (0.7 + ch * 0.23) / sr;
        for(var i2 = pre; i2 < len; i2++){
          var fade = Math.min(1, (i2 - pre) / (0.2 * sr));
          var rd = i2 + Math.sin(i2 * rate) * dep * fade, b = Math.floor(rd), fr = rd - b;
          d[i2] = (b >= 0 && b + 1 < len) ? src[b] * (1 - fr) + src[b + 1] * fr : 0;
        }
      }

      /* filtros da cauda */
      var hpA = lpCoef(p.lowcut, sr), lpA = lpCoef(p.highcut, sr), h1 = 0, h2 = 0, p1 = 0, p2 = 0;
      for(var i3 = 0; i3 < len; i3++){
        var s = d[i3];
        if(p.lowcut > 20){ h1 += hpA * (s - h1); s -= h1; h2 += hpA * (s - h2); s -= h2; }
        p1 += lpA * (s - p1); p2 += lpA * (p1 - p2);
        d[i3] = p2;
      }

      if(p.reverse) Array.prototype.reverse.call(d.subarray(pre));
      var edge = Math.min(len, Math.floor((p.gate > 0 || p.reverse ? 0.006 : 0.03) * sr));
      for(var i4 = 0; i4 < edge; i4++) d[len - 1 - i4] *= i4 / edge;
    }

    /* mesma energia em qualquer ambiente: o volume fica no controle "quanto de reverb" */
    var sum = 0;
    out.forEach(function(c){ for(var i = 0; i < c.length; i++) sum += c[i] * c[i]; });
    var norm = sum > 0 ? 1 / Math.sqrt(sum / 2) : 0;
    out.forEach(function(c){ for(var i = 0; i < c.length; i++) c[i] *= norm; });
    return out;
  }

  function keyOf(p){
    var o = Object.assign({}, p); delete o.wet; delete o.dry; delete o.preset; delete o.scope;
    return JSON.stringify(o);
  }
  function buffer(ctx, p){
    var key = keyOf(p);
    if(ctx.__irKey === key) return ctx.__irBuf;
    var data = impulse(p, ctx.sampleRate);
    var buf = ctx.createBuffer(2, data[0].length, ctx.sampleRate);
    buf.getChannelData(0).set(data[0]); buf.getChannelData(1).set(data[1]);
    ctx.__irKey = key; ctx.__irBuf = buf;
    return buf;
  }
  /* quanto o som continua depois que a fonte acaba */
  function tail(p, on){
    if(!on || !(p.wet > 0)) return 0;
    var t = p.gate > 0 ? p.gate : p.decay * Math.max(1, p.bass) * 0.8 + p.swell;
    return Math.min(10, t + p.predelay / 1000);
  }

  /* ---------------- ambientes prontos ---------------- */
  function P(decay, predelay, size, damp, extra){ return Object.assign({decay:decay, predelay:predelay, size:size, damp:damp}, extra || {}); }
  var PRESETS = [
    ['Cômodos', [
      ['caixa', 'Dentro de um armário', P(0.22, 0, 0.04, 0.7, {early:1, highcut:5000, reso:0.4, resoHz:210, wet:0.45})],
      ['banheiro', 'Banheiro azulejado', P(0.9, 2, 0.12, 0.15, {early:0.9, flutter:0.15, flutterMs:11, highcut:12000, wet:0.35})],
      ['quarto', 'Quarto pequeno', P(0.4, 4, 0.18, 0.65, {early:0.7, highcut:7000, wet:0.3})],
      ['sala', 'Sala comum', P(1.2, 10, 0.35, 0.5)],
      ['madeira', 'Cabana de madeira', P(0.8, 7, 0.28, 0.75, {bass:1.2, highcut:6000, early:0.75})],
      ['corredor', 'Corredor comprido', P(2.1, 14, 0.5, 0.35, {flutter:0.4, flutterMs:34, early:0.7, width:0.5})],
      ['escada', 'Poço de escada', P(2.8, 22, 0.55, 0.3, {early:0.85, flutter:0.2, flutterMs:47})],
      ['porao', 'Porão de concreto', P(1.6, 8, 0.3, 0.6, {bass:1.5, highcut:5500, early:0.8})],
      ['necroterio', 'Necrotério', P(1.9, 12, 0.4, 0.12, {early:0.8, flutter:0.22, flutterMs:18, lowcut:220, highcut:11000})],
      ['ginasio', 'Ginásio vazio', P(3.2, 28, 0.75, 0.4, {flutter:0.3, flutterMs:68, early:0.7})],
      ['igreja', 'Igreja', P(4.2, 35, 0.8, 0.45, {bass:1.2, wet:0.35})],
      ['catedral', 'Catedral', P(7.5, 55, 1, 0.5, {bass:1.35, early:0.3, wet:0.35})]
    ]],
    ['Plataforma e metal', [
      ['cano', 'Dentro de um cano', P(1.4, 0, 0.08, 0.3, {reso:0.9, resoHz:165, early:0.6, width:0.2, highcut:7000, wet:0.4})],
      ['duto', 'Duto de ventilação', P(1.1, 3, 0.15, 0.4, {reso:0.55, resoHz:92, metal:0.35, flutter:0.4, flutterMs:13, lowcut:150, wet:0.4})],
      ['tanque', 'Tanque de lastro', P(5.5, 18, 0.6, 0.35, {reso:0.6, resoHz:58, metal:0.7, bass:1.4, highcut:6000, wet:0.35})],
      ['container', 'Container fechado', P(1.3, 2, 0.2, 0.35, {reso:0.4, resoHz:130, metal:0.8, flutter:0.35, flutterMs:16, early:0.9})],
      ['casco', 'Casco do submarino', P(2.4, 0, 0.14, 0.7, {reso:0.8, resoHz:47, metal:1, bass:1.5, highcut:3000, wet:0.35})],
      ['moonpool', 'Moonpool', P(3.4, 26, 0.65, 0.25, {wobble:0.35, early:0.8, flutter:0.15, flutterMs:52, wet:0.35})],
      ['poco', 'Poço de perfuração', P(6, 70, 0.4, 0.55, {reso:0.5, resoHz:73, flutter:0.55, flutterMs:95, width:0.3, highcut:4500})],
      ['conves', 'Convés aberto entre estruturas', P(0.9, 45, 0.9, 0.5, {density:0.35, early:0.9, lowcut:180, wet:0.25})],
      ['maquinas', 'Casa de máquinas', P(2.2, 9, 0.45, 0.45, {reso:0.3, resoHz:100, metal:0.5, density:0.75, bass:1.3})],
      ['escotilha', 'Atrás da escotilha', P(1.8, 5, 0.25, 0.9, {highcut:900, lowcut:60, bass:1.6, dry:0.25, wet:0.7})]
    ]],
    ['Fora e fundo', [
      ['caverna', 'Caverna', P(5, 42, 0.85, 0.55, {density:0.55, early:0.8, bass:1.2, wet:0.4})],
      ['fenda', 'Fenda abissal', P(11, 120, 1, 0.75, {bass:1.6, wobble:0.25, swell:0.4, lowcut:30, highcut:2200, wet:0.45})],
      ['agua', 'Debaixo d’água', P(2.6, 0, 0.3, 0.9, {wobble:1, highcut:750, bass:1.4, early:0.2, dry:0.35, wet:0.7})],
      ['floresta', 'Floresta à noite', P(1.5, 60, 0.9, 0.6, {density:0.22, early:0.3, lowcut:250, wet:0.25})],
      ['canion', 'Paredão distante', P(3.5, 260, 0.9, 0.5, {density:0.2, early:0.9, wet:0.35})]
    ]],
    ['Aparelhos', [
      ['placa', 'Placa de estúdio', P(2, 0, 0.1, 0.15, {early:0, density:1, lowcut:150, highcut:12000, width:1})],
      ['mola', 'Reverb de mola (amplificador velho)', P(2.2, 0, 0.1, 0.55, {spring:1, early:0, lowcut:180, highcut:4800, width:0.4, wet:0.35})],
      ['radio', 'Sala ouvida pelo rádio', P(1.1, 6, 0.3, 0.6, {lowcut:600, highcut:3000, early:0.8, width:0, wet:0.4})],
      ['gravada', 'Gravação abafada numa gaveta', P(0.3, 0, 0.05, 0.9, {highcut:1600, reso:0.5, resoHz:180, dry:0.5, wet:0.6})]
    ]],
    ['Sobrenatural', [
      ['reverso', 'Reverso (o som chega antes do fim)', P(1.8, 0, 0.5, 0.3, {reverse:1, early:0, wet:0.5})],
      ['sobe', 'Cauda que cresce', P(3.5, 30, 0.6, 0.4, {swell:1.6, early:0, wet:0.5})],
      ['seco', 'Cauda cortada a seco', P(6, 8, 0.6, 0.15, {gate:0.55, early:0.4, wet:0.55})],
      ['cabeca', 'Dentro da cabeça', P(0.7, 0, 0.02, 0.2, {reso:0.7, resoHz:420, metal:0.25, wobble:0.6, width:1, wet:0.5})],
      ['vazio', 'O vazio (cauda sem fim)', P(15, 90, 1, 0.65, {early:0, swell:1, bass:1.2, dry:0.7, wet:0.55})],
      ['coro', 'Alguém cantando junto, longe', P(6.5, 110, 0.8, 0.4, {reso:0.8, resoHz:220, wobble:0.7, swell:0.8, early:0, wet:0.45})],
      ['chapa', 'Metal gritando', P(4.5, 12, 0.4, 0.05, {reso:1, resoHz:690, metal:1, lowcut:400, highcut:13000, wet:0.35})],
      ['longe', 'Só o eco sobra', P(4, 80, 0.7, 0.5, {dry:0, wet:0.8})]
    ]]
  ];
  var BY_ID = {};
  PRESETS.forEach(function(g){ g[1].forEach(function(x){ BY_ID[x[0]] = x; }); });

  function fresh(values){ return Object.assign({}, DEFAULTS, values || {}); }
  function fromPreset(id, keepScope){
    var x = BY_ID[id] || BY_ID.sala;
    return fresh(Object.assign({preset:x[0], scope:keepScope || 'tudo'}, x[2]));
  }

  /* ---------------- controles ---------------- */
  var GROUPS = [
    ['Mistura', [['wet', 'quanto de reverb', 0, 1.5, 0.01], ['dry', 'quanto do som direto', 0, 1, 0.01],
      ['scope', 'aplicar em', [['tudo', 'tudo (voz e camadas)'], ['voz', 'só a gravação principal']]]]],
    ['Espaço', [['decay', 'duração da cauda (s)', 0.1, 15, 0.1], ['predelay', 'atraso antes (ms)', 0, 300, 1], ['size', 'tamanho', 0, 1, 0.01],
      ['early', 'rebatidas nas paredes', 0, 1, 0.01], ['density', 'densidade da cauda', 0.05, 1, 0.01], ['swell', 'cauda demora a crescer (s)', 0, 3, 0.05]]],
    ['Timbre', [['damp', 'agudo morre rápido', 0, 1, 0.01], ['bass', 'grave dura mais', 0.3, 2, 0.05], ['lowcut', 'corta grave (Hz)', 20, 1000, 10],
      ['highcut', 'corta agudo (Hz)', 500, 16000, 100], ['width', 'abertura estéreo', 0, 1, 0.01]]],
    ['Materiais e estranhezas', [['reso', 'ressonância', 0, 1, 0.01], ['resoHz', 'nota da ressonância (Hz)', 30, 900, 1], ['metal', 'de tubo a metal', 0, 1, 0.01],
      ['flutter', 'eco batido', 0, 1, 0.01], ['flutterMs', 'intervalo do eco (ms)', 8, 120, 1], ['spring', 'mola', 0, 1, 0.01],
      ['wobble', 'cauda desafinando', 0, 1, 0.01], ['gate', 'corta a cauda em (s, 0 = não)', 0, 3, 0.05],
      ['reverse', 'inverter', [[0, 'não'], [1, 'sim']]]]]
  ];

  /* ui(container, onChange(parteQueMudou)): devolve {get, set} */
  function ui(box, onChange){
    var s = fresh(), els = {}, buttons = {};
    function el(tag, cls, text){ var e = document.createElement(tag); if(cls) e.className = cls; if(text !== undefined) e.textContent = text; return e; }

    PRESETS.forEach(function(g){
      box.appendChild(el('p', 'sub', g[0])).style.margin = '10px 0 4px';
      var row = el('div', 'preset'); row.style.marginBottom = '0';
      g[1].forEach(function(x){
        var b = el('button', '', x[1]); b.type = 'button';
        b.addEventListener('click', function(){ s = fromPreset(x[0], s.scope); sync(); onChange('preset'); });
        buttons[x[0]] = b; row.appendChild(b);
      });
      box.appendChild(row);
    });

    var grid = el('div', 'grid2'); grid.style.marginTop = '14px';
    GROUPS.forEach(function(g){
      var panel = el('div', 'panel'); panel.appendChild(el('h2', '', g[0]));
      g[1].forEach(function(c){
        var key = c[0], line = el('div', 'row'); line.appendChild(el('label', '', c[1]));
        var input, val = null, mix = key === 'wet' || key === 'dry';
        if(Array.isArray(c[2])){
          input = el('select');
          c[2].forEach(function(o){ var op = el('option', '', o[1]); op.value = o[0]; input.appendChild(op); });
          input.addEventListener('change', function(){
            s[key] = key === 'reverse' ? +input.value : input.value;
            if(key !== 'scope') s.preset = '';
            sync(); onChange(key === 'scope' ? 'scope' : 'shape');
          });
          line.appendChild(input);
        } else {
          input = el('input'); input.type = 'range'; input.min = c[2]; input.max = c[3]; input.step = c[4];
          val = el('span', 'val');
          input.addEventListener('input', function(){
            val.textContent = input.value;
            if(mix){ s[key] = +input.value; onChange('mix'); }
          });
          input.addEventListener('change', function(){
            s[key] = +input.value;
            if(!mix){ s.preset = ''; sync(); onChange('shape'); }
          });
          line.appendChild(input); line.appendChild(val);
        }
        els[key] = {input:input, val:val};
        panel.appendChild(line);
      });
      grid.appendChild(panel);
    });
    box.appendChild(grid);

    function sync(){
      Object.keys(els).forEach(function(k){
        els[k].input.value = s[k];
        if(els[k].val) els[k].val.textContent = s[k];
      });
      Object.keys(buttons).forEach(function(id){ buttons[id].classList.toggle('primary', id === s.preset); });
    }
    sync();
    return { get:function(){ return Object.assign({}, s); }, set:function(v){ s = fresh(v); sync(); } };
  }

  var api = {impulse:impulse, buffer:buffer, tail:tail, ui:ui, fresh:fresh, fromPreset:fromPreset, PRESETS:PRESETS, DEFAULTS:DEFAULTS};
  if(typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VoiceReverb = api;
})(typeof window !== 'undefined' ? window : this);
