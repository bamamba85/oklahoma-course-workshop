// Undo / Redo for the Map Editor (owner, Dec 22 2026: "undo/redo button with cache (just forwards/backwards arrow circle at
// top)"). One history for holes and shapes together: draw.js calls rec() at every save, which compares the course with how it
// was at the last save and keeps only what changed, so no tool has to announce its steps. A step holds texts of the old and
// new pieces: shapes c [[i, old, new] ...] (same number of shapes) or p [i, [old ...], [new ...]] (some added or removed),
// holes h {n: [old, new]}, which holes are from OpenStreetMap o, Line up with LIDAR l.
// The steps are kept on this device in their own storage (IndexedDB 'okw-undo'; the tracing's 'okw-trace' is not touched)
// with a fingerprint of the course as it stood. If the course opens looking any different (the sync brought another device's
// work), the steps no longer fit and are dropped.
function okwUndo(slug,mine,changed){
 const MAX=100,ROOM=4e6,rnd=(k,v)=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*1e7)/1e7:v,S=x=>JSON.stringify(x,rnd);  // rounded as TRACE stores it
 let steps=[],pos=0,base=null,before=null,tag=null,timer=0,dbp=null;
 // a hole with only its tee placed isn't a hole yet
 const look=()=>({f:(mine.f||[]).map(x=>S(x)),h:Object.fromEntries(Object.entries(mine.h).filter(([,p])=>p?.length>=2).map(([n,p])=>[n,S(p)])),o:S(mine.osm||[]),l:S(mine.lined||null)});
 const sum=s=>{const t=JSON.stringify(s);let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}return t.length+'.'+(a>>>0)+'.'+(b>>>0)};
 function diff(a,b){const d={};
  if(a.f.length==b.f.length){const c=[];a.f.forEach((x,i)=>{if(x!==b.f[i])c.push([i,x,b.f[i]])});if(c.length)d.c=c}
  else{let i=0,e=0;const n=Math.min(a.f.length,b.f.length);while(i<n&&a.f[i]===b.f[i])i++;while(e<n-i&&a.f.at(-1-e)===b.f.at(-1-e))e++;
   d.p=[i,a.f.slice(i,a.f.length-e),b.f.slice(i,b.f.length-e)]}
  for(const n of new Set([...Object.keys(a.h),...Object.keys(b.h)]))if(a.h[n]!==b.h[n])(d.h=d.h||{})[n]=[a.h[n]??null,b.h[n]??null];
  if(a.o!==b.o)d.o=[a.o,b.o];if(a.l!==b.l)d.l=[a.l,b.l];
  return Object.keys(d).length?d:null}
 // side 0 = how it was, 1 = how it became. Changed shapes stay the same objects, so bunker-check outlines keep their bunker
 function apply(d,side){const F=mine.f;
  for(const x of d.c||[]){const o=F[x[0]];for(const k of Object.keys(o))delete o[k];Object.assign(o,JSON.parse(x[1+side]))}
  if(d.p)F.splice(d.p[0],d.p[2-side].length,...d.p[1+side].map(x=>JSON.parse(x)));
  for(const [n,x] of Object.entries(d.h||{}))if(x[side]==null)delete mine.h[n];else mine.h[n]=JSON.parse(x[side]);
  if(d.o)mine.osm=JSON.parse(d.o[side]);
  if(d.l){const l=JSON.parse(d.l[side]);if(l)mine.lined=l;else delete mine.lined}}
 const open=()=>dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open('okw-undo',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onerror=()=>no(r.error);r.onsuccess=()=>{r.result.onclose=()=>{dbp=null};ok(r.result)}}).catch(e=>{dbp=null;throw e}));
 const write=()=>{if(!timer)return;clearTimeout(timer);timer=0;const v={sum:sum(base),steps,pos};
  open().then(d=>{d.transaction('s','readwrite').objectStore('s').put(v,slug)}).catch(()=>{})};  // losing old steps is harmless: the course itself is saved by TRACE
 const keep=()=>{if(!timer)timer=setTimeout(write,400)};
 addEventListener('pagehide',write);document.addEventListener('visibilitychange',()=>{if(document.hidden)write()});
 return {
  // the course is on the page: from here on steps count; last visit's steps come back if they still fit
  async start(){base=look();try{const d=await open(),v=await new Promise((ok,no)=>{const r=d.transaction('s').objectStore('s').get(slug);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
    if(v&&!steps.length&&v.sum===sum(base)){steps=v.steps;pos=v.pos;changed()}}catch{}},
  // t: a burst of key presses passes the same tag each time and stays one step
  rec(t){if(!base)return;const now=look();
   if(t&&t===tag&&before&&pos==steps.length&&pos){const d=diff(before,now);if(d)steps[pos-1]=d;else{steps.pop();pos--;before=tag=null}}
   else{const d=diff(base,now);if(!d)return;steps.length=pos;steps.push(d);before=base;tag=t||null;
    let size=0,n=0;for(let i=steps.length-1;i>=0&&n<MAX;i--){size+=JSON.stringify(steps[i]).length;if(size>ROOM&&n)break;n++}
    steps=steps.slice(-n);pos=steps.length}
   base=now;keep();changed()},
  can:side=>side?pos<steps.length:pos>0,
  // side 0 undoes, 1 redoes; returns the step, or null when there is none
  go(side){if(!this.can(side))return null;const d=steps[side?pos:pos-1];apply(d,side);pos+=side?1:-1;base=look();before=tag=null;keep();changed();return d}}}
