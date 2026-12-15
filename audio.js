// Звук и микрофон: клик, аккорд, бой, высота голоса (YIN), проверка аккорда. Зависит от chord.js.
(function(root){
  var ac=null,an=null,an2=null,vbuf=null,vstream=null,muted=false;
  function ctx(){if(!ac){var A=root.AudioContext||root.webkitAudioContext;ac=new A()}if(ac.state==='suspended')ac.resume();return ac}
  function click(t,lvl){if(muted)return;var c=ctx(),o=c.createOscillator(),g=c.createGain();o.frequency.value=lvl===2?1200:lvl===1?800:500;
    g.gain.setValueAtTime(lvl===0?.12:.4,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+.06)}
  function ding(){var c=ctx(),t=c.currentTime;[0,.18].forEach(function(d){var o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.value=880+d*600;
    g.gain.setValueAtTime(.0001,t+d);g.gain.exponentialRampToValueAtTime(.3,t+d+.02);g.gain.exponentialRampToValueAtTime(.001,t+d+.5);o.connect(g);g.connect(c.destination);o.start(t+d);o.stop(t+d+.55)})}
  function playSig(sig,t,gain){var c=ctx(),b=c.createBuffer(1,sig.length,c.sampleRate);b.getChannelData(0).set(sig);
    var s=c.createBufferSource(),g=c.createGain();g.gain.value=gain||1;s.buffer=b;s.connect(g);g.connect(c.destination);s.start(t)}
  function hearChord(n){var c=ctx();playSig(Chord.chordSignal(c.sampleRate,n,'down',1.8),c.currentTime+0.05)}
  function hearPattern(n,pat,bpm){
    var c=ctx(),cells=pat.c,e=60/bpm/2,t0=c.currentTime+0.1;
    if(pat.riff){var oi={G:0,C:1,E:2,A:3};for(var rb=0;rb<2;rb++)cells.forEach(function(x,i){if(!x)return;var f=Chord.OPEN[oi[x[0]]]*Math.pow(2,(+x.slice(1))/12);playSig(Chord.pluck(c.sampleRate,f,1.0,oi[x[0]]+7).map(function(v){return v*0.5}),t0+(rb*8+i)*e,1)});return}
    if(pat.pick){var sig={};'GCEA'.split('').forEach(function(ch,si){sig[ch]=Chord.stringSignal(c.sampleRate,n,si,1.2)});
      for(var b=0;b<2;b++)cells.forEach(function(x,i){if(sig[x])playSig(sig[x],t0+(b*8+i)*e,1)});return}
    var dn=Chord.chordSignal(c.sampleRate,n,'down',1.4),up=Chord.chordSignal(c.sampleRate,n,'up',1.0);
    for(var k=0;k<2;k++)cells.forEach(function(x,i){var t=t0+(k*8+i)*e;if(x==='↓')playSig(dn,t,1);else if(x==='↑')playSig(up,t,.6);else if(x==='✕')click(t,1)});
  }
  function tone(hz){var c=ctx(),o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type='triangle';o.frequency.value=hz;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.4,t+.05);g.gain.exponentialRampToValueAtTime(.001,t+1.5);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+1.6)}
  function yin(b,sr){
    var N=b.length>>1,thr=0.12,d=new Float32Array(N),t,i;
    for(t=1;t<N;t++){var s=0;for(i=0;i<N;i++){var x=b[i]-b[i+t];s+=x*x}d[t]=s}
    var sum=0;d[0]=1;for(t=1;t<N;t++){sum+=d[t];d[t]=d[t]*t/sum}
    var lo=Math.floor(sr/700),hi=Math.floor(sr/60);t=lo;
    for(;t<hi;t++){if(d[t]<thr){while(t+1<hi&&d[t+1]<d[t])t++;break}}
    if(t>=hi||d[t]>=thr)return -1;
    var a=d[t-1],c=d[t+1],bb=d[t],den=2*(a-2*bb+c);return sr/(t+(den?(a-c)/den:0));
  }
  async function micOn(){
    if(an)return true;
    try{
      vstream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      var c=ctx(),src=c.createMediaStreamSource(vstream);an=c.createAnalyser();an.fftSize=4096;vbuf=new Float32Array(an.fftSize);src.connect(an);
      an2=c.createAnalyser();an2.fftSize=16384;an2.smoothingTimeConstant=0;src.connect(an2);return true;
    }catch(e){return false}
  }
  function readF(){if(!an)return -1;an.getFloatTimeDomainData(vbuf);var r=0;for(var i=0;i<vbuf.length;i++)r+=vbuf[i]*vbuf[i];r=Math.sqrt(r/vbuf.length);return r>0.01?yin(vbuf,ac.sampleRate):-1}
  // проверка аккорда: 3 секунды копим спектр; возвращает {ok,text}
  async function checkChord(want,say){
    muted=true;
    try{
      say('Подготовьте пальцы. Через секунду сыграйте '+want+' 2–3 раза и дайте звучать.');
      if(!(await micOn()))return 'Нет доступа к микрофону.';
      await new Promise(function(r){setTimeout(r,1000)});say('Слушаю…');
      var sr=ac.sampleRate,N=an2.fftSize,fb=new Float32Array(N/2),acc=new Array(12).fill(0),frames=0,t0=performance.now();
      while(performance.now()-t0<3000){
        await new Promise(function(r){setTimeout(r,80)});
        an.getFloatTimeDomainData(vbuf);var r=0;for(var i=0;i<vbuf.length;i++)r+=vbuf[i]*vbuf[i];if(Math.sqrt(r/vbuf.length)<0.01)continue;
        an2.getFloatFrequencyData(fb);var mag=Array.from(fb,function(db){return Math.pow(10,db/20)});
        Chord.chroma(mag,sr,N).forEach(function(v,j){acc[j]+=v});frames++;
      }
      if(!frames)return 'Не слышу звука. Подвиньте телефон ближе к укулеле или играйте громче.';
      var res=Chord.classify(acc),b=res[0],w=res.find(function(x){return x.name===want});
      if(!w)return 'Для этого аккорда проверка не работает. Сравните на слух с кнопкой «Послушать».';
      var margin=b.score-(res[1]?res[1].score:0);
      if(b.name===want&&b.score>=0.7)return margin>=0.06?'Слышу аккорд '+want+' ✓ Хорошо.':'Похоже на '+want+', но уверенности нет. Сравните на слух с кнопкой «Послушать».';
      return 'Больше похоже на '+b.name+'. Проверьте, что все 4 струны звучат без дребезга и пальцы стоят как на схеме.';
    }finally{muted=false}
  }
  var api={ctx:ctx,click:click,ding:ding,playSig:playSig,hearChord:hearChord,hearPattern:hearPattern,tone:tone,micOn:micOn,readF:readF,checkChord:checkChord,
    stream:function(){return vstream},rate:function(){return ac?ac.sampleRate:44100}};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Audio2=api;
})(typeof self!=='undefined'?self:this);
