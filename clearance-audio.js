(function(){
  var AC = window.AudioContext || window.webkitAudioContext;
  if(!AC) return;
  var ctx;
  try{ ctx = new AC(); }catch(e){ return; }

  var master = ctx.createGain();
  master.gain.value = 0.03;
  master.connect(ctx.destination);

  function unlock(){ if(ctx.state === 'suspended'){ ctx.resume().catch(function(){}); } }
  unlock();
  ['pointerdown','keydown'].forEach(function(ev){
    document.addEventListener(ev, unlock, {once:true, capture:true});
  });

  function load(url){
    return fetch(url).then(function(r){ return r.arrayBuffer(); })
      .then(function(buf){ return ctx.decodeAudioData(buf); })
      .catch(function(){ return null; });
  }

  load('aud/samples/radio_static_longwave.mp3').then(function(buf){
    if(!buf) return;
    var src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    var g = ctx.createGain(); g.gain.value = 0.9;
    src.connect(g); g.connect(master);
    src.start(0);
  });

  var BURSTS = [
    {url:'aud/samples/radio_buzz_static.mp3',   level:0.10},
    {url:'aud/samples/radio_static_tuning.mp3', level:0.30},
    {url:'aud/samples/walkie_interference.mp3', level:0.50}
  ];
  var burstBufs = {};
  Promise.all(BURSTS.map(function(b){
    return load(b.url).then(function(buf){ burstBufs[b.url] = buf; });
  })).then(scheduleBurst);

  function scheduleBurst(){
    setTimeout(function(){
      var b = BURSTS[(Math.random() * BURSTS.length) | 0];
      var buf = burstBufs[b.url];
      if(buf){
        var src = ctx.createBufferSource(); src.buffer = buf;
        var dur = 4 + Math.random() * 5;
        var start = Math.random() * Math.max(0, buf.duration - dur);
        var g = ctx.createGain();
        var now = ctx.currentTime;
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(b.level, now + 1.2);
        g.gain.linearRampToValueAtTime(b.level, now + dur - 1.2);
        g.gain.linearRampToValueAtTime(0, now + dur);
        src.connect(g); g.connect(master);
        src.start(0, start, dur);
        src.stop(now + dur + 0.1);
      }
      scheduleBurst();
    }, 9000 + Math.random() * 16000);
  }

  var SEQ = '3c1a1a1a1c1c1a3a1c1g1a3c1a3a1c1g3a3c3a3a3c1a3a1c1'.split('').map(function(c){
    return c === '1' || c === '3' ? {on:true, u:+c} : {on:false, u:{a:1, c:3, g:7}[c]};
  });
  var UNIT = 100;
  var TONE_LEVEL = 0.04;

  var tone = ctx.createOscillator();
  tone.type = 'sine'; tone.frequency.value = 600;
  var toneGain = ctx.createGain(); toneGain.gain.value = 0;
  tone.connect(toneGain); toneGain.connect(master);
  tone.start(0);

  function scheduleCycle(t0){
    var t = t0;
    toneGain.gain.setValueAtTime(toneGain.gain.value, t);
    SEQ.forEach(function(seg){
      toneGain.gain.linearRampToValueAtTime(seg.on ? TONE_LEVEL : 0, t + 0.008);
      t += seg.u * UNIT / 1000;
    });
    toneGain.gain.linearRampToValueAtTime(0, t + 0.05);
    var waitMs = (t - t0) * 1000 + 2200 + Math.random() * 1800;
    setTimeout(function(){ scheduleCycle(ctx.currentTime + 0.05); }, waitMs);
  }
  setTimeout(function(){ scheduleCycle(ctx.currentTime + 0.05); }, 3000 + Math.random() * 2000);
})();
