// Runs inside the original website's CV, motivation-letter and dossier-analysis tools. The stored
// tool pages are never edited: this script is appended when a tool opens and connects the tool's
// own "Assistance IA" step to Headaway's AI, instead of asking the student to copy a prompt into
// another assistant. It must not contain a closing script tag or a backtick.
export const TOOL_AI_SCRIPT = String.raw`
(function(){
var ask=parent.__hwAi;if(!ask)return;
var el=function(id){return document.getElementById(id)};
var FAIL='L’IA n’a pas pu répondre. Vérifie ta connexion et réessaie.';
var WAIT='L’IA travaille… cela peut prendre une minute.';
var kind=el('cvlang')?'cv':el('llang')?'letter':el('cats')?'analyse':'';
var busy=false;
function run(button,status,prompt,live,done){
  if(busy||!prompt)return;
  busy=true;button.disabled=true;status.textContent=WAIT;
  ask(kind,prompt,live).then(function(text){done(String(text||'').trim())}).catch(function(){status.textContent=FAIL}).then(function(){busy=false;button.disabled=false});
}
if(kind==='cv'||kind==='letter'){
  var box=document.querySelector('details.hw-note'),status=el('aidStatus');if(!box||!status)return;
  if(kind==='cv'){
    var europassStyle=document.createElement('style');
    europassStyle.textContent='#sheet{box-sizing:border-box;padding:0;min-height:297mm;font:10pt/1.2 Arial;color:#555}#sheet .cv-h{position:relative;display:block;background:#064f7e;color:white;padding:16mm 5mm 7mm;border:0;margin:0}#sheet .cv-h h1{color:white;font-size:18pt;letter-spacing:0;margin:0 0 3mm}#sheet .cv-h .t{display:none}#sheet .cv-h img{position:absolute;right:5mm;top:17mm;width:20mm;height:25mm}#sheet .cv-contact{border-top:1px solid #539ec3;padding-top:3mm;font-size:9pt;line-height:1.7;color:white;padding-right:0}#sheet .cv-h:has(img) .cv-contact{padding-right:24mm}#sheet .cv-contact span{display:inline}#sheet .cv-contact span+span:before{content:none}#sheet .europass{position:absolute;top:4mm;right:5mm;display:flex;align-items:center;gap:3mm;color:white;font-size:23pt;letter-spacing:-1px}#sheet .eu-flag{width:16mm;height:10mm;border:1px solid white;position:relative}#sheet .eu-flag i{position:absolute;font-style:normal;font-size:5pt;line-height:1;transform:translate(-50%,-50%)}#sheet .cv-s{margin:4mm 5mm 0 10mm;position:relative}#sheet .cv-s:before{content:"";position:absolute;left:-5mm;top:1.7mm;width:2mm;height:2mm;background:#529fc4;border-radius:50%}#sheet .cv-s h2{font-size:11pt;letter-spacing:0;color:#111;border-bottom:1px solid #529fc4;padding-bottom:1mm;margin:0 0 3mm}#sheet .cv-r{display:flex;flex-direction:column;gap:1mm;margin:0 0 4mm;break-inside:avoid}#sheet .cv-r .p{font-size:9pt;color:#666;order:2}#sheet .cv-r>div:last-child{order:1}#sheet .cv-r .o{display:inline;color:#555}#sheet .cv-r ul{border-top:1px solid #94bdd4;padding:2mm 0 0;margin:2mm 0 0;list-style:none}#sheet .cv-r li:before{content:"– "}#sheet .cv-prof{color:#222;margin:0}#sheet .cv-sign{display:none}@media print{@page{size:A4;margin:0}#sheet{padding:0!important}}';
    document.head.appendChild(europassStyle);
    var originalRender=render;
    render=function(j){
      originalRender(j);
      var sheet=el('sheet'),header=sheet.querySelector('.cv-h'),personal=sheet.querySelector('.cv-s'),profile=header.querySelector('.cv-prof');
      var mark=document.createElement('div');mark.className='europass';mark.setAttribute('contenteditable','false');
      var flag=document.createElement('span');flag.className='eu-flag';
      for(var i=0;i<12;i++){var star=document.createElement('i'),a=i*Math.PI/6;star.textContent='★';star.style.left=(50+27*Math.sin(a))+'%';star.style.top=(50-35*Math.cos(a))+'%';flag.appendChild(star)}
      mark.appendChild(flag);mark.appendChild(document.createTextNode('europass'));header.appendChild(mark);
      var contact=document.createElement('div');contact.className='cv-contact';
      personal.querySelectorAll('.cv-r').forEach(function(row){var item=document.createElement('span'),label=document.createElement('b');label.textContent=row.children[0].textContent+': ';item.appendChild(label);item.appendChild(document.createTextNode(row.children[1].textContent));if(contact.childNodes.length)contact.appendChild(document.createTextNode(' | '));contact.appendChild(item)});
      header.appendChild(contact);personal.remove();
      var experience=Array.from(sheet.querySelectorAll('.cv-s')).find(function(s){return /experience|expérience|beruf|work/i.test(s.querySelector('h2').textContent)});
      if(experience)header.after(experience);
      sheet.querySelectorAll('.cv-r').forEach(function(row){
        var body=row.children[1],label=row.children[0];
        if(body.querySelector('b')){
          row.classList.add('eu-entry');var org=body.querySelector('.o');if(org)org.before(document.createTextNode(' – '));
          var period=document.createElement('span');period.className='eu-period';period.textContent=' – '+label.textContent;
          var ul=body.querySelector('ul');if(ul)ul.before(period);else body.appendChild(period);
        }else row.classList.add('eu-list');
      });
      var rowStyle=document.createElement('style');rowStyle.textContent='#sheet .eu-entry>.p{display:none}#sheet .eu-period{font-size:9pt;color:#666}#sheet .eu-list{display:block;margin-bottom:2mm}#sheet .eu-list>div{display:inline}#sheet .eu-list>.p:after{content:" · "}';document.head.appendChild(rowStyle);
      if(profile){var section=document.createElement('div');section.className='cv-s';var title=document.createElement('h2');title.textContent=({de:'ÜBER MICH',en:'ABOUT ME',fr:'À PROPOS DE MOI'})[el('cvlang').value]||'ABOUT ME';section.appendChild(title);section.appendChild(profile);header.after(section)}
      fit();
    };
    // The PDF uses the same identity band and full-width sections as the supplied reference.
    cvPDF=function(){
      var d=new MiniPDF.Doc(),blue=[6,79,126],rule=[82,159,196],white=[255,255,255],sh=el('sheet'),header=sh.querySelector('.cv-h');
      var tx=function(n){return (n?n.innerText:'').trim()},y=22;
      var contacts=d.wrap(tx(header.querySelector('.cv-contact')),200,0,9);
      var band=Math.max(43,32+contacts.length*4);
      d.line(0,band/2,210,band/2,{w:band,c:blue});
      d.text(163,12,'europass',{sz:23,c:white});
      d.line(144,5,160,5,{w:.25,c:white});d.line(144,5,144,15,{w:.25,c:white});d.line(160,5,160,15,{w:.25,c:white});d.line(144,15,160,15,{w:.25,c:white});
      for(var i=0;i<12;i++){var a=i*Math.PI/6;d.text(151.4+3*Math.sin(a),10.6-3*Math.cos(a),'*',{sz:5,c:white})}
      d.text(5,y,tx(header.querySelector('h1')),{sz:18,f:1,c:white});
      d.line(5,26,205,26,{w:.25,c:rule});y=32;
      contacts.forEach(function(t){d.text(5,y,t,{sz:9,c:white});y+=4});
      var img=header.querySelector('img');if(img&&img.src.startsWith('data:image/jpeg'))d.image(img.src,182,17,20,25,img.naturalWidth||300,img.naturalHeight||375);
      y=band+7;
      sh.querySelectorAll('.cv-s').forEach(function(s){
        d.text(5,y,'•',{sz:15,c:rule});d.text(10,y,tx(s.querySelector('h2')).toUpperCase(),{sz:11,f:1});y+=1.5;d.line(10,y,205,y,{w:.3,c:rule});y+=5;
        var p=s.querySelector('.cv-prof');if(p)d.wrap(tx(p),195,0,10).forEach(function(t){d.text(10,y,t,{sz:10});y+=4.3});
        s.querySelectorAll('.cv-r').forEach(function(row){
          var label=row.children[0],body=row.children[1];
          if(!body)return;
          var bold=body.querySelector('b'),org=body.querySelector('.o'),lis=body.querySelectorAll('li');
          if(bold){
            var heading=tx(bold)+(org?' – '+tx(org):'')+(tx(label)?' – '+tx(label):'');
            d.wrap(heading,195,1,9.5).forEach(function(t){d.text(10,y,t,{sz:9.5,f:1,c:[85,85,85]});y+=4.2});
          }else d.wrap([tx(label),tx(body)].filter(Boolean).join(' · '),195,0,10).forEach(function(t){d.text(10,y,t,{sz:10,c:[85,85,85]});y+=4.3});
          if(lis.length){y+=1;d.line(10,y,108,y,{w:.25,c:rule});y+=4;lis.forEach(function(li){d.wrap('– '+tx(li),195,0,10).forEach(function(t){d.text(10,y,t,{sz:10,c:[85,85,85]});y+=4.3})})}
          y+=3;
        });y+=4;
      });return d.blob();
    };
  }
  // Keep the original layout commands, but measure all pages before drawing one A4 page.
  // Text, rules and photos scale together; nothing is dropped at a page boundary.
  if(typeof MiniPDF!=='undefined'){
    function onePage(original,args){
      var Base=MiniPDF.Doc,top=kind==='cv'?0:24,bottom=281;
      function Recorded(){this.measure=new Base();this.ops=[];this.offset=0;this.end=top;this.started=false;this.add()}
      Recorded.prototype.width=function(){return this.measure.width.apply(this.measure,arguments)};
      Recorded.prototype.wrap=function(){return this.measure.wrap.apply(this.measure,arguments)};
      Recorded.prototype.add=function(){if(this.started)this.offset=this.end+8-top;this.started=true};
      Recorded.prototype.text=function(x,y,text,options){
        y+=this.offset;this.end=Math.max(this.end,y+((options&&options.sz)||11)*0.353);
        this.ops.push(['text',x,y,text,options||{}]);
      };
      Recorded.prototype.line=function(x,y,x2,y2,options){
        y+=this.offset;y2+=this.offset;this.end=Math.max(this.end,y,y2);
        this.ops.push(['line',x,y,x2,y2,options||{}]);
      };
      Recorded.prototype.image=function(data,x,y,w,h,pw,ph){
        y+=this.offset;this.end=Math.max(this.end,y+h);this.ops.push(['image',data,x,y,w,h,pw,ph]);
      };
      Recorded.prototype.blob=function(){
        var scale=Math.min(1,(bottom-top)/Math.max(1,this.end-top)),d=new Base();
        var X=function(x){return kind==='cv'?x:105+(x-105)*scale},Y=function(y){return top+(y-top)*scale};
        this.ops.forEach(function(o){
          if(o[0]==='text')d.text(X(o[1]),Y(o[2]),o[3],Object.assign({},o[4],{sz:(o[4].sz||11)*scale}));
          if(o[0]==='line')d.line(X(o[1]),Y(o[2]),X(o[3]),Y(o[4]),Object.assign({},o[5],{w:(o[5].w||.3)*scale}));
          if(o[0]==='image')d.image(o[1],X(o[2]),Y(o[3]),o[4]*scale,o[5]*scale,o[6],o[7]);
        });
        return d.blob();
      };
      MiniPDF.Doc=Recorded;
      try{return original.apply(null,args)}finally{MiniPDF.Doc=Base}
    }
    if(kind==='cv'){var originalCvPDF=cvPDF;cvPDF=function(){return onePage(originalCvPDF,arguments)}}
    else{var originalLetterPDF=letterPDF;letterPDF=function(){return onePage(originalLetterPDF,arguments)}}
  }
  var pageNote=document.createElement('p');pageNote.textContent='Format : une seule page A4. Le PDF ajuste le texte sans le couper.';box.appendChild(pageNote);
  var saveStatus=document.createElement('p');saveStatus.id='hwSaveStatus';saveStatus.setAttribute('role','status');
  var saveButton=document.createElement('button');saveButton.type='button';saveButton.textContent='Enregistrer pour l’administrateur';
  box.appendChild(saveButton);box.appendChild(saveStatus);
  function persist(){
    var sheet=el('sheet'),out=el('out');
    var text=kind==='cv'?sheet.innerText:out.value;
    if(!text.trim()){saveStatus.textContent='Rédige le document avant de l’enregistrer.';return Promise.resolve()}
    var html;
    if(kind==='cv'){
      var copy=sheet.cloneNode(true);copy.removeAttribute('contenteditable');copy.style.transform='none';
      html=Array.from(document.querySelectorAll('style')).map(function(s){return s.outerHTML}).join('')+copy.outerHTML;
    }else{
      var pre=document.createElement('pre');pre.style.cssText='white-space:pre-wrap;font:14px/1.35 Arial;padding:32px;color:#19392d;background:white';pre.textContent=text;html=pre.outerHTML;
    }
    saveButton.disabled=true;saveStatus.textContent='Enregistrement…';
    return parent.__hwSaveDocument({kind:kind,html:html,body_text:text}).then(function(){saveStatus.textContent='Enregistré · disponible pour l’administrateur.'}).catch(function(){saveStatus.textContent='Document non enregistré. Clique à nouveau pour réessayer.'}).finally(function(){saveButton.disabled=false});
  }
  saveButton.onclick=persist;
  var editable=kind==='cv'?el('sheet'):el('out');
  editable.addEventListener('input',function(){saveStatus.textContent='Modifications non enregistrées · clique sur Enregistrer pour l’administrateur.'});
  var originalDisplay=displayDraft;
  displayDraft=function(value){originalDisplay(value);persist()};
  ['prepare','promptText','nativeAssist','clip','reply','useReply'].forEach(function(id){var n=el(id);if(n)n.style.display='none'});
  box.open=true;
  box.querySelector('summary').textContent='✨ Rédaction par l’IA Headaway';
  box.querySelector('p').textContent=kind==='cv'
    ?'L’IA rédige et traduit ton CV dans la langue choisie, à partir des champs ci-dessus. Ton nom et tes coordonnées ne lui sont pas envoyés. Elle n’invente rien : ce qui manque reste entre [crochets].'
    :'L’IA rédige ta lettre dans la langue du programme, à partir des champs ci-dessus. Ton nom, ton adresse, ton e-mail et ton téléphone ne lui sont pas envoyés : ils sont ajoutés ici, sur ton appareil.';
  var go=document.createElement('button');go.type='button';go.id='hwAiGo';
  go.textContent=kind==='cv'?'✨ Rédiger mon CV avec l’IA':'✨ Rédiger ma lettre avec l’IA';
  status.before(go);
  var v=function(k){return el(k).value.trim()};
  var fill=function(t){
    var contact=[v('addr'),v('email'),v('tel')].filter(Boolean).join('\n');
    t=t.replace(/\[(Prénom|Vorname|First name)\]/gi,v('fn')).replace(/\[(Nom|Nachname|Name|Last name|Surname)\]/gi,v('ln'));
    if(contact)t=t.replace(/\[(Adresse|Address)\]/i,contact).replace(/\[(Adresse|Address)\]/gi,v('addr'));
    return t;
  };
  go.onclick=function(){
    if(kind==='letter'){
      if(!cur()||!v('fn')||!v('ln')||!(v('why')||v('exp'))){status.textContent='Choisis le programme et complète nom, prénom et motivation ou expérience.';return}
      run(go,status,buildPrompt(),function(t){el('outCard').hidden=false;el('out').value=fill(t)},function(text){
        if(!text)throw Error('empty');
        displayDraft(fill(text));status.textContent='Lettre rédigée par l’IA · relis chaque phrase avant de l’envoyer.';
      });
    }else{
      if(!v('fn')||!v('ln')||!readBlocks('edu').some(function(x){return x.title||x.org})){status.textContent='Indique ton prénom, ton nom et au moins une formation.';return}
      run(go,status,buildPrompt(),null,function(text){
        var j=JSON.parse(text.slice(text.indexOf('{'),text.lastIndexOf('}')+1));
        if(!Array.isArray(j.sections)||!j.sections.length)throw Error('empty');
        displayDraft(j);status.textContent='CV rédigé par l’IA · relis les dates, les langues et les noms avant export.';
      });
    }
  };
}
if(kind==='analyse'){
  var out=el('out');if(!out)return;
  var val=function(k){var n=el(k);return n?n.value.trim():''};
  new MutationObserver(function(){
    var first=out.firstElementChild;if(!first||el('hwAiCard'))return;
    first.insertAdjacentHTML('afterend','<div class="card" id="hwAiCard"><h2>✨ Avis de l’IA sur ton dossier</h2><p class="cs">L’IA lit ce résumé, les premières pistes, tes réponses du formulaire Headaway et le texte lu dans tes documents, qui lui est envoyé pour cette analyse. Estimation indicative : aucune admission garantie.</p><button type="button" class="go" id="hwAiGo">✨ Demander l’analyse IA</button><p id="hwAiStatus" class="cs" role="status"></p><div id="hwAiText" style="white-space:pre-wrap;margin-top:10px"></div></div>');
    var go=el('hwAiGo'),status=el('hwAiStatus'),text=el('hwAiText');
    go.onclick=function(){
      var card=out.firstElementChild,pre=card.querySelector('pre');
      var data={objectif:mode==='M'?'Master':'Bachelor',moyenne_sur_20:val('avg'),credits_ects:val('credits'),allemand:val('de'),certificat_allemand:val('decert'),anglais:val('en'),certificat_anglais:val('encert'),autres_tests:val('tests'),langue_des_etudes:val('pref'),domaines:Array.from(pickCats)};
      var pistes=[].slice.call(document.querySelectorAll('#matches section'),0,8).map(function(s){return s.innerText.replace('Détails et choix →','').trim()});
      var prompt='Profil saisi dans l’outil (JSON) :\n'+JSON.stringify(data,null,1)
        +'\n\nRésumé de la comparaison faite par l’outil :\n'+card.innerText.slice(0,2500)
        +'\n\nTexte lu dans les documents :\n'+(pre?pre.textContent.slice(0,3000):'(aucun document lu)')
        +'\n\nPremières pistes proposées par l’outil :\n'+(pistes.join('\n---\n').slice(0,6000)||'(aucune)');
      run(go,status,prompt,function(t){text.textContent=t},function(t){
        if(!t)throw Error('empty');
        text.textContent=t;status.textContent='Analyse indicative · vérifie toujours les conditions sur la page officielle du programme.';
      });
    };
  }).observe(out,{childList:true});
}
})();`;
