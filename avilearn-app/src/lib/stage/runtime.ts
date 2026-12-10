import { STAGE } from './tokens';

/**
 * Presenter runtime, inlined into every compiled deck. Plain ES2017, no
 * dependencies, so the deck runs offline and inside SCORM players.
 *
 * Keys: Space / Right / PageDown / click = next step; Left / PageUp = back;
 * Home / End; F = full screen; D = light/dark; N = speaker notes; M = motion on/off.
 * The address keeps the place as #<slide>-<step>.
 *
 * Self-study mode (meta.mode): Start plays the narration for each step and
 * moves on when it ends; P = pause/play. A knowledge check waits for an answer,
 * scores it and shows the right option. Events on document: st:progress,
 * st:answer (every answer; first: true on the scored one), st:complete (detail objects). window.stGo(slide, step) jumps.
 * On the slide element: st:enter, st:leave, st:step ({step, changed}), st:pause, st:resume. window.stPos() gives the place.
 */
export const PRESENTER_JS = `(function(){
var W=${STAGE.canvas.width},H=${STAGE.canvas.height},SLIDE_MS=${STAGE.motion.slide};
var root=document.documentElement,deck=document.querySelector('.st-deck');
var slides=[].slice.call(deck.querySelectorAll('.st-slide'));
var meta=JSON.parse(document.getElementById('st-meta').textContent);
var notesEl=document.querySelector('.st-notes'),notesTx=notesEl.querySelector('p'),facilTx=notesEl.querySelector('p.st-facil'),facilB=notesEl.querySelector('b.st-facil'),pos=document.querySelector('.st-pos'),hud=document.querySelector('.st-hud');
var i=0,k=1,hudTimer=0;
function fit(){deck.style.setProperty('--k',Math.min(innerWidth/W,innerHeight/H));}
function store(key,val){try{if(val===undefined)return localStorage.getItem(key);localStorage.setItem(key,val);}catch(e){return null;}}
function setTheme(t){root.setAttribute('data-theme',t);store('stage-theme',t);}
var MO=${JSON.stringify(STAGE.motion)};
var still=false;
try{still=matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){}
function verbMs(v){return MO.verbs[(v||'reveal').replace(/-[xv]$/,'')]||MO.enter;}
function stateOf(e){return e.classList.contains('st-act')?'act':e.classList.contains('st-past')?'past':'fut';}
/* Count: a number counts up from 0 to its value; text around the number stays. */
function count(e,delay){
  var full=e.getAttribute('data-v');if(full===null){full=e.textContent;e.setAttribute('data-v',full);}
  var m=/^(\\D*?)(\\d[\\d,]*(?:\\.\\d+)?)(.*)$/.exec(full);if(!m||still){e.textContent=full;return;}
  var target=parseFloat(m[2].replace(/,/g,'')),dec=(m[2].split('.')[1]||'').length,dur=MO.verbs.count,t0=0;
  e.textContent=m[1]+(0).toFixed(dec)+m[3];
  function fmt(v){var s=v.toFixed(dec);return m[2].indexOf(',')>=0?Number(s).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec}):s;}
  function tick(t){if(!t0)t0=t;var p=Math.min(1,(t-t0-delay)/dur);if(p<0){requestAnimationFrame(tick);return;}
    var q=1-Math.pow(1-p,3);e.textContent=p>=1?full:m[1]+fmt(target*q)+m[3];if(p<1)requestAnimationFrame(tick);}
  requestAnimationFrame(tick);
}
function apply(changed){
  var el=slides[i],n=meta.steps[i],full=meta.full[i]&&k===n,seq=el.getAttribute('data-seq');
  var parts=[].slice.call(el.querySelectorAll('[data-s]'));
  if(changed){parts.forEach(function(e){e.classList.remove('st-act','st-past');e.classList.add('st-fut');});}
  slides.forEach(function(s,j){s.hidden=j!==i;});
  if(changed)void el.getBoundingClientRect();
  var movers=[];
  parts.forEach(function(e){
    var s=+e.getAttribute('data-s'),was=stateOf(e),now=full?'act':s>k?'fut':s===k?'act':'past';
    e.classList.remove('st-fut','st-act','st-past');e.classList.add('st-'+now);
    e.style.transitionDelay='';
    [].forEach.call(e.querySelectorAll('[data-m]'),function(c){c.style.transitionDelay='';});
    if(now==='act'&&was==='fut'){
      var kids=[].slice.call(e.querySelectorAll('[data-m]'));
      if(kids.length){kids.forEach(function(c,j){movers.push({e:c,part:j===0?e:null});});}
      else movers.push({e:e,part:null});
    }
  });
  /* Stagger: 120 ms apart, squeezed so the step ends inside 1200 ms. Branded sequences spread over their own time. */
  var longest=movers.reduce(function(a,mv){return Math.max(a,verbMs(mv.e.getAttribute('data-m')));},MO.enter);
  var gap=movers.length<2?0:seq?Math.min(400,(MO.sequences[seq]-longest)/(movers.length-1)):Math.min(MO.stagger,(MO.maxMove-longest)/(movers.length-1));
  if(!still)movers.forEach(function(mv,j){var d=Math.max(0,Math.round(j*gap))+'ms';mv.e.style.transitionDelay=d;if(mv.part)mv.part.style.transitionDelay=d;});
  movers.forEach(function(mv,j){if(mv.e.getAttribute('data-m')==='count')count(mv.e,still?0:j*gap);});
  if(changed){slides.forEach(function(s,j){if(j!==i&&s._on){s._on=false;s.dispatchEvent(new Event('st:leave'));}});el._on=true;el.dispatchEvent(new Event('st:enter'));}
  if(changed){el.classList.add('st-enter');el.classList.remove('st-play');void el.offsetWidth;el.classList.remove('st-enter');el.classList.add('st-play');}
  /* Build scenes (GSAP diagram builds) play their own step on this event. */
  try{el.dispatchEvent(new CustomEvent('st:step',{detail:{step:k,changed:!!changed}}));}catch(e){}
  notesTx.textContent=meta.notes[i][k-1]||'';
  var fl=(meta.facil&&meta.facil[i][k-1])||'';facilTx.textContent=fl;facilTx.hidden=facilB.hidden=!fl;
  pos.textContent=(i+1)+'/'+slides.length+' · '+k+'/'+n;
  try{history.replaceState(null,'','#'+(i+1)+'-'+k);}catch(e){}
  if(SELF){if(changed)kcReset();selfStep();}
}
function motion(){still=!still;root.classList.toggle('st-still',still);store('stage-still',still?'1':'0');showHud();}
function next(){if(kcWait())return;if(k<meta.steps[i]){k++;apply(false);}else if(i<slides.length-1){i++;k=1;apply(true);}}
function prev(){if(k>1){k--;apply(false);}else if(i>0){i--;k=meta.steps[i];apply(true);}}
function go(j,s){i=Math.max(0,Math.min(slides.length-1,j));k=Math.max(1,Math.min(meta.steps[i],s||1));apply(true);}
function fs(){try{if(document.fullscreenElement)document.exitFullscreen();else root.requestFullscreen().catch(function(){});}catch(e){}}
function notes(){notesEl.hidden=!notesEl.hidden;}
function theme(){setTheme(root.getAttribute('data-theme')==='dark'?'light':'dark');}
function showHud(){hud.classList.add('on');clearTimeout(hudTimer);hudTimer=setTimeout(function(){hud.classList.remove('on');},2200);}
document.addEventListener('keydown',function(e){
  if(e.altKey||e.ctrlKey||e.metaKey)return;var key=e.key;
  if(key===' '||key==='ArrowRight'||key==='PageDown'||key==='ArrowDown'){e.preventDefault();if(e.target&&e.target.blur)e.target.blur();next();}
  else if(key==='ArrowLeft'||key==='PageUp'||key==='ArrowUp'){e.preventDefault();prev();}
  else if(key==='Home'){go(0,1);}else if(key==='End'){go(slides.length-1,meta.steps[slides.length-1]);}
  else if(SELF&&(key==='p'||key==='P')){play(!playing);}
  else if(key==='f'||key==='F'){fs();}else if(key==='d'||key==='D'){theme();}else if(key==='n'||key==='N'){notes();}else if(key==='m'||key==='M'){motion();}
});
/* Break clock: return time set on the slide (-5 / +5 min), kept per deck and slide in this browser. */
function clocks(){[].slice.call(deck.querySelectorAll('.st-clock')).forEach(function(c){
  var idx=slides.indexOf(c.closest('.st-slide')),key='stage-resume:'+location.pathname+':'+idx;
  function parse(v){var r=/^(\\d{1,2}):(\\d{2})$/.exec(v||'');return r?(+r[1])*60+(+r[2]):null;}
  var t=parse(store(key));if(t===null)t=parse(c.getAttribute('data-resume'));
  if(t===null){var d0=new Date();t=Math.ceil((d0.getHours()*60+d0.getMinutes()+15)/5)*5;}
  function draw(){t=((t%1440)+1440)%1440;var h=Math.floor(t/60),mm=t%60;
    c.querySelector('.st-ch-h').setAttribute('transform','rotate('+((h%12)*30+mm*0.5)+' 100 100)');
    c.querySelector('.st-ch-m').setAttribute('transform','rotate('+(mm*6)+' 100 100)');
    c.querySelector('.st-clock-t').textContent=(h<10?'0':'')+h+':'+(mm<10?'0':'')+mm;
    var nw=new Date(),left=t-(nw.getHours()*60+nw.getMinutes());if(left<-720)left+=1440;
    c.querySelector('.st-clock-in').textContent=left>0?'in '+left+' min':'';}
  c.addEventListener('click',function(e){e.stopPropagation();var b=e.target.closest&&e.target.closest('[data-d]');if(!b)return;
    t+=+b.getAttribute('data-d');store(key,String(Math.floor(((t%1440)+1440)%1440/60))+':'+('0'+(((t%60)+60)%60)).slice(-2));draw();});
  draw();setInterval(draw,30000);});}
clocks();
document.querySelector('.st-stage').addEventListener('click',next);
hud.addEventListener('click',function(e){e.stopPropagation();var a=e.target.getAttribute&&e.target.getAttribute('data-a');
  if(a==='play'){play(!playing);return;}
  if(a==='prev')prev();else if(a==='next')next();else if(a==='notes')notes();else if(a==='theme')theme();else if(a==='fs')fs();else if(a==='motion')motion();});
document.addEventListener('mousemove',showHud);
addEventListener('resize',fit);
if(store('stage-still')==='1')still=true;root.classList.toggle('st-still',still);
var saved=store('stage-theme');setTheme(saved==='dark'||saved==='light'?saved:meta.theme);
/* ---------- self-study player ---------- */
var SELF=meta.mode==='self-study',playing=false,au=SELF?new Audio():null,waitT=0,answers={},pass={},done=false,started=false;
var total=meta.steps.reduce(function(a,b){return a+b;},0),kcs=slides.filter(function(s){return s.querySelector('.st-kc');}).length;
function emit(name,d){try{document.dispatchEvent(new CustomEvent(name,{detail:d}));}catch(e){}}
/* answers: first answer per check (the score). pass: answered on this visit to the slide; a check asks again on every visit. */
function kcWait(){return SELF&&k===1&&!(i in pass)&&!!slides[i].querySelector('.st-kc');}
function kcReset(){delete pass[i];var kc=slides[i].querySelector('.st-kc');if(!kc)return;kc.classList.remove('st-kc-done');
  [].forEach.call(kc.querySelectorAll('.st-kc-opt'),function(o){o.classList.remove('st-kc-right','st-kc-wrong');});
  var fb=kc.querySelector('.st-kc-fb');if(fb){fb.textContent='';fb.className='st-kc-fb';}}
function score(){var c=0;for(var x in answers)if(answers[x].ok)c++;return c;}
function selfStep(){
  var at=0;for(var j=0;j<i;j++)at+=meta.steps[j];at+=k;
  document.querySelector('.st-prog i').style.width=(100*at/total)+'%';
  var sc=document.querySelector('.st-score');if(kcs){sc.hidden=false;sc.textContent='Score '+score()+'/'+kcs;}
  emit('st:progress',{slide:i,step:k,id:meta.ids[i],at:at,total:total});
  if(at===total&&!done){done=true;emit('st:complete',{score:score(),max:kcs});}
  narrate();
}
function narrate(){
  clearTimeout(waitT);if(!au)return;au.pause();if(!playing)return;
  var src=(meta.audio[i]||[])[k-1]||'';
  if(src){au.src=src;au.play().catch(function(){play(false);});}else waitT=setTimeout(auto,2500);
}
function auto(){if(!playing||kcWait())return;if(i===slides.length-1&&k===meta.steps[i]){play(false);return;}next();}
function play(on){if(!SELF)return;var was=playing;playing=on;var b=document.querySelector('.st-play-b');if(b)b.textContent=on?'Pause':'Play';
  /* Pause holds everything: narration, step motion and the motion scene. */
  var anims=[];try{anims=document.getAnimations();}catch(e){}
  if(on){anims.forEach(function(a){try{a.play();}catch(e){}});if(!was)slides[i].dispatchEvent(new Event('st:resume'));narrate();}
  else{clearTimeout(waitT);au.pause();anims.forEach(function(a){try{a.pause();}catch(e){}});slides[i].dispatchEvent(new Event('st:pause'));}}
if(SELF){
  au.addEventListener('ended',function(){waitT=setTimeout(auto,700);});
  var st=document.querySelector('.st-start');
  st.addEventListener('click',function(e){e.stopPropagation();if(!(e.target.closest&&e.target.closest('[data-a="start"]')))return;st.hidden=true;started=true;apply(true);play(true);/* replay the slide's motion from the start, in front of the learner */});
  deck.addEventListener('click',function(e){
    var o=e.target.closest&&e.target.closest('.st-kc-opt');if(!o)return;e.stopPropagation();
    var el=slides[i],kc=el.querySelector('.st-kc');if(k!==1||(i in pass))return;
    var opts=[].slice.call(kc.querySelectorAll('.st-kc-opt')),pick=opts.indexOf(o),ans=+kc.getAttribute('data-kc-a'),ok=pick===ans;
    pass[i]=true;var first=!(i in answers);if(first)answers[i]={pick:pick,ok:ok};o.classList.add(ok?'st-kc-right':'st-kc-wrong');kc.classList.add('st-kc-done');
    var fb=kc.querySelector('.st-kc-fb');if(fb){fb.textContent=ok?'Correct.':'Not quite. The answer is '+String.fromCharCode(65+ans)+'.';fb.className='st-kc-fb '+(ok?'st-kc-fb-ok':'st-kc-fb-no');}
    emit('st:answer',{slide:i,id:meta.ids[i],choice:pick,correct:ok,answer:ans,first:first});
    setTimeout(next,ok?500:900);
  });
  window.stGo=go;window.stAnswers=function(){return answers;};
}
window.stPos=function(){return {slide:i,step:k};};
var m=/^#(\\d+)-(\\d+)$/.exec(location.hash);fit();
/* true when the address named a place on load (LMS adapters then skip their bookmark) */
window.stDeepLink=!!m;
if(m)go(+m[1]-1,+m[2]);else go(0,1);
})();`;
