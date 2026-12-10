/**
 * Build scenes: diagram slides whose step builds play on a GSAP timeline.
 *
 * One timeline per slide, with one segment per step. The live deck plays the
 * segment of each new step (Space, Right Arrow, click). Back and jumps go
 * straight to the end of that step. The video stage seeks the same timeline:
 * window.stBuild(slide, step, ms) sets that frame and returns the length of
 * the step's segment in ms. So the room and the video show the same motion.
 *
 * GSAP (3.15.0, standard no-charge licence) loads only on decks that have a
 * build slide: from jsDelivr by default, or a local copy (compile option
 * buildLib) for SCORM packages and the video stage. Authors pick templates and
 * never draw animations, so this stays a permitted use under that licence.
 * If GSAP does not load, the slide keeps the CSS step motion (motion.ts).
 *
 * Plain ES2017 string, inlined after the presenter runtime.
 */

import { STAGE } from './tokens';

/** Templates that play as GSAP build scenes. */
export const BUILD_TEMPLATES: string[] = ['fishbone-build'];

/** Pinned GSAP. Override with compile option buildLib (a folder with the three files below). */
export const BUILD_LIB = 'https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist';
export const BUILD_FILES = ['gsap.min.js', 'DrawSVGPlugin.min.js', 'MotionPathPlugin.min.js'];

export function buildScripts(lib: string): string {
  return BUILD_FILES.map((f) => `<script src="${lib}/${f}"></script>`).join('');
}

export const BUILD_JS = `(function(){
var G=window.gsap;if(!G||!window.DrawSVGPlugin||!window.MotionPathPlugin)return;
try{G.registerPlugin(DrawSVGPlugin,MotionPathPlugin);}catch(e){return;}
var root=document.documentElement;
function still(){return root.classList.contains('st-still');}
function qa(el,s){return [].slice.call(el.querySelectorAll(s));}

/* fishbone-build. Step 1: spine and event. Steps 2..n+1: one bone each. Last: systemic causes. */
function Fishbone(el){
  el.classList.add('st-bx-on');
  var core=el.querySelector('.st-fb-core'),spine=el.querySelector('.st-fb-spine'),fin=el.querySelector('.st-fb-fin');
  var head=el.querySelector('.st-fb-head'),hk=el.querySelector('.st-fb-hk'),ht=el.querySelector('.st-fb-ht'),glow=el.querySelector('.st-fb-glow');
  var endEl=el.querySelector('.st-fb-end'),key=el.querySelector('.st-fb-key'),dot=el.querySelector('.st-fb-flow circle');
  var cats=qa(el,'.st-fb-cat').map(function(c,i){
    return {g:c,bone:c.querySelector('line'),name:c.querySelector('.st-fb-cn span'),
      causes:qa(c,'.st-fb-c').map(function(k,j){return {el:k,b:k.querySelector('b'),tick:k.querySelector('i'),sys:k.classList.contains('st-fb-sys'),flow:el.querySelector('.st-fb-flow path[data-c="'+i+'-'+j+'"]')};})};
  });
  var all=[].concat.apply([],cats.map(function(c){return c.causes;}));
  var sys=all.filter(function(k){return k.sys;}),rest=all.filter(function(k){return !k.sys;});
  var tl=G.timeline({paused:true,defaults:{ease:'power2.out'}}),marks=[0],t=0;
  var pulses=[];
  /* one pulse: a copy of the dot rides a flow path into the event; the event glows as it lands */
  function pulse(path,at,dur){
    var d=dot.cloneNode();dot.parentNode.appendChild(d);pulses.push(d);
    tl.set(d,{opacity:1},at)
      .fromTo(d,{motionPath:{path:path,align:path,alignOrigin:[0.5,0.5],start:0,end:0}},{motionPath:{path:path,align:path,alignOrigin:[0.5,0.5],start:0,end:1},duration:dur,ease:'power1.inOut',immediateRender:false},at)
      .set(d,{opacity:0},at+dur)
      .fromTo(glow,{opacity:0},{opacity:0.55,duration:0.18,yoyo:true,repeat:1,ease:'power2.out',immediateRender:false},at+dur-0.12);
  }
  /* start state: set now, and again at time 0 so a seek back to 0 lands on it */
  var catEls=cats.map(function(c){return c.g;});
  G.set([core,endEl].concat(catEls),{opacity:1,y:0});G.set(catEls,{autoAlpha:0});G.set(endEl,{autoAlpha:0});
  G.set(all.map(function(k){return k.el;}),{opacity:1});G.set(sys.map(function(k){return k.el;}),{'--sys':0});
  tl.set([core,endEl].concat(cats.map(function(c){return c.g;})),{opacity:1,y:0},0)
    .set(cats.map(function(c){return c.g;}),{autoAlpha:0},0)
    .set(endEl,{autoAlpha:0},0)
    .set(all.map(function(k){return k.el;}),{opacity:1},0)
    .set(sys.map(function(k){return k.el;}),{'--sys':0},0);
  /* step 1: the spine draws tail to head, the event card slides in */
  tl.fromTo(spine,{drawSVG:'0%'},{drawSVG:'100%',duration:0.9,ease:'power2.inOut'},0)
    .fromTo(fin,{opacity:0,scale:0.6,transformOrigin:'50% 50%'},{opacity:1,scale:1,duration:0.35,ease:'back.out(2)'},0)
    .fromTo(head,{opacity:0,x:40},{opacity:1,x:0,duration:0.6,ease:'power3.out'},0.45)
    .fromTo([hk,ht],{opacity:0,y:12},{opacity:1,y:0,duration:0.4,stagger:0.12},0.75);
  t=1.3;marks.push(t);
  /* steps 2..n+1: earlier bones step back; this bone draws, its name and causes come in, a pulse runs to the event */
  cats.forEach(function(c,i){
    if(i>0)tl.to(cats.slice(0,i).map(function(p){return p.g;}),{opacity:${STAGE.steps.past},duration:0.4},t);
    tl.set(c.g,{autoAlpha:1},t)
      .fromTo(c.bone,{drawSVG:'0%'},{drawSVG:'100%',duration:0.55,ease:'power2.inOut'},t)
      .fromTo(c.name,{opacity:0,y:(i%2?-14:14)},{opacity:1,y:0,duration:0.4},t+0.35);
    c.causes.forEach(function(k,j){
      var at=t+0.45+j*0.22;
      tl.fromTo(k.tick,{scaleX:0,transformOrigin:'100% 50%'},{scaleX:1,duration:0.3,ease:'power1.inOut'},at)
        .fromTo(k.b,{opacity:0,x:24},{opacity:1,x:0,duration:0.4},at+0.12);
    });
    var build=t+0.45+(c.causes.length-1)*0.22+0.55;
    pulse(c.causes[0].flow,build,0.9);
    t=build+0.9+0.15;marks.push(t);
  });
  /* last step: every bone back to full; other causes step back; systemic causes fill; pulses from each into the event */
  tl.to(cats.map(function(c){return c.g;}),{opacity:1,duration:0.45},t)
    .to(rest.map(function(k){return k.el;}),{opacity:${STAGE.steps.past},duration:0.5},t+0.2)
    .to(sys.map(function(k){return k.el;}),{'--sys':1,duration:0.45,stagger:0.18},t+0.35)
    .set(endEl,{autoAlpha:1},t+0.5)
    .fromTo(key,{opacity:0,y:14},{opacity:1,y:0,duration:0.4},t+0.5);
  sys.forEach(function(k,j){pulse(k.flow,t+1.0+j*0.3,1.1);});
  t=t+1.0+(sys.length-1)*0.3+1.1+0.2;marks.push(t);
  tl.progress(1).progress(0);
  return {tl:tl,marks:marks};
}

var players=new Map();
qa(document,'.st-fb').forEach(function(el){var sl=el.closest('.st-slide');if(sl)players.set(sl,Fishbone(el));});
var cur=null;
function show(p,step,prev,changed){
  if(cur){cur.kill();cur=null;}
  var n=p.marks.length-1;step=Math.max(1,Math.min(n,step));
  if(still()){p.tl.seek(p.marks[step],false);return;}
  if((!changed&&step===prev+1)||(changed&&step===1)){p.tl.seek(p.marks[step-1],false);cur=p.tl.tweenFromTo(p.marks[step-1],p.marks[step]);}
  else p.tl.seek(p.marks[step],false);
}
players.forEach(function(p,sl){
  var at=0;
  sl.addEventListener('st:step',function(e){var d=e.detail||{};show(p,d.step,at,d.changed);at=d.step;});
  sl.addEventListener('st:leave',function(){if(cur){cur.kill();cur=null;}});
  sl.addEventListener('st:pause',function(){if(cur)cur.pause();});
  sl.addEventListener('st:resume',function(){if(cur)cur.resume();});
  /* The presenter showed a place before this script ran: draw that place. */
  if(!sl.hidden&&window.stPos){var pos=window.stPos();at=pos.step;show(p,pos.step,0,true);}
});
/* Frame capture for the video stage: window.stBuild(slide, step, ms) sets that frame and returns the step's length in ms (null: no build). */
window.stBuild=function(slide,step,ms){var p=players.get(slide);if(!p)return null;if(cur){cur.kill();cur=null;}
  var n=p.marks.length-1;step=Math.max(1,Math.min(n,step));var a=p.marks[step-1],b=p.marks[step];
  p.tl.seek(Math.min(b,a+ms/1000),false);return Math.round((b-a)*1000);};
})();`;
