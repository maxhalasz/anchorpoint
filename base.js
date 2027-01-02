var K=(function(){
  function h(s,d){
    var a=0xdeadbeef^(d||0), b=0x41c6ce57^(d||0), i, c;
    for(i=0;i<s.length;i++){ c=s.charCodeAt(i); a=Math.imul(a^c,2654435761); b=Math.imul(b^c,1597334677); }
    a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);
    b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
    return (4294967296*(2097151&b)+(a>>>0)).toString(36);
  }
  function open(hex,w){
    var x=parseInt(h(w,7),36)%2147483647||1, out='', i;
    for(i=0;i<hex.length;i+=2){ x=(x*48271)%2147483647; out+=String.fromCharCode(parseInt(hex.substr(i,2),16)^(x&255)); }
    return out;
  }
  var m=/[?&]k=([a-z0-9-]+)/.exec(location.search);
  return { h:h, open:open, g:!!m && h(m[1],3)==='16ioe9vingl' };
})();
