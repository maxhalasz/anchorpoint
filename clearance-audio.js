/* Ambient radio bed for clearance.html -- a faint longwave noise floor
   (real sampled audio, aud/samples/) with occasional interference passes
   on no fixed cadence. Under all of it, gated to the noise floor rather
   than sitting on top: a sine tone keyed to standard Morse ratios
   (dot=1u, dash=3u, intra-char=1u, inter-char=3u, word=7u; see
   buildMorse below, checked against the International Morse table
   before this shipped), repeating after a long randomized silence so it
   never reads as a clean loop. Everything here stays quiet on purpose --
   this is meant to be strained at, not heard comfortably.
   Gesture-gated like the rest of the site's audio: tries to resume on
   load, falls back to the first click/keydown anywhere on the page. */
(function(){
  var AC = window.AudioContext || window.webkitAudioContext;
  if(!AC) return;
  var ctx;
  try{ ctx = new AC(); }catch(e){ return; }

  var master = ctx.createGain();
  master.gain.value = 0.16;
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

  /* continuous noise floor */
  load('aud/samples/radio_static_longwave.mp3').then(function(buf){
    if(!buf) return;
    var src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    var g = ctx.createGain(); g.gain.value = 0.9;
    src.connect(g); g.connect(master);
    src.start(0);
  });

  /* occasional interference passes -- levels offset against each
     source's own measured loudness so none of the three jumps out
     relative to the others */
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

  /* the phrase, in Morse, under the noise */
  var MORSE = {T:'-', H:'....', E:'.', R:'.-.', A:'.-', M:'--', O:'---'};
  var PHRASE = 'THERE ARE MORE';
  function buildMorse(phrase){
    var seq = [];
    for(var i = 0; i < phrase.length; i++){
      var ch = phrase[i];
      if(ch === ' '){
        if(seq.length && !seq[seq.length - 1].on) seq.pop();
        seq.push({on:false, u:7});
        continue;
      }
      var code = MORSE[ch];
      if(!code) continue;
      for(var j = 0; j < code.length; j++){
        seq.push({on:true,  u: code[j] === '-' ? 3 : 1});
        seq.push({on:false, u:1});
      }
      seq.pop();
      seq.push({on:false, u:3});
    }
    if(seq.length && !seq[seq.length - 1].on) seq.pop();
    return seq;
  }
  var SEQ = buildMorse(PHRASE);
  var UNIT = 100;
  var TONE_LEVEL = 0.22;

  var tone = ctx.createOscillator();
  tone.type = 'sine'; tone.frequency.value = 600;
  var toneGain = ctx.createGain(); toneGain.gain.value = 0;
  tone.connect(toneGain); toneGain.connect(master);
  tone.start(0);

  function runMorse(){
    var i = 0;
    (function step(){
      if(i >= SEQ.length){
        setTimeout(runMorse, 2200 + Math.random() * 1800);
        return;
      }
      var seg = SEQ[i++];
      var now = ctx.currentTime;
      toneGain.gain.cancelScheduledValues(now);
      toneGain.gain.setValueAtTime(toneGain.gain.value, now);
      toneGain.gain.linearRampToValueAtTime(seg.on ? TONE_LEVEL : 0, now + 0.008);
      setTimeout(step, seg.u * UNIT);
    })();
  }
  setTimeout(runMorse, 3000 + Math.random() * 2000);
})();
