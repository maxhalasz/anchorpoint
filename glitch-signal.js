/* PITCH G1 support JS — periodic whole-page "corruption" burst.
   Real RGB-channel-split SVG filter (feColorMatrix -> feOffset -> feBlend),
   a standard VHS/glitch recipe, not invented here. No audio in this pitch —
   the idea is a colder, more "digital signal" register than Pitch G2's tape/CRT one. */
(function(){
  // inline SVG filter defs, hidden, referenced by CSS via url(#g1rgb)
  var svgNS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(svgNS,'svg');
  svg.setAttribute('width','0'); svg.setAttribute('height','0');
  svg.style.position='absolute';
  svg.innerHTML =
    '<filter id="g1rgb" x="-20%" y="-20%" width="140%" height="140%">' +
      '<feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>' +
      '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>' +
      '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>' +
      '<feOffset in="r" dx="-3" dy="0" result="ro"/>' +
      '<feOffset in="b" dx="3" dy="0" result="bo"/>' +
      '<feBlend in="ro" in2="g" mode="screen" result="rg"/>' +
      '<feBlend in="rg" in2="bo" mode="screen"/>' +
    '</filter>' +
    /* gentler, always-on version of the same split -- subtle fringing so
       the page reads as "off" even between bursts */
    '<filter id="g1rgb-lite" x="-20%" y="-20%" width="140%" height="140%">' +
      '<feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>' +
      '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>' +
      '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>' +
      '<feOffset in="r" dx="-2.4" dy="0" result="ro"/>' +
      '<feOffset in="b" dx="2.4" dy="0" result="bo"/>' +
      '<feBlend in="ro" in2="g" mode="screen" result="rg"/>' +
      '<feBlend in="rg" in2="bo" mode="screen"/>' +
    '</filter>';
  document.body.insertBefore(svg, document.body.firstChild);

  // static flash canvas -- reuse #g1-static from the CSS
  var c = document.createElement('canvas'); c.id = 'g1-static';
  document.body.appendChild(c);
  var ctx = c.getContext('2d');
  function size(){ c.width = innerWidth; c.height = innerHeight; }
  size(); window.addEventListener('resize', size);

  var burstRAF = null;
  function drawStatic(){
    var img = ctx.createImageData(c.width, c.height), d = img.data;
    for(var i=0;i<d.length;i+=4){ var v=(Math.random()*255)|0; d[i]=d[i+1]=d[i+2]=v; d[i+3]=255; }
    ctx.putImageData(img,0,0);
  }

  function burst(){
    document.body.classList.add('g1-burst');
    var end = performance.now() + 350 + Math.random()*250;
    (function loop(t){
      drawStatic();
      if(t < end){ burstRAF = requestAnimationFrame(loop); }
      else{
        document.body.classList.remove('g1-burst');
        ctx.clearRect(0,0,c.width,c.height);
      }
    })(performance.now());
    schedule();
  }
  function schedule(){ setTimeout(burst, 3000 + Math.random()*5000); }
  // first burst fires fast so the page reads as "wrong" right away instead
  // of needing a long wait to see anything beyond the (now always-on) fringe
  setTimeout(burst, 900 + Math.random()*900);

  // debug/demo hook for screenshotting a mid-burst frame
  if(/[?&]forceburst\b/.test(location.search)){
    document.body.classList.add('g1-burst'); drawStatic();
  }
})();
