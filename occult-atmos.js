/* PITCH B support JS — frame text, ticker column, rare duotoned-engraving
   flash, synthesized ritual drone. Gated behind first gesture, same
   convention as the rest of the site. Never autoplays. */
(function(){
  var tier = document.body.className.match(/occ-(mild|med|extreme)/);
  tier = tier ? tier[1] : 'mild';

  var FRAME = '║▒░ ░▒║ ║▒░ ░▒║ ║▒░ ░▒║ ║▒░ ░▒║ ║▒░ ░▒║ ║▒░ ░▒║ ║▒░ ░▒║ ║▒░ ░▒║';
  var top = document.createElement('div'); top.className = 'occ-frame top'; top.textContent = FRAME;
  var bot = document.createElement('div'); bot.className = 'occ-frame bot'; bot.textContent = FRAME;
  document.body.appendChild(top); document.body.appendChild(bot);

  var wash = document.createElement('div'); wash.className = 'occ-wash';
  // prepended, not appended: occ-wash has no z-index on purpose (see CSS
  // comment) so it must be the FIRST element in <body> to paint behind
  // every page's own content, including pages with no z-index of their own
  document.body.insertBefore(wash, document.body.firstChild);

  var s1 = document.createElement('div'); s1.className = 'occ-sigil tl';
  var s2 = document.createElement('div'); s2.className = 'occ-sigil br';
  document.body.appendChild(s1); document.body.appendChild(s2);

  if(tier === 'mild') return; // mild: frame + faint wash only, nothing moving

  // ---- vertical ticker column: small glyphs, one changes at a time -------
  var GLYPHS = '0123456789⚶⚷☌☍Δ∇⊹†‡';
  var tk = document.createElement('div'); tk.className = 'occ-ticker';
  var ROWS = 24, cur = [];
  for(var i=0;i<ROWS;i++){ cur.push(GLYPHS[Math.random()*GLYPHS.length|0]); }
  tk.textContent = cur.join('\n');
  document.body.appendChild(tk);
  setInterval(function(){
    var i = Math.random()*ROWS|0;
    cur[i] = GLYPHS[Math.random()*GLYPHS.length|0];
    tk.textContent = cur.join('\n');
  }, 900);

  // ---- rare intrusion: duotoned engraving/manuscript, extreme tier only --
  if(tier === 'extreme'){
    var IMAGES = ['img/pitch-assets/occult-anatomy.jpg','img/pitch-assets/occult-alchemy.jpg'];
    var flash = document.createElement('div'); flash.className = 'occ-flash';
    document.body.appendChild(flash);
    if(/[?&]forceflash\b/.test(location.search)){
      flash.style.backgroundImage = 'url(img/pitch-assets/occult-anatomy.jpg)';
      flash.classList.add('on'); // screenshot-only debug hook
    }
    function doFlash(){
      flash.style.backgroundImage = 'url(' + IMAGES[Math.random()*IMAGES.length|0] + ')';
      flash.classList.add('on');
      setTimeout(function(){ flash.classList.remove('on'); }, 260 + Math.random()*140);
      setTimeout(schedule, 26000 + Math.random()*26000);
    }
    function schedule(){ setTimeout(doFlash, 10000 + Math.random()*10000); }
    // demo-only: fire once almost immediately so a single screenshot can
    // show it; real pacing (10-20s between) resumes after that first one
    setTimeout(doFlash, 700);
  }

  // ---- synthesized ritual drone: detuned bell/bowl partials + slow
  // tape wow/flutter + sparse reversed-granular texture (texture only, never
  // intelligible — restraint: this is atmosphere, not a message) ----------
  var started = false;
  function startAudio(){
    if(started) return; started = true;
    try{
      var Ctx = window.AudioContext || window.webkitAudioContext, ac = new Ctx();
      var m = ac.createGain(); m.gain.value = 0; m.connect(ac.destination);

      // bell/bowl: a few inharmonic partials, slow beating between two
      var base = 196;
      var ratios = tier === 'extreme' ? [1, 2.76, 4.92, 7.1] : [1, 2.76];
      ratios.forEach(function(r, k){
        var o1 = ac.createOscillator(); o1.type = 'sine'; o1.frequency.value = base*r;
        var o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = base*r*1.004;
        var g = ac.createGain(); g.gain.value = (0.16/(k+1.4)) * (tier === 'extreme' ? 1 : 0.6);
        o1.connect(g); o2.connect(g); g.connect(m);
        o1.start(); o2.start();
      });

      // slow tape wow/flutter on a sub layer underneath, same technique
      // already proven in voice-lab.html's ring-mod/wow work
      var sub = ac.createOscillator(); sub.type='sine'; sub.frequency.value = base/4;
      var subg = ac.createGain(); subg.gain.value = 0.12;
      var wow = ac.createOscillator(); wow.type='sine'; wow.frequency.value = 0.09;
      var wowg = ac.createGain(); wowg.gain.value = 1.3;
      wow.connect(wowg); wowg.connect(sub.detune);
      sub.connect(subg); subg.connect(m);
      sub.start(); wow.start();

      // sparse reversed-granular texture: short reverse-enveloped noise
      // bursts, filtered — a whisper-shaped sound, not a word
      function grain(){
        if(!alive) return;
        var t = ac.currentTime;
        var b = ac.createBuffer(1, ac.sampleRate*0.5, ac.sampleRate), d = b.getChannelData(0);
        for(var i=0;i<d.length;i++) d[i] = (Math.random()*2-1) * (i/d.length);
        var src = ac.createBufferSource(); src.buffer = b;
        var bp = ac.createBiquadFilter(); bp.type='bandpass';
        bp.frequency.value = 500 + Math.random()*1800; bp.Q.value = 3;
        var g = ac.createGain(); g.gain.value = 0.1 + Math.random()*0.08;
        src.connect(bp); bp.connect(g); g.connect(m);
        src.start(t);
        setTimeout(grain, (tier === 'extreme' ? 6000 : 11000) + Math.random()*9000);
      }
      var alive = true; grain();

      m.gain.linearRampToValueAtTime(tier === 'extreme' ? 0.24 : 0.13, ac.currentTime + 2.5);
      window.addEventListener('pagehide', function(){ alive = false; try{ ac.close(); }catch(e){} });
    }catch(e){}
  }
  ['pointerdown','keydown','mousemove','touchstart'].forEach(function(ev){
    window.addEventListener(ev, startAudio, { once:true, passive:true });
  });
})();
