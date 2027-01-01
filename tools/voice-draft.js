/* Rascunho do Voice Lab: guarda a última edição neste navegador (IndexedDB) e devolve ao reabrir.
   O áudio principal vai numa chave separada ('audio'), gravada só quando muda; os controles vão em 'state'.
   Banco próprio ('voicelab'): o endereço maxhalasz.github.io é compartilhado com as outras ferramentas. */
(function(){
  var DB = 'voicelab', STORE = 'kv';
  var dbP = null;
  function open(){
    if(dbP) return dbP;
    dbP = new Promise(function(resolve, reject){
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function(){ r.result.createObjectStore(STORE); };
      r.onsuccess = function(){ resolve(r.result); };
      r.onerror = function(){ dbP = null; reject(r.error); };
    });
    return dbP;
  }
  function run(mode, fn){
    return open().then(function(db){
      return new Promise(function(resolve, reject){
        var tx = db.transaction(STORE, mode), req = fn(tx.objectStore(STORE));
        tx.oncomplete = function(){ resolve(req.result); };
        tx.onerror = tx.onabort = function(){ reject(tx.error); };
      });
    });
  }
  var get = function(k){ return run('readonly', function(s){ return s.get(k); }); };
  var put = function(k, v){ return run('readwrite', function(s){ return s.put(v, k); }); };
  var del = function(k){ return run('readwrite', function(s){ return s.delete(k); }); };

  /* api: { collect() -> estado, apply(estado), audio() -> {type,...}|null, loadAudio(audio) -> Promise } */
  function init(api){
    var chip = document.getElementById('draftChip'), notice = document.getElementById('draftNotice');
    var ready = false, timer = null, lastState = '', lastAudio = null, busy = Promise.resolve();

    function say(msg, bad){ chip.textContent = msg; chip.style.color = bad ? 'var(--warn)' : ''; }
    function hora(t){ return new Date(t).toLocaleString('pt-BR', {day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'}); }

    function save(){
      clearTimeout(timer); timer = null;
      if(!ready) return busy;
      busy = busy.then(function(){
        var st = api.collect(), json = JSON.stringify(st), audio = api.audio();
        if(json === lastState && audio === lastAudio) return;
        var job = Promise.resolve();
        if(audio !== lastAudio && audio) job = put('audio', audio);
        return job.then(function(){ return put('state', {json:json, savedAt:Date.now()}); }).then(function(){
          lastState = json; lastAudio = audio;
          say('última edição salva neste navegador · ' + hora(Date.now()));
        });
      }).catch(function(err){
        say('⚠ não salvou a edição: ' + (err && (err.message || err.name) || err), true);
      });
      return busy;
    }
    function note(){ if(!ready) return; clearTimeout(timer); timer = setTimeout(save, 700); }
    ['input','change','click','drop'].forEach(function(ev){ document.addEventListener(ev, note, true); });
    document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'hidden' && timer) save(); });

    function start(){ ready = true; lastState = JSON.stringify(api.collect()); lastAudio = api.audio(); }

    Promise.all([get('state'), get('audio')]).then(function(r){
      var st = r[0], audio = r[1];
      if(!st){ start(); return; }
      api.apply(JSON.parse(st.json));
      return Promise.resolve(audio ? api.loadAudio(audio) : null).then(function(){
        start();
        notice.style.display = '';
        notice.querySelector('span').textContent = 'Última edição recuperada (' + hora(st.savedAt) + ').';
        say('');
      });
    }).catch(function(err){
      start();
      say('⚠ não consegui recuperar a última edição: ' + (err && (err.message || err.name) || err), true);
    });

    notice.querySelector('[data-act="ok"]').addEventListener('click', function(){ notice.style.display = 'none'; });
    notice.querySelector('[data-act="discard"]').addEventListener('click', function(){
      if(!confirm('Apagar a edição salva e começar do zero?')) return;
      ready = false; clearTimeout(timer);
      busy.then(function(){ return del('state'); }).then(function(){ return del('audio'); })
        .then(function(){ location.reload(); });
    });

    return { note: note, flush: save };
  }
  window.VoiceDraft = { init: init };
})();
