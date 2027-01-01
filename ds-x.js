/* ds-x.js — half a second, once per browser.

   include ds-x.js in the page                loads the picture and the sound, shows nothing
   AP_X.fire()                                call it from a click or a keypress (browsers only
                                              allow sound then). Returns a promise: true if it ran.
   AP_X.seen()                                true once this browser has had it
   AP_X.reset()                               dev only: this browser is clean again
*/
var AP_X = (function(){
  var CFG = {
    sheet:  'img/tex/ds-x1.jpg',   // twelve pictures stacked in one file
    sound:  'aud/ds-x.wav',        // ds-x-tail.wav leaves an echo after the cut
    volume: 3.2,                   // 0..~4; a limiter on the bus keeps this from clipping outright
    skip:   0.22,                   // seconds trimmed off the front of the sound -- the quiet lead-in, not the hit
    drive:  55,                    // 0..100ish; waveshaper grit on the whole mix, scream and drone alike
    drone:  [41.2, 58.27, 20.6],   // low dissonant cluster under the scream (hz) -- root, a tritone up, a sub octave down
    droneGain: 0.85,               // 0..1
    droneTail: 0.6,                // seconds the drone rings past the picture
    frames: 12, w: 768, h: 432,
    ms: 300
  };
  var KEY = 'ap_x', ac = null, raw = null, buf = null, sheet = null, busy = false, mem = false;

  function seen(){
    if(mem) return true;
    try{ if(localStorage.getItem(KEY) === '1') return true; }catch(e){}
    return /(?:^|; )ap_x=1/.test(document.cookie);
  }
  function mark(){
    mem = true;
    try{ localStorage.setItem(KEY, '1'); }catch(e){}
    try{ document.cookie = KEY + '=1; max-age=34560000; path=/; SameSite=Lax'; }catch(e){}
  }
  function reset(){
    mem = false;
    try{ localStorage.removeItem(KEY); }catch(e){}
    try{ document.cookie = KEY + '=; max-age=0; path=/; SameSite=Lax'; }catch(e){}
    return load();
  }

  var loading = null, want = '';
  function load(){
    var now = CFG.sheet.slice(0, 200) + CFG.sheet.length + '|' + CFG.sound;
    if(loading && now === want) return loading;
    want = now; buf = null;
    var pic = new Promise(function(ok, no){
      var im = new Image(); im.onload = function(){ ok(im); }; im.onerror = no; im.src = CFG.sheet;
    }).then(function(im){ return im.decode ? im.decode().then(function(){ return im; }, function(){ return im; }) : im; });
    var snd = fetch(CFG.sound).then(function(r){ if(!r.ok) throw 0; return r.arrayBuffer(); });
    loading = Promise.all([pic, snd]).then(function(a){ sheet = a[0]; raw = a[1]; return true; },
                                            function(){ loading = null; return false; });
    return loading;
  }

  var driveCache = {};
  function driveCurve(amount){                        // standard soft-clip distortion curve, cached by amount
    if(driveCache[amount]) return driveCache[amount];
    var k = amount, n = 2048, curve = new Float32Array(n), deg = Math.PI / 180;
    for(var i = 0; i < n; i++){
      var x = i * 2 / n - 1;
      curve[i] = (3 + k) * x * 20 * deg / (Math.PI + k * Math.abs(x));
    }
    return driveCache[amount] = curve;
  }

  function wake(){                                   // sound has to be awake before the picture shows
    var C = window.AudioContext || window.webkitAudioContext;
    if(!C) return Promise.resolve(false);
    if(!ac) ac = new C();
    var up = ac.state === 'running' ? Promise.resolve() : ac.resume();
    return Promise.race([up, new Promise(function(r){ setTimeout(r, 400); })])
      .then(function(){ return ac.state === 'running'; }, function(){ return false; });
  }

  function show(){
    var c = document.createElement('canvas'), g = c.getContext('2d');
    var W = c.width = Math.round(innerWidth * Math.min(devicePixelRatio || 1, 1.5)),
        H = c.height = Math.round(innerHeight * Math.min(devicePixelRatio || 1, 1.5));
    c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483647;background:#000;pointer-events:none;margin:0';
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var k = Math.max(W / CFG.w, H / CFG.h), last = -1;
    function draw(i){
      var s = k * 1.03, jx = still ? 0 : (Math.random() - .5) * W * .012, jy = still ? 0 : (Math.random() - .5) * H * .012;
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.drawImage(sheet, 0, i * CFG.h, CFG.w, CFG.h, (W - CFG.w * s) / 2 + jx, (H - CFG.h * s) / 2 + jy, CFG.w * s, CFG.h * s);
    }
    draw(still ? 2 : 0); document.documentElement.appendChild(c);

    // a limiter on the bus lets the scream run hot without the destination
    // clipping outright; a waveshaper ahead of it grits up the whole mix
    // (scream and drone together, so they distort against each other too)
    var bus = ac.createDynamicsCompressor(), t0a = ac.currentTime;
    bus.threshold.setValueAtTime(-28, t0a); bus.knee.setValueAtTime(6, t0a);
    bus.ratio.setValueAtTime(20, t0a); bus.attack.setValueAtTime(0.001, t0a);
    bus.release.setValueAtTime(0.25, t0a); bus.connect(ac.destination);

    var shaper = ac.createWaveShaper();
    shaper.curve = driveCurve(CFG.drive); shaper.oversample = '4x';
    shaper.connect(bus);

    var src = ac.createBufferSource(), vol = ac.createGain();
    src.buffer = buf; vol.gain.value = CFG.volume; src.connect(vol); vol.connect(shaper);
    src.start(t0a, Math.min(CFG.skip, Math.max(0, buf.duration - 0.05)));

    // low dissonant cluster under the scream -- a clash, not a chord, felt
    // more than heard, timed to the picture plus a short ring-out
    var tEnd = t0a + CFG.ms / 1000 + CFG.droneTail;
    var dg = ac.createGain();
    dg.gain.setValueAtTime(0, t0a);
    dg.gain.linearRampToValueAtTime(CFG.droneGain, t0a + 0.025);
    dg.gain.setValueAtTime(CFG.droneGain, tEnd - 0.12);
    dg.gain.linearRampToValueAtTime(0, tEnd);
    dg.connect(shaper);
    CFG.drone.forEach(function(f){
      var o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t0a);
      o.connect(dg); o.start(t0a); o.stop(tEnd + 0.05);
    });

    return new Promise(function(done){
      var t0 = performance.now(), over = false;
      function end(){ if(over) return; over = true; c.remove(); done(true); }
      setTimeout(end, CFG.ms + 60);                  // in case the tab stops painting
      (function tick(){
        var t = performance.now() - t0;
        if(t >= CFG.ms) return end();
        var i = Math.min(CFG.frames - 1, Math.floor(t / CFG.ms * CFG.frames));
        if(!still && i !== last){ draw(i); last = i; }
        requestAnimationFrame(tick);
      })();
    });
  }

  function fire(){
    if(busy || seen()) return Promise.resolve(false);
    busy = true;
    var awake = wake();                              // inside the click, before anything async
    return Promise.all([awake, load()]).then(function(r){
      if(!r[0] || !r[1]) return false;               // not ready: does not count, can still happen later
      var d = buf ? Promise.resolve(buf) : ac.decodeAudioData(raw.slice(0));
      return d.then(function(b){ buf = b; mark(); return show(); });
    }).then(function(v){ busy = false; return v; }, function(){ busy = false; return false; });
  }

  if(!seen()) load();
  return { fire: fire, seen: seen, reset: reset, cfg: CFG };
})();
