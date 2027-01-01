/* lote: tudo o que existe hoje é o 1; expansões futuras entram como 2, 3... (ficam fechadas até lá).
   [[n]] = tarja de n caracteres. Não existe texto por baixo.
   body/line = texto final (as frases do Max entram sem alteração). draft = rascunho esperando aprovação (marcado só com ?revisar no endereço).
   photos = [[arquivo, largura/altura], ...]. Nem todo arquivo tem foto.
   board = posição no quadro (1440x900); second = segunda foto empilhada (dx, dy a partir da primeira). */
window.LEDGER = {
  order: ['woods','stillwater','dreams','wound','bony','vessel','fleshy','hstur','ooze',
          '#under','disappearance','stillsite','skin','trafficking','#misc','money','facilities','source'],

  rail: [
    ['anomalies', ['stillwater','woods','dreams','wound','fleshy','vessel','bony','ooze','hstur']],
    ['under investigation', ['skin','stillsite','trafficking','disappearance']],
    ['·', ['money','facilities','source']]
  ],

  files: {
    stillwater: {title:'Stillwater Lake', lote:1, group:'anomalies',
      body:['A lake that looks normal upon first inspection, but I have seen how the people in town talk about it. It’s that look of someone who thinks there’s more about it but are too afraid of telling themselves that. I have been gathering the old local newspapers from the County. Too many people disappeared out of nowhere, and then there’s Fabian Gardner.'],
      board:{t:'slip', x:450, y:392, w:244, h:62, r:-2.4}},

    woods: {title:'Circling Woods', lote:1, group:'anomalies', photos:[['p02',1.5],['p04',1.546]],
      body:['I lost track of the time in the woods outside [[9]]. Then I lost track of where I was.',
             'The day has one more part in there. Somewhere between the afternoon and the evening everything turns a hard orange and stays that way. I can’t tell you for how long.',
             'I didn’t meet anyone. I didn’t see a single bird. Not one of the photographs came out right.',
             'There has to be something at the middle of it. Possibly a wound, if I’ve understood how they work.'],
      links:['wound'],
      board:{t:'print', x:586, y:74, w:318, h:224, r:-1.6,
             tape:[['t3',-26,-6,-38],['t1',258,-10,36]], label:[32,212,1.2],
             second:{src:'p04', dx:216, dy:138, w:264, h:182, r:5.4, tape:'t2'}}},

    dreams: {title:'Weird Dreams', lote:1, group:'anomalies', slot:true,
      body:['Ever since I found [[7]] I have been having these strange dreams with that symbol drawn on its inside. I don’t know if it’s actually related. It doesn’t look that much alike.',
            'As I woke up I had the urge to grab my notebook and draw it. Here’s the picture.'],
      board:{t:'blank', x:786, y:448, w:182, h:200, r:4, tape:[['t2',46,-12,-8]], label:[18,190,-1.8]}},

    wound: {title:'Wound', lote:1, group:'anomalies', photos:[['p03',.763]],
      body:['I’ve started calling them wounds. I’ve found a few. Most had already closed. Others I only have accounts of, and by the time I got there the place in the account wasn’t there.',
             'Nearly everything in these files sits around one.',
             'If I’m going to keep looking into them, I’ll do it from a distance.'],
      teaser:'You never know if someone’s still watching them.', line:'You never know if someone’s still watching them.',
      board:{t:'print', x:46, y:78, w:214, h:288, r:-3.2, tape:[['t1',62,-14,-7]], label:[26,276,1.5]}},

    fleshy: {title:'Fleshy Mess in the Hallway in [[8]]', short:'Fleshy Mess in the Hallway', lote:1, group:'anomalies', found:10,
      body:['Some flesh monster/creature/thing I found in a cave complex in eastern [[9]], it resembled a dog in first sight, but then I saw it’s head was just a small part of a larger construct.',
            'Its holes were afraid of light shun upon it. I had to shoot its fucking roots with my H&H Royal twice to get them out. Even then a fucking flamethrower would have helped for next time.',
            'Came back a few days later and the entrance was covered in debris and its roots/tentacles/weird follicles.'],
      links:['wound','facilities','bony'],
      board:{t:'slip', x:434, y:520, w:300, h:88, r:1.6, tape:[['t1',120,-10,-2]]}},

    vessel: {title:'Vessel Project', lote:1, group:'anomalies', photos:[['p06',.743],['p07',1.056]],
      body:['A facility in [[6]]. The first one is what I found there. The second is a photograph that was already in the room, in a broken frame.',
             'Somebody put up a fight in there.',
             'I keep asking myself what the vessel was supposed to hold.'],
      board:{t:'print', src:'p07', x:56, y:440, w:252, h:240, r:1.8, tape:[['t3',40,-14,4]], label:[26,228,-1.6],
             second:{src:'p06', dx:178, dy:-46, w:172, h:232, r:-5.4, tape:'t1'}}},

    bony: {title:'That Bony Shit that folded my fucking hallway', short:'That Bony Shit', lote:1, group:'anomalies',
      body:['An abandoned DRE missile silo in [[7]]. I went down there for paperwork.',
             'What I found was a skeleton, walking. The corridor wouldn’t stay the same length around it. It went from body to body, people in lab coats, and stopped to watch whatever was growing out of them.',
             'I don’t know if it didn’t see me or if it knew I had nowhere to go. I ran anyway. For about a second I think I lost it. I have no better word for that than miracle.'],
      links:['case'],
      board:{t:'slip', x:288, y:104, w:230, h:100, r:2.4, tape:[['t2',66,-12,5]]}},

    ooze: {title:'The Ooze', lote:1, group:'anomalies',
      body:['I have never seen it. What I have comes from files somebody lost: what it does to people, and the safety etiquette for getting it out of the ground.',
             'Every file says where it is, and every copy has that part blacked out. [[12]]',
             'I think this is where Mislaid comes from.'],
      board:{t:'slip', x:622, y:678, w:172, h:62, bh:128, r:-7}},

    hstur: {title:'Hs-tur', lote:1, group:'anomalies',
      body:['People write about a King in Yellow as if he were a god. I don’t think he is one. I think it’s another anomaly, and a very widespread one.',
             'Maybe the King is only what it looks like from here. Something larger behind the veil, and a person is the nearest shape we have for it.',
             'I found the Milliglossae. I think that’s where the name comes from.'],
      board:{t:'slip', x:972, y:484, w:140, h:62, r:3}},

    skin: {title:'Skinwalkers', lote:1, group:'under investigation',
      body:['Police files. Calls, statements, officers saying the word on tape as if it were something you could put in a report.',
             'I went out after every one of them. I found nothing. No tracks, nothing on film.'],
      board:{t:'slip', x:1140, y:586, w:250, h:84, r:1.1, wave:true}},

    stillsite: {title:'“Stillsite”', lote:1, group:'under investigation', style:'still', photos:[['p01',1]],
      note:'Connected to Stillwater?', noteTo:'stillwater', caption:'This feels weird to look at',
      body:['This stillsite seems to be some sort of overlapping field on our reality, somehow moved by changes in chemical reactions. I have yet to prove it’s existence, although its highly unlikely that I have the tools to measure it. They surround wounds, and possibly help external or distant influences to cross into our world in unlikely ways. It was theorized by one of the researchers to be more than one dimension, to be an ‘overlap in axial/geometric parameters’'],
      links:['wound','stillwater','disappearance'],
      board:{t:'print', x:1132, y:78, w:250, h:262, r:2.4, tape:[['t1',-18,4,-44]], label:[18,250,-1.2], note:[70,278]}},

    trafficking: {title:'Child Trafficking ring??', lote:1, group:'under investigation',
      body:['I was going through what is left of a morgue, inside a complex somebody had buried.',
             'Tags. No names on any of them. A number, a date, an age.',
             'I have read the ages more than once. I would like to be wrong about this one.'],
      stamp:'before 2019',
      board:{t:'slip', x:1130, y:748, w:272, h:62, r:-2}},

    disappearance: {title:'The Dissapearance', lote:1, group:'under investigation', goto:'case',
      board:{t:'slip', x:1138, y:442, w:252, h:62, r:-1.6, tape:[['t3',80,-12,-4]]}},

    case: {title:'DRE’s Missing Case', lote:1, group:'under investigation', found:8,
      body:['It has been roaming my mind ever since I noticed all the documents happened before the 2000s. And then it started to get weirder and weirder once you take a look at every single one of their abandoned facilities, it’s either been emptied and put under constant surveillance (and sometimes, booby trapped), or bought by some unremarkable company with untraceable funding. There were few exceptions, most of them originating from my first encounter. These few facilities were unremarkable and hardly traceable by satellite imagery. Inside I found nothing but more questions still to be asked. These once research institutions were trashed and left abandoned for decades.'],
      links:['stillsite','facilities']},

    money: {title:'money', lote:1, group:'·',
      board:{t:'money', x:900, y:672, w:214, h:150, r:-2.6}},

    facilities: {title:'possible DRE facilities', lote:1, group:'·', teaser:'deactivated 1981',
      listHead:'deactivated 1981',
      list:[['Aérovance S.A.','France'],['Blackridge Drilling Co.','UK'],['Corliss Laboratories','USA'],
            ['Crédit Général d’Esch','Luxembourg'],['Fernwerk Nachrichtentechnik GmbH','Germany'],
            ['Hartwell Life & Casualty','UK'],['Hoshikawa Denshin K.K.','Japan'],['Kaartwerk N.V','Netherlands'],
            ['Laboratorios Quiroga Hnos.','Argentina'],['Linjetek AB','Sweden'],['Narmada Pesticides Ltd','India'],
            ['Norcross Telephone & Signal','USA'],['Saebyeok Precision Industries','South Korea'],
            ['Société Lorraine de Transmissions','France'],['Telsonda S.p.A.','Italy'],
            ['Threadgold Merchant Bank','UK'],['Vestlandet Boreselskap A/S','Norway'],
            ['Westmark Longlines','USA'],['Zirok Corp.','Brazil / Colombia']],
      links:['case'],
      board:{t:'list', x:50, y:696, w:450, h:198, r:-.6}},

    source: {title:'your source', head:'A little bit more about your source', lote:1, group:'·',
      body:['This whole website was made to avoid these fucking weirdo cults and companies trying to silence this gross reality. More people should know about this. And somehow it feels equally satisfying and horrendous to learn the thin nature our science and knowledge is balanced upon. I am not suicidal. I am carefully medicated.'],
      board:{t:'slip', x:504, y:766, w:196, h:56, r:2.2}}
  }
};
