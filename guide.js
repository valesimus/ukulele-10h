// Экран-гид: один шаг на экране, кнопка «Далее», «Назад», «Меню». Данные шагов: course.js, звук: audio.js.
(function(){
const $=id=>document.getElementById(id);
const A=Audio2,C=Course,FAST=/[?&]fast=1/.test(location.search);
const TGW=(window.Telegram&&Telegram.WebApp&&Telegram.WebApp.initData)?Telegram.WebApp:null;
try{if(window.Telegram&&Telegram.WebApp){Telegram.WebApp.ready();Telegram.WebApp.expand()}}catch(e){}
const CS=(TGW&&TGW.CloudStorage&&TGW.isVersionAtLeast&&TGW.isVersionAtLeast('6.9'))?TGW.CloudStorage:null;
const CH={C:[0,0,0,3],Am:[2,0,0,0],F:[2,0,1,0],G6:[0,2,0,2],Am7:[0,0,0,0],Cmaj7:[0,0,0,2]};
const RU={C:'до',D:'ре',E:'ми',F:'фа',G:'соль',A:'ля',B:'си'},NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const nm=m=>{const n=NAMES[((m%12)+12)%12];return n+(Math.floor(m/12)-1)+(RU[n]?' · '+RU[n]:'')};
const hzOf=m=>440*Math.pow(2,(m-69)/12);
const {steps,total}=C.build();
let S={i:0,off:0,snd:true};
try{const r=localStorage.getItem('g1');if(r)S=Object.assign(S,JSON.parse(r))}catch(e){}
S.i=Math.min(S.i,steps.length-1);
let csT=0,detour=null;
function save(){try{localStorage.setItem('g1',JSON.stringify(S))}catch(e){}const n=Date.now();if(CS&&n-csT>3000){csT=n;try{CS.setItem('g1',JSON.stringify(S))}catch(e){}}}
if(CS){try{CS.getItem('g1',(err,v)=>{if(err||!v)return;try{const r=JSON.parse(v);if(r.i>S.i&&S.i===0){S=Object.assign(S,r);render()}}catch(e){}})}catch(e){}}
let wl=null;
async function wake(){try{if(navigator.wakeLock&&!wl){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null})}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')wake()});

function shape(n,scale){
  const f=CH[n],w=84*scale,h=104*scale;let s=`<svg width="${w}" height="${h}" viewBox="0 0 84 104">`;
  s+=`<text x="42" y="14" text-anchor="middle" font-size="15" fill="currentColor" font-weight="700">${n}</text>`;
  for(let i=0;i<4;i++)s+=`<line x1="${14+i*18}" y1="24" x2="${14+i*18}" y2="94" stroke="currentColor" opacity=".6"/>`;
  for(let j=0;j<=4;j++)s+=`<line x1="14" y1="${24+j*17.5}" x2="68" y2="${24+j*17.5}" stroke="currentColor" opacity="${j?'.3':'.9'}" stroke-width="${j?1:3}"/>`;
  f.forEach((fr,i)=>{if(fr===0)s+=`<circle cx="${14+i*18}" cy="20" r="3" fill="none" stroke="currentColor"/>`;else s+=`<circle cx="${14+i*18}" cy="${24+(fr-.5)*17.5}" r="6" fill="var(--acc)"/>`});
  return s+'</svg>';
}
const pause=()=>'<div style="font-size:30px;font-weight:700;padding:40px 10px">ПАУЗА</div>';
const gridHtml=pat=>'<div class="grid">'+pat.c.map((c,i)=>`<div id="g${i}">${c||'·'}<small>${['1','и','2','и','3','и','4','и'][i]}</small></div>`).join('')+'</div>';
const pl=n=>{const a=n%100,b=n%10;return a>10&&a<15?'тактов':b===1?'такт':b>1&&b<5?'такта':'тактов'};
const fmtT=s=>{s=Math.max(0,Math.round(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const hm=sec=>{const m=Math.round(sec/60);return m>=60?Math.floor(m/60)+' ч '+(m%60)+' мин':m+' мин'};

/* ---------- состояние шага ---------- */
let R={st:'ready',timer:null,k:0,q:[],nextT:0,left:0,paused:false,hits:0,tgt:null,hold:0,lastT:0,mr:null,chunks:[],tf:0};
function stopAll(){R.ord=null;clearInterval(R.timer);R.timer=null;if(R.mr&&R.mr.state==='recording')R.mr.stop();R.st='ready';R.paused=false}
const cur=()=>steps[S.i];
const bpmOf=s=>Math.max(30,s.bpm+S.off);
const chordAt=(s,bar)=>R.ord?R.ord[bar]:s.seq[Math.floor(bar/s.per)%s.seq.length];
function mkOrder(s){const o=[s.seq[0]];for(let i=1;i<=s.bars;i++){let c;do{c=s.seq[Math.floor(Math.random()*s.seq.length)]}while(c===o[i-1]&&s.seq.length>1);o.push(c)}return o}

function render(){
  stopAll();const s=cur();
  $('h').textContent=s.h;$('p').textContent=s.p||'';
  $('warn').classList.toggle('hid',!s.warn);$('warn').textContent=s.warn?'Частая ошибка. '+s.warn.replace(/^Частая ошибка:\s*/,''):'';
  $('tip').classList.toggle('hid',!s.tip);$('tip').textContent=s.tip?'Лайфхак. '+s.tip:'';
  $('cnt').innerHTML='';$('recs').innerHTML='';
  let vis='',links=[];
  if(s.k==='chord'){vis=`<div class="shapes">${shape(s.c,1.7)}</div>`;links=[['▶ Послушать',()=>A.hearChord(s.c)],['🎤 Проверить аккорд',()=>doCheck(s.c)]]}
  else if(s.k==='drill'){
    const pat=C.PAT[s.pat],c0=s.seq[0],c1=s.seq[1%s.seq.length];
    vis=`<div class="shapes"><div id="curS">${c0?shape(c0,1.5):pause()}</div><div id="nxtS" style="opacity:.55">${s.seq.length>1&&c1?shape(c1,.9):''}</div></div>`+gridHtml(pat);
    $('cnt').innerHTML=`<div class="sub" id="cntT">${s.bars} ${pl(s.bars)}, темп ${bpmOf(s)}, около ${Math.max(1,Math.round(s.bars*4*60/bpmOf(s)/60))} мин. Нажмите «Начать».</div>`;
    links=[['▶ Услышать бой',()=>A.hearPattern(c0||'Am',pat,bpmOf(s))]];
  }
  else if(s.k==='info'){
    if(s.chords)vis=`<div class="shapes">${s.chords.map(c=>shape(c,.9)).join('')}</div>`;
    if(s.pat){vis=gridHtml(C.PAT[s.pat]);links=[['▶ Услышать',()=>A.hearPattern('Am',C.PAT[s.pat],60)]]}
  }
  else if(s.k==='timer'){$('cnt').innerHTML=`<div class="big" id="tm">${fmtT(s.sec)}</div>`}
  else if(s.k==='notes'){
    vis=`<div class="big" id="tgt">—</div><div class="sub" id="tgtHz">&nbsp;</div><div class="meter"><div class="z"></div><div class="needle" id="needle"></div></div><div class="hold"><div id="hold"></div></div><div class="sub" id="live" style="margin-top:6px">Нажмите «Начать»: приложению нужен микрофон.</div><div class="sub" id="hits"></div>`;
    links=[['▶ Услышать ноту',()=>{if(R.tgt!==null)A.tone(hzOf(R.tgt))}],['Пропустить',()=>go(1)]];
  }
  else if(s.k==='task'){if(s.rec)links=[['● Записать',toggleRec]]}
  else if(s.k==='tune'){
    vis=`<div class="row">${[['G',392],['C',261.63],['E',329.63],['A',440]].map(x=>`<button class="sec ts" data-f="${x[1]}" data-n="${x[0]}">${x[0]}</button>`).join('')}</div><div class="big" id="tname" style="font-size:34px;margin-top:10px">—</div><div class="meter"><div class="z" style="left:45%;width:10%"></div><div class="needle" id="tneedle"></div></div><div class="sub" id="tlive">Нажмите на струну и дёрните её.</div>`;
  }
  $('vis').innerHTML=vis;
  if(s.k==='tune')document.querySelectorAll('.ts').forEach(b=>b.onclick=()=>tuneString(+b.dataset.f,b.dataset.n));
  if(s.k==='timer'&&!s.rest)links=[['Пропустить',()=>go(1)]];
  setLinks(links);
  const needStart=['drill','timer','notes'].includes(s.k);
  $('next').disabled=false;$('next').textContent=needStart?'Начать':(S.i===steps.length-1?'Готово':'Далее');
  const st=C.STG[s.stage];
  $('stageL').textContent='Этап '+(s.stage+1)+' из '+C.STG.length+': '+st.n;
  let rest=0;for(let j=S.i+1;j<steps.length;j++)rest+=steps[j].est;
  $('left').textContent='Осталось ~'+hm(rest);
  $('pb').style.width=(100*(1-rest/total))+'%';
  $('back').disabled=!detour&&S.i===0;
  save();
}
function setLinks(l){const el=$('links');el.innerHTML='';l.forEach(x=>{const a=document.createElement('a');a.textContent=x[0];a.onclick=x[1];el.appendChild(a)})}
function go(d){
  if(detour&&d>0&&cur().k==='tune'){const r=detour;detour=null;S.i=r;render();return}
  S.i=Math.max(0,Math.min(steps.length-1,S.i+d));render();window.scrollTo(0,0);
}

/* ---------- повтор с метрономом ---------- */
function drillStart(){
  const s=cur(),c=A.ctx();wake();R.ord=s.shuf?mkOrder(s):null;R.st='run';R.k=0;R.q=[];R.nextT=c.currentTime+.4;R.paused=false;
  $('next').disabled=true;$('next').textContent='Играйте…';
  setLinks([['▶ Услышать бой',()=>A.hearPattern(s.seq[0]||'Am',C.PAT[s.pat],bpmOf(s))],['Пауза',drillPause]]);
  clearInterval(R.timer);R.timer=setInterval(drillPump,25);drillPump();
}
function drillPause(){
  const s=cur();
  if(R.paused){R.paused=false;const c=A.ctx();R.k=Math.floor(R.k/8)*8;R.q=[];R.nextT=c.currentTime+.4;R.timer=setInterval(drillPump,25);
    setLinks([['▶ Услышать бой',()=>A.hearPattern(s.seq[0]||'Am',C.PAT[s.pat],bpmOf(s))],['Пауза',drillPause]])}
  else{R.paused=true;clearInterval(R.timer);R.timer=null;setLinks([['Продолжить',drillPause]])}
}
function drillPump(){
  const s=cur(),c=A.ctx(),e=60/bpmOf(s)/2/(FAST?400:1),end=s.bars*8;
  while(R.nextT<c.currentTime+.15&&R.k<end){
    const x=R.k%8;if(S.snd&&chordAt(s,Math.floor(R.k/8))!==null)A.click(R.nextT,x===0?2:x%2===0?1:0);else if(S.snd&&x%2===0)A.click(R.nextT,0);
    R.q.push([R.nextT,x,R.k]);R.nextT+=e;R.k++;
  }
  while(R.q.length&&R.q[0][0]<=c.currentTime){
    const [,x,k]=R.q.shift(),bar=Math.floor(k/8);
    for(let i=0;i<8;i++){const g=$('g'+i);if(g)g.classList.toggle('on',i===x)}
    if(x===0){
      const a=chordAt(s,bar),b=chordAt(s,bar+1);
      $('curS').innerHTML=a?shape(a,1.5):pause();$('nxtS').innerHTML=(s.seq.length>1&&b)?shape(b,.9):'';
      const t=$('cntT');if(t)t.textContent='Такт '+(bar+1)+' из '+s.bars;
    }
  }
  if(R.k>=end&&!R.q.length)drillDone();
}
function drillDone(){
  clearInterval(R.timer);R.timer=null;R.st='done';A.ding();
  for(let i=0;i<8;i++){const g=$('g'+i);if(g)g.classList.remove('on')}
  const t=$('cntT');if(t)t.textContent='Готово! Хорошо поработали.';
  $('next').disabled=false;$('next').textContent='Далее';
  const s=cur();setLinks([['↻ Ещё раз',()=>{render();drillStart()}]]);
}

/* ---------- таймер ---------- */
function timerStart(){
  const s=cur();wake();A.ctx();R.st='run';R.left=FAST?0.3:s.sec;$('next').disabled=true;$('next').textContent=s.rest?'Отдыхайте…':'Идёт…';
  const t0=performance.now(),d=R.left;
  R.timer=setInterval(()=>{const l=d-(performance.now()-t0)/1000;$('tm').textContent=fmtT(l);
    if(l<=0){clearInterval(R.timer);R.timer=null;R.st='done';A.ding();$('next').disabled=false;$('next').textContent='Далее';$('tm').textContent='00:00'}},200);
}

/* ---------- ноты голосом ---------- */
function nextTarget(){const n=cur().notes;let t;do{t=n[Math.floor(Math.random()*n.length)]}while(t===R.tgt&&n.length>1);R.tgt=t;R.hold=0;$('tgt').textContent=nm(t);$('tgtHz').textContent=hzOf(t).toFixed(1)+' Гц';$('hold').style.width='0%'}
async function notesStart(){
  const s=cur();
  if(!(await A.micOn())){$('live').textContent='Нет доступа к микрофону. Нажмите «Пропустить» или разрешите микрофон в настройках.';return}
  wake();R.st='run';R.hits=0;$('hits').textContent='Попаданий: 0 из '+s.hits;$('next').disabled=true;$('next').textContent='Пойте…';
  nextTarget();R.lastT=performance.now();
  R.timer=setInterval(()=>{
    const f=A.readF(),now=performance.now(),dt=Math.min(100,now-R.lastT);R.lastT=now;
    if(f>0){
      const m=69+12*Math.log2(f/440),cents=(m-R.tgt)*100;
      $('live').textContent=nm(Math.round(m))+' · '+(cents>=0?'+':'')+cents.toFixed(0);
      $('needle').style.left=(50+Math.max(-50,Math.min(50,cents/2)))+'%';
      if(Math.abs(cents)<35)R.hold+=dt;else R.hold=Math.max(0,R.hold-dt);
      if(R.hold>=1000){R.hits++;$('hits').textContent='Попаданий: '+R.hits+' из '+s.hits;
        if(R.hits>=s.hits){clearInterval(R.timer);R.timer=null;R.st='done';A.ding();$('live').textContent='Готово!';$('next').disabled=false;$('next').textContent='Далее';return}
        nextTarget()}
    }else{R.hold=Math.max(0,R.hold-dt);$('live').textContent='—'}
    $('hold').style.width=Math.min(100,R.hold/10)+'%';
  },16);
}

/* ---------- тюнер, проверка аккорда, запись ---------- */
async function tuneString(f,n){
  R.tf=f;$('tname').textContent=n+' · '+f.toFixed(1)+' Гц';
  if(!(await A.micOn())){$('tlive').textContent='Нет доступа к микрофону.';return}
  clearInterval(R.timer);R.timer=setInterval(()=>{const x=A.readF();if(x>0){const c=1200*Math.log2(x/R.tf);
    if(Math.abs(c)>600){$('tlive').textContent='Другая струна ('+x.toFixed(0)+' Гц)';return}
    $('tneedle').style.left=(50+Math.max(-50,Math.min(50,c)))+'%';
    $('tlive').textContent=Math.abs(c)<6?'Настроена ✓':(c<0?'Низко, подтяните колок':'Высоко, ослабьте')}},60);
}
async function doCheck(want){
  const say=t=>{$('cnt').innerHTML=`<div class="box tip">${t}</div>`};
  say(await A.checkChord(want,say));
}
function toggleRec(){
  if(R.mr&&R.mr.state==='recording'){R.mr.stop();return}
  (async()=>{try{
    const st=A.stream()||await navigator.mediaDevices.getUserMedia({audio:true});
    R.mr=new MediaRecorder(st);R.chunks=[];R.mr.ondataavailable=e=>R.chunks.push(e.data);
    R.mr.onstop=()=>{const a=document.createElement('audio');a.controls=true;a.src=URL.createObjectURL(new Blob(R.chunks,{type:R.mr.mimeType}));$('recs').prepend(a);setLinks([['● Записать ещё',toggleRec]])};
    R.mr.start();setLinks([['■ Стоп',toggleRec]]);
  }catch(e){setLinks([['Запись недоступна: разрешите микрофон',()=>{}]])}})();
}

/* ---------- кнопки ---------- */
$('next').onclick=()=>{
  const s=cur();
  if(s.k==='drill'&&R.st==='ready')return drillStart();
  if(s.k==='timer'&&R.st==='ready')return timerStart();
  if(s.k==='notes'&&R.st==='ready')return notesStart();
  go(1);
};
$('back').onclick=()=>{if(detour){const r=detour;detour=null;S.i=r;render();return}go(-1)};

/* ---------- меню ---------- */
const stageStart=si=>Math.max(0,steps.findIndex(x=>x.h.indexOf('Этап '+(si+1)+' из')===0));
function openMenu(){stopAll();$('menu').classList.remove('hid');$('lessonBox').classList.add('hid');$('stageList').classList.add('hid');
  $('mTempo').textContent='Темп: '+(S.off===0?'стандартный':(S.off>0?'быстрее на '+S.off:'медленнее на '+(-S.off)));
  $('mSnd').textContent='Звук клика: '+(S.snd?'включён':'выключен');$('mNote').textContent='';
}
const closeMenu=()=>{$('menu').classList.add('hid');render()};
$('menuB').onclick=openMenu;$('mClose').onclick=closeMenu;
$('mStage').onclick=()=>{const l=$('stageList');l.classList.toggle('hid');l.innerHTML=C.STG.map((g,i)=>`<button class="sec" data-s="${i}">${i+1}. ${g.n}</button>`).join('');
  l.querySelectorAll('button').forEach(b=>b.onclick=()=>{S.i=stageStart(+b.dataset.s);$('menu').classList.add('hid');render()})};
$('mRestart').onclick=()=>{S.i=stageStart(cur().stage);$('menu').classList.add('hid');render()};
$('mTune').onclick=()=>{const ti=steps.findIndex(x=>x.k==='tune');detour=S.i;S.i=ti;$('menu').classList.add('hid');render()};
$('mTempo').onclick=()=>{S.off=S.off>=10?-10:S.off+5;save();openMenu()};
$('mSnd').onclick=()=>{S.snd=!S.snd;save();openMenu()};
$('mHome').onclick=()=>{
  if(TGW&&typeof TGW.addToHomeScreen==='function'&&TGW.isVersionAtLeast&&TGW.isVersionAtLeast('8.0')){try{TGW.addToHomeScreen();return}catch(e){}}
  $('mNote').textContent='Откройте адрес тренажёра в Safari (не в Telegram): Поделиться → На экран Домой. Из Telegram надёжнее открывать через кнопку в чате с ботом.';
};
$('mFree').onclick=()=>{location.href='free.html'};
$('mReset').onclick=()=>{if(!confirm('Стереть весь прогресс и начать с нуля?'))return;S={i:0,off:0,snd:true};save();$('menu').classList.add('hid');render()};
const LESSONS=[
 ['Как не уставать','1) Нажал — сыграл — отпустил: между аккордами снимайте давление. 2) Слушайте звук, а не пальцы. 3) Мысленная репетиция (закрыть глаза и «поставить» аккорды) почти так же полезна, как обычная, но не грузит пальцы. 4) Первые дни кончики пальцев болят, мозоли обычно появляются за 3–4 недели: это ориентир из руководств, а не медицинская норма. 5) Струны низкого натяжения и невысокая высота струн над грифом уменьшают нужное давление. 6) Боль в суставе или запястье, онемение — стоп.'],
 ['Как учиться быстрее','Короткие блоки с перерывами, смешивание навыков (аккорды, бой, пение в одном занятии), аккорды в случайном порядке, мысленная репетиция, запись себя и план «если — то». Это общие принципы из исследований по моторному обучению и мотивации: сила эффекта у начинающих музыкантов изучена слабо.'],
 ['Как читать схему','Четыре вертикальные линии: струны G, C, E, A слева направо. Горизонтали: лады (промежутки между металлическими планками, первый ближе к головке). Точка — куда поставить палец. Кружок сверху — струна открыта.'],
 ['Если плохо звучит','Дребезжит: палец далеко от планки лада или слабо прижат. Глухо: палец касается соседней струны, приподнимите сустав. Больно кончикам пальцев: нормально первые дни, делайте перерывы. Больно в суставах или запястье: остановитесь.'],
 ['Берегите пальцы','Давите минимально, ставьте палец сразу за планкой. Жжение, острая боль, онемение — повод остановиться. Чередуйте аккорды, ритм и пение; перерывы по таймеру обязательны.'],
 ['Инструмент','При покупке концертной укулеле попросите проверить высоту струн над грифом (action). Слишком высокие струны заставляют давить сильнее. Берите струны обычного натяжения.'],
 ['Почему форма песни такая','Опора из ресёрча: знакомая форма и одно отличие, хук в первые секунды, простые слова и повтор. Это тренды по большим выборкам, а не гарантия.'],
 ['Чек-лист записи','Укулеле настроена. Телефон на расстоянии вытянутой руки, тихая комната. Три дубля подряд. Выберите дубль, где лучше хук. Вырежьте 15 секунд припева. Покажите знакомому: он напоёт хук через час?']
];
const SOURCES=[['Чередование и блоки в обучении музыке (Carter, Grahn 2016)','https://pmc.ncbi.nlm.nih.gov/articles/PMC4989027'],['Мысленная и обычная практика у музыкантов','https://pmc.ncbi.nlm.nih.gov/articles/PMC3747442'],['Внешний фокус внимания и музыкальное исполнение (Mornell, Wulf 2018)','https://oasis.library.unlv.edu/kns_fac_articles/224'],['Сон и закрепление двигательных навыков, музыканты','https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4966959/'],['Мелодические особенности запоминающихся мелодий (Jakubowski 2016)','https://www.apa.org/news/press/releases/2016/11/earworms'],['Планы «если — то»: мета-обзор (Gollwitzer, Sheeran 2006)','https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions'],['Ограничения и творчество (Haught-Tromp 2016)','https://www.rider.edu/sites/default/files/docs/tromp_haught-tromp_PACA_2016.pdf'],['Боль в пальцах у новичков, струны и высота струн (руководство)','https://www.fretexpert.com/stop-fingers-hurting-ukulele']];
const VIDEOS=[['Как держать укулеле (199 тыс.)','https://www.youtube.com/watch?v=g_7u1hKCzko'],['Как играть боем (3,5 мин)','https://www.youtube.com/watch?v=Jw4BJOcxqK8'],['Лучший бой для начинающих','https://www.youtube.com/watch?v=gG9DM9hSXyg'],['Строй, аккорды и бой (9,5 мин)','https://www.youtube.com/watch?v=z57W_E2DEdo']];
$('mLessons').onclick=()=>{const b=$('lessonBox');b.classList.toggle('hid');
  b.innerHTML=LESSONS.map(l=>`<div class="card" style="margin-top:10px"><b>${l[0]}</b><p style="margin-top:6px">${l[1]}</p></div>`).join('')+'<p class="sub" style="margin-top:10px">Видео (выбраны по названию, я их целиком не смотрел):</p>'+VIDEOS.map(v=>`<div><a href="${v[1]}" target="_blank" rel="noopener">${v[0]}</a></div>`).join('')+'<p class="sub" style="margin-top:10px">Откуда советы (сила доказательств у начинающих разная, часть данных из спорта и общей психологии):</p>'+SOURCES.map(v=>`<div style="margin-bottom:4px"><a href="${v[1]}" target="_blank" rel="noopener">${v[0]}</a></div>`).join('')};
window.__guide={steps,render,go,S:()=>S,R:()=>R};
render();
})();
