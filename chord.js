// Звук аккордов (струна Карплюса-Стронга) и распознавание аккорда по спектру. См. ../plan-2-days.md
(function(root){
  var OPEN=[392.00,261.63,329.63,440.00]; // G C E A (концертная укулеле, строй GCEA)
  var FRETS={C:[0,0,0,3],Am:[2,0,0,0],F:[2,0,1,0],G:[0,2,3,2],G6:[0,2,0,2],Dm:[2,2,1,0],E7:[1,2,0,2],Am7:[0,0,0,0],C7:[0,0,0,1],Cmaj7:[0,0,0,2]};
  // аккорды, которые проверка по микрофону различает уверенно (Am7 и C7 слишком похожи на Am, C и G6)
  var CORE=['C','Am','F','G6','Dm','E7'];
  var PCS={}; // классы нот: C=0 ... B=11
  Object.keys(FRETS).forEach(function(n){
    PCS[n]=FRETS[n].map(function(f,i){return Math.round(12*Math.log2(OPEN[i]*Math.pow(2,f/12)/261.6256))%12}).map(function(p){return (p+12)%12});
  });
  function freqs(n){return FRETS[n].map(function(f,i){return OPEN[i]*Math.pow(2,f/12)})}
  // Карплюс-Стронг: щипок струны
  function pluck(sr,freq,dur,seed){
    var N=Math.max(2,Math.round(sr/freq)),buf=new Float32Array(N),s=seed||1;
    for(var i=0;i<N;i++){s=(s*1664525+1013904223)>>>0;buf[i]=(s/4294967296)*2-1}
    var out=new Float32Array(Math.floor(sr*dur)),p=0;
    for(var j=0;j<out.length;j++){var nx=(p+1)%N;out[j]=buf[p];buf[p]=0.5*(buf[p]+buf[nx])*0.998;p=nx}
    return out;
  }
  // Аккорд: массив отсчётов; dir 'down' (G→A) или 'up'
  function chordSignal(sr,name,dir,dur){
    var f=freqs(name),order=dir==='up'?[3,2,1,0]:[0,1,2,3],out=new Float32Array(Math.floor(sr*dur)),gap=Math.floor(sr*0.02);
    order.forEach(function(si,k){
      var s=pluck(sr,f[si],dur,si+7),off=k*gap;
      for(var i=0;i+off<out.length;i++)out[i+off]+=s[i]*0.25;
    });
    return out;
  }
  // одна струна аккорда (для перебора): si = 0..3 (G C E A)
  function stringSignal(sr,name,si,dur){return pluck(sr,freqs(name)[si],dur,si+7).map(function(x){return x*0.5})}
  // спектр (линейные амплитуды, бины 0..n/2) → вектор из 12 классов нот
  function chroma(mag,sr,fftSize){
    var c=new Array(12).fill(0),bw=sr/fftSize;
    for(var b=Math.ceil(200/bw);b<Math.min(mag.length,Math.floor(1200/bw));b++){
      var f=b*bw,m=69+12*Math.log2(f/440),pc=((Math.round(m)%12)+12)%12;
      c[pc]+=mag[b]*mag[b];
    }
    return c;
  }
  function norm(v){var s=Math.sqrt(v.reduce(function(a,x){return a+x*x},0))||1;return v.map(function(x){return x/s})}
  // сравнение с шаблонами: возвращает [{name,score}] по убыванию
  function classify(chromaVec){
    var c=norm(chromaVec);
    return CORE.map(function(n){
      var t=new Array(12).fill(0);PCS[n].forEach(function(p){t[p]+=1});t=norm(t);
      var d=0;for(var i=0;i<12;i++)d+=c[i]*t[i];return {name:n,score:d};
    }).sort(function(a,b){return b.score-a.score});
  }
  var api={OPEN:OPEN,FRETS:FRETS,CORE:CORE,PCS:PCS,freqs:freqs,pluck:pluck,chordSignal:chordSignal,stringSignal:stringSignal,chroma:chroma,classify:classify};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Chord=api;
})(typeof self!=='undefined'?self:this);
