const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const fmt=n=>n==null?'':Number(n).toLocaleString('en-US');
// Back buttons: the page of this site you came from, and whether the browser can really step back to it (a link opened in a new tab can't)
const REF=(()=>{try{const r=new URL(document.referrer);return r.origin===location.origin?r:null}catch{return null}})(),refAt=p=>!!REF&&p.test(REF.pathname),stepBack=()=>window.navigation?navigation.canGoBack:history.length>1;
// a phone, not a tablet: the Map Editor opens on computers, Chromebooks and tablets (owner, Dec 22 2026), not on phones
const PHONE=matchMedia('(hover:none)').matches&&Math.min(screen.width,screen.height)<600;
const store={get(){try{return JSON.parse(localStorage.getItem('okw')||'{}')}catch{return {}}},set(v){try{localStorage.setItem('okw',JSON.stringify(v))}catch{}}};
// Sync with GitHub (owner, Nov 19 2026): his progress ('okw' statuses/notes, 'okw-game' 2K25 changes, 'okw-trace' drawn
// routes) syncs to files in his PRIVATE repository (default bamamba85/okw-progress) using a fine-grained key he
// pastes once on each of his devices. The key stays in this browser ('okw-sync'), never in backups or the site's code.
// Without a key nothing is sent anywhere and the guide works as before. Every course's entry in each store merges on its
// own: unchanged here -> GitHub's copy; changed only here -> ours; changed in both places -> the newer edit wins (edit
// times are stamped in 'okw-sync-ts' whenever a store is written; tracing keeps its own, see TRACE). 'okw-sync-base' is the copy as last synced.
// Dec 22 2026 (a bad download on one device was read as "GitHub deleted everything" and wiped every device's statuses and
// 2K25 changes): an answer that isn't a whole progress file stops the sync (whole()); most of a list going missing at once
// is never taken as his deletions (lost()); a list this browser has no room for keeps its old edit times and last-synced
// copy, so its old version can't be sent back as new (phones had been returning old tracing).
// Dec 22 2026 (owner: one file per traced course): tracing syncs to traces/<slug>.json in the same repository, {v,s,t: edit
// time,device,e: the entry}, so a change sends one course and a bad file stops one course. 'okw-sync-tr' remembers, per course,
// the GitHub file (sha) that holds the same tracing as this browser's record of time t; those aren't downloaded again. The
// tracing still in progress.json (t) is from pages before this: it is read, since a device on an old page may still send edits
// there, and passed on untouched, never added to. It can be emptied (t:{}) once all his devices have the new page.
// Traced courses (the Map Editor's holes and shapes) live in the browser's bigger storage, IndexedDB 'okw-trace', one record
// per course: {j: the entry as text, t: its edit time} (Dec 22 2026: as one text in localStorage they had filled 99.9% of the
// ~5 million characters a site gets there, and phones couldn't hold them at all). An old localStorage copy is moved over once
// and removed only after every course has been read back. Each edit is first noted in 'okw-trace-wip|<slug>' and that note goes
// when the record is safely written, so closing the page at that moment loses nothing. 'okw-trace-db' marks that this browser
// has moved: from then on a storage that won't open is an error, never "no tracing yet".
const TRACE=(()=>{const LS='okw-trace',WIP='okw-trace-wip|',MARK='okw-trace-db',TS='okw-sync-ts',PRE='okw-trace|';let dbp=null,atRisk=0,last=0;
 const rd=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch{return d}},moved=()=>localStorage.getItem(MARK)!=null;
 // positions to 7 decimals (about 1 cm)
 const rnd=(k,v)=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*1e7)/1e7:v;
 const open=()=>new Promise((ok,no)=>{const to=setTimeout(()=>no(Error('slow')),8000),r=indexedDB.open('okw-trace',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('c');r.onerror=()=>{clearTimeout(to);no(r.error)};
  r.onsuccess=()=>{clearTimeout(to);const d=r.result;d.onclose=()=>{dbp=null};d.onversionchange=()=>{d.close();dbp=null};ok(d)}});
 const tx=(d,mode,f)=>new Promise((ok,no)=>{const t=d.transaction('c',mode),o={};t.oncomplete=()=>ok(o);t.onerror=t.onabort=()=>no(t.error||Error('stopped'));f(t.objectStore('c'),o)});
 const put=(st,s,j,t)=>j==null?st.delete(s):st.put({j,t},s);
 const readAll=async d=>{const o=await tx(d,'readonly',(st,o)=>{const k=st.getAllKeys(),v=st.getAll();k.onsuccess=()=>{o.k=k.result};v.onsuccess=()=>{o.v=v.result}});return Object.fromEntries(o.k.map((s,i)=>[s,o.v[i]]))};
 const notes=()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(WIP)){const n=rd(k,null);if(n)o[k.slice(WIP.length)]=n}}return o};
 const unnote=(s,t)=>{if(rd(WIP+s,null)?.t===t)localStorage.removeItem(WIP+s)};
 // how many shapes an entry has. A Map Editor page from before the move (kept by the browser) finds nothing in the old place
 // and saves a bare copy as the newest (Dec 22 2026, Falconhead): a copy with under half the shapes never replaces a record
 // that way; if it had any shapes it is set aside in 'okw-trace-aside|<slug>'
 const shapes=e=>e?.f?.length||0;
 // move the old localStorage copy over; anything that can't be proven leaves it where it is
 async function move(d){const txt=localStorage.getItem(LS);if(txt!=null){const old=JSON.parse(txt)||{},ts=rd(TS,{}),E=Object.entries(old).map(([s,v])=>[s,JSON.stringify(v),ts[PRE+s]||0]);
   const have=await readAll(d),kept=new Set();for(const [s,j] of E){const n=shapes(old[s]);if(have[s]&&n*2<shapes(JSON.parse(have[s].j))){kept.add(s);if(n)localStorage.setItem('okw-trace-aside|'+s,j)}}
   await tx(d,'readwrite',st=>{for(const [s,j,t] of E)if(!kept.has(s)){const g=st.get(s);g.onsuccess=()=>{if(!g.result||t>g.result.t)put(st,s,j,t)}}});
   const now=await readAll(d);for(const [s,j,t] of E)if(!now[s]||(!kept.has(s)&&now[s].j!==j&&now[s].t<t))throw Error('not copied: '+s);
   if(localStorage.getItem(LS)!==txt)return move(d);  // another tab saved meanwhile
   localStorage.removeItem(LS);const t2=rd(TS,{});for(const k in t2)if(k.startsWith(PRE))delete t2[k];localStorage.setItem(TS,JSON.stringify(t2))}
  if(!moved())localStorage.setItem(MARK,'1')}
 async function flush(d){for(const [s,n] of Object.entries(notes())){await tx(d,'readwrite',st=>{const g=st.get(s);g.onsuccess=()=>{if(!g.result||n.t>g.result.t)put(st,s,n.j,n.t)}});unnote(s,n.t)}}
 const ready=()=>dbp||(dbp=open().then(async d=>{await move(d);await flush(d).catch(()=>{});return d}).catch(e=>{dbp=null;throw e}));
 const use=async f=>{try{return await f(await ready())}catch{dbp=null;return f(await ready())}};  // phones drop the connection in the background: open again once
 // every record {slug:{j,t}}, with edits still being written laid on top
 async function recs(){let o;try{o=await use(readAll)}catch{if(moved())throw 'This browser couldn\'t open its saved tracing. Reload the page; nothing was changed.';
   const ts=rd(TS,{});o=Object.fromEntries(Object.entries(rd(LS,{})).map(([s,v])=>[s,{j:JSON.stringify(v),t:ts[PRE+s]||0}]))}
  for(const [s,n] of Object.entries(notes()))if(!o[s]||n.t>o[s].t){if(n.j==null)delete o[s];else o[s]=n}return o}
 const all=async()=>Object.fromEntries(Object.entries(await recs()).map(([s,r])=>[s,JSON.parse(r.j)]));
 const get=async s=>{const r=(await recs())[s];return r?JSON.parse(r.j):undefined};
 // his own edit (v null = remove): true once it is safely stored, false if it couldn't be
 async function set(s,v){const j=v==null?null:JSON.stringify(v,rnd),t=last=Math.max(Date.now(),last+1);let noted=true;
  try{localStorage.setItem(WIP+s,JSON.stringify({j,t}))}catch{noted=false;atRisk++}
  try{await use(d=>tx(d,'readwrite',st=>{const g=st.get(s);g.onsuccess=()=>put(st,s,j,Math.max(t,(g.result?.t||0)+1))}));unnote(s,t);SYNC.soon();return true}
  catch{if(moved())return false;  // a browser without the bigger storage: the old way
   try{const o=rd(LS,{}),ts=rd(TS,{});if(j==null)delete o[s];else o[s]=JSON.parse(j);localStorage.setItem(LS,JSON.stringify(o));ts[PRE+s]=t;localStorage.setItem(TS,JSON.stringify(ts));unnote(s,t);SYNC.soon();return true}catch{return false}}
  finally{if(!noted)atRisk--}}
 // records from GitHub: each goes in only if the one here is still what the sync compared, so an edit made meanwhile stays
 async function take(L){if(!L.length)return 0;try{const o=await use(d=>tx(d,'readwrite',(st,o)=>{o.n=0;for(const x of L){const g=st.get(x.s);g.onsuccess=()=>{const c=g.result;if(c?.j===x.was?.j&&c?.t===x.was?.t){put(st,x.s,x.j,x.t);o.n++}}}}));return o.n}catch{return 0}}
 return {recs,all,get,set,take,ready,shapes,risky:()=>atRisk>0}})();
const SYNC=(()=>{const K={okw:'p','okw-game':'g'},PRE='okw-trace|',KN='okw-sync-tr',DIR='traces',CFG='okw-sync',TS='okw-sync-ts',BASE='okw-sync-base',LAST='okw-sync-last',API='https://api.github.com/repos/',FILE='progress.json';
 const orig=Storage.prototype.setItem,J=x=>x===undefined?undefined:JSON.stringify(x);
 // a list as text whatever order its courses are in: each device keeps its own order, and that alone is no change to send
 const list=o=>J(Object.keys(o).sort().map(k=>[k,o[k]]));
 const rd=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch{return d}},wr=(k,v)=>{try{orig.call(localStorage,k,JSON.stringify(v));return true}catch{return false}};
 const cfg=()=>{const c=rd(CFG,null);return c&&c.key&&c.repo?c:null};
 let timer=null,busy=false,again=false;
 // the last-synced copy leaves out the hole editor's tracing (owner, Dec 1 2026: a second full copy of every traced course
 // filled the browser's storage and the editor's saves failed). Tracing merges by edit time instead (merge(): no base =
 // the newer edit wins), which is how a change made in both places is settled anyway.
 {const b0=rd(BASE,null);if(b0&&b0.t){delete b0.t;try{orig.call(localStorage,BASE,JSON.stringify(b0))}catch{}}}
 // stamp the edit time of every course entry that changed, then ask for a sync a few seconds later
 Storage.prototype.setItem=function(k,v){if(this===localStorage&&k in K){try{const a=rd(k,{}),b=JSON.parse(v)||{},ts=rd(TS,{}),now=Date.now();let any=false;
   for(const s of new Set([...Object.keys(a),...Object.keys(b)]))if(J(a[s])!==J(b[s])){ts[k+'|'+s]=now;any=true}
   if(any){wr(TS,ts);soon()}}catch{}}return orig.call(this,k,v)};
 function soon(){if(cfg()){clearTimeout(timer);timer=setTimeout(run,4000)}}
 const b64e=s=>{const u=new TextEncoder().encode(s);let o='';for(let i=0;i<u.length;i+=0x8000)o+=String.fromCharCode(...u.subarray(i,i+0x8000));return btoa(o)};
 const b64d=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
 const hdr=(c,raw)=>({Authorization:'Bearer '+c.key,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'});
 const say=(ok,msg)=>{wr(LAST,{at:Date.now(),ok,msg});dispatchEvent(new CustomEvent('okw-sync-status'))};
 const why=r=>r.status==429||(r.status==403&&(r.headers.get('retry-after')||r.headers.get('x-ratelimit-remaining')==='0'))?'GitHub asked to slow down; will try again.':r.status==401?'GitHub refused the key (expired or deleted). Make a new key and connect again.':r.status==403?'The key isn\'t allowed to change this repository. Check its Contents permission is Read and write.':r.status==404?'Can\'t find the repository, or the key can\'t see it.':'GitHub answered '+r.status+'.';
 const obj=x=>!!x&&typeof x=='object'&&!Array.isArray(x),whole=d=>obj(d)&&d.v===1&&['p','g','t','ts'].every(k=>obj(d[k]));
 const BAD='GitHub\'s answer was incomplete, so nothing was changed; will try again.';
 // entries that were in the last-synced copy (B) and are gone from X: three or more and at least half = a fault, not his deletions
 const lost=(X,B)=>{const n=Object.keys(B),m=n.filter(s=>X[s]===undefined).length;return m>=3&&m*2>=n.length};
 async function pull(c){const u=API+c.repo+'/contents/'+FILE;const r=await fetch(u,{headers:hdr(c),cache:'no-store'});
  if(r.status==404){const rr=await fetch(API+c.repo,{headers:hdr(c),cache:'no-store'});if(rr.ok)return {data:null,sha:null};throw why(rr)}
  if(!r.ok)throw why(r);const m=await r.json();
  let txt;if(m.content&&m.encoding=='base64')txt=b64d(m.content);else{const f=await fetch(u,{headers:hdr(c,true),cache:'no-store'});if(!f.ok)throw why(f);txt=await f.text()}
  let data=null;try{data=JSON.parse(txt)}catch{}if(!whole(data))throw BAD;return {data,sha:m.sha}}
 function merge(R){const t0=rd(TS,{}),base=R?rd(BASE,{}):{},rts=R?.ts||{},out={v:1,ts:{},t:R?.t||{}},nts={...t0},full=[];let localChanged=false;  // no file on GitHub yet: nothing to compare with
  for(const id in rts)if(id.startsWith(PRE))out.ts[id]=rts[id];
  for(const [k,code] of Object.entries(K)){const L=rd(k,{}),Rm=R?.[code]||{},M={};let B=base[code]||{};if(lost(L,B)||lost(Rm,B))B={};
   for(const s of new Set([...Object.keys(L),...Object.keys(Rm),...Object.keys(B)])){const id=k+'|'+s,l=J(L[s]),r=J(Rm[s]),b=J(B[s]);
    const mine=l===r||r===b||(l!==b&&(t0[id]||0)>=(rts[id]||0)),t=mine?(l===r?Math.max(t0[id]||0,rts[id]||0):t0[id]||rts[id]):rts[id];
    const v=mine?L[s]:Rm[s];if(v!==undefined)M[s]=v;if(t)out.ts[id]=t}
   out[code]=M;
   if(list(M)!==list(L)){if(wr(k,M))localChanged=true;else{full.push(code);continue}}
   for(const id in out.ts)if(id.startsWith(k+'|'))nts[id]=out.ts[id]}
  wr(TS,nts);return {out,localChanged,full}}  // BASE is updated only once GitHub holds this copy (run)
 // the newer of two copies {e: entry, t: edit time} of one course's tracing; a is this browser's (or the one winning so far)
 function newer(a,b){if(!a||!b)return a||b;const t=Math.max(a.t,b.t);if(J(a.e)===J(b.e))return {e:a.e,t};
  // tracing with no shapes at all never beats a traced copy, whatever its time: it comes from a page that opened empty
  const x=TRACE.shapes(a.e),z=TRACE.shapes(b.e);if((x>=5&&!z)||(z>=5&&!x))return {e:x>=5?a.e:b.e,t:t+1};
  // edit times that tie (Dec 22 2026: phones that had no room kept old copies under the new time, and every device sent its own
  // back, so Bailey Ranch flipped between Nov 25 and Dec 5): the newer date saved inside the course wins, else b stays.
  // Under a second apart counts as a tie (the rule above adds 1 ms)
  if(Math.abs(a.t-b.t)<1000)return {e:(a.e.at||'')>(b.e.at||'')?a.e:b.e,t};
  return a.t>b.t?a:b}
 const put=(c,path,sha,text,msg)=>fetch(API+c.repo+'/contents/'+path,{method:'PUT',headers:{...hdr(c),'Content-Type':'application/json'},body:JSON.stringify({message:msg+' from '+(c.device||'a device')+' '+new Date().toISOString().slice(0,16).replace('T',' '),content:b64e(text),...(sha?{sha}:{})})});
 // every course's own file; old = progress.json as read (its tracing is from older pages). Gives what changed here, whether
 // another device saved at the same moment (go round again), and the courses whose file couldn't be read
 async function traces(c,old){const lr=await fetch(API+c.repo+'/contents/'+DIR,{headers:hdr(c),cache:'no-store'}),F={};let changed=false,clash=false;const bad=[];
  if(lr.status!=404){if(!lr.ok)throw why(lr);const list=await lr.json().catch(()=>null);if(!Array.isArray(list))throw BAD;
   for(const f of list){const m=/^([a-z0-9-]+)\.json$/.exec(f.name);if(m)F[m[1]]=f}}
  const T=await TRACE.recs(),O=old?.t||{},ots=old?.ts||{},kn=rd(KN,{});
  const know=(s,sha,t)=>{const k=rd(KN,{});if(k[s]?.sha===sha&&k[s].t===t)return;k[s]={sha,t};wr(KN,k)};
  for(const s of new Set([...Object.keys(T),...Object.keys(F),...Object.keys(O)])){const f=F[s],k=f&&kn[s]?.sha===f.sha?kn[s]:null;
   const L=T[s]?{e:JSON.parse(T[s].j),t:T[s].t}:null;let R=null,mine=false;
   if(f){if(k&&L&&L.t===k.t)R=L;  // neither side changed since the last sync
    else if(k&&L&&L.t>k.t&&TRACE.shapes(L.e))mine=true;  // changed only here
    else{let x=null;const r=await fetch(API+c.repo+'/git/blobs/'+f.sha,{headers:hdr(c,true),cache:'no-store'});if(!r.ok){if(r.status==404){clash=true;continue}throw why(r)}
     const txt=await r.text();if(new TextEncoder().encode(txt).length===f.size)try{x=JSON.parse(txt)}catch{}
     if(!(obj(x)&&x.v===1&&x.s===s&&typeof x.t=='number'&&obj(x.e))){bad.push(s);continue}R={e:x.e,t:x.t}}}
   let W=newer(L,R);if(obj(O[s]))W=newer(W,{e:O[s],t:ots[PRE+s]||0});if(!W)continue;
   const j=J(W.e),here=!!L&&j===J(L.e),t=here?L.t:W.t;
   if(!here&&await TRACE.take([{s,j,t,was:T[s]}]))changed=true;
   if(f&&!mine&&R&&j===J(R.e)){know(s,f.sha,t);continue}  // GitHub has this copy
   const r=await put(c,DIR+'/'+s+'.json',f?.sha,JSON.stringify({v:1,s,t:W.t,device:c.device||'',e:W.e}),'Tracing '+s);
   if(r.ok){const m=await r.json();know(s,m.content.sha,t)}else if(r.status==409||r.status==422)clash=true;else throw why(r)}
  return {changed,clash,bad}}
 async function run(){const c=cfg();if(!c)return;if(busy){again=true;return}busy=true;clearTimeout(timer);
  let changed=false;
  try{let done=false,bad=[];for(let i=0;i<4&&!done;i++){const {data,sha}=await pull(c),{out,localChanged,full}=merge(data),was=rd(BASE,{});changed=localChanged||changed;
    const held=()=>wr(BASE,{p:full.includes('p')?was.p:out.p,g:full.includes('g')?was.g:out.g});
    if(!data||list(data.p||{})!==list(out.p)||list(data.g||{})!==list(out.g)){  // else GitHub already has it all
     const r=await put(c,FILE,sha,JSON.stringify({...out,saved:new Date().toISOString(),device:c.device||''}),'Progress');
     if(r.status==409||r.status==422)continue;  // another device saved first: pull it and merge again
     if(!r.ok)throw why(r)}
    held();const x=await traces(c,data);changed=x.changed||changed;bad=x.bad;done=!x.clash}
   if(!done)throw 'Another device kept saving at the same time; will try again.';
   if(bad.length)throw `GitHub's copy of ${bad.length} traced course${bad.length>1?'s':''} (${bad.slice(0,3).join(', ')}${bad.length>3?', …':''}) couldn't be read, so ${bad.length>1?'they were':'it was'} left alone; everything else synced.`;
   say(true,'')}
  catch(e){say(false,typeof e=='string'?e:navigator.onLine===false?'Offline; will sync when back online.':'Couldn\'t reach GitHub; will try again.');
   if(!(typeof e=='string'&&/\bkey\b|repository/.test(e))){clearTimeout(timer);timer=setTimeout(run,60000)}}  // a key problem waits for him
  finally{busy=false;if(changed)dispatchEvent(new CustomEvent('okw-synced'));if(again){again=false;setTimeout(run,500)}}}
 async function connect(key,repo,device){repo=repo.trim().replace(/^https?:\/\/github\.com\//,'').replace(/\/+$/,'');const c={key:key.trim(),repo,device};
  const r=await fetch(API+repo,{headers:hdr(c),cache:'no-store'});if(!r.ok)throw why(r);const m=await r.json();
  if(!m.private)throw 'That repository is public, so anyone could read your notes. Use a private repository.';
  wr(CFG,c);await run();return rd(LAST,{})}
 function disconnect(){try{localStorage.removeItem(CFG)}catch{}say(true,'');dispatchEvent(new CustomEvent('okw-sync-status'))}
 // sync when a page opens, when coming back to the tab, and when the connection returns; save on leaving
 const kick=()=>{if(cfg())run()};setTimeout(kick,0);
 addEventListener('online',kick);document.addEventListener('visibilitychange',()=>{if(cfg())run()});
 return {run,soon,connect,disconnect,cfg,last:()=>rd(LAST,null)}})();
const DONE=['Built','Done by Others'];
// Status shown for a course: his own (saved in 'okw': LIDAR done, In progress, Built, Done by Others, in build
// order: converted for 2K25, then building, then built and published; owner, Nov 10 2026) or, if he
// hasn't set one, the automatic map status from the build (No OSM, Partial OSM, Full OSM). Saved values never change.
// shown words for saved values: 'Built' shows as Published (owner, Dec 9 2026; the saved value stays 'Built')
const stat=(c,s)=>s[c.s]?.st||c.os||'No OSM',slbl=v=>v==='In progress'?'In Progress':v==='Built'?'Published':v;
// Progress line (top bar): the total done on the left, then every course counted under the status it shows, in build
// order (owner, Nov 10 2026). L: the course list from data/index.json. Saved values are never renamed.
// [saved value, label, colour]: each status has its own colour, used for its bullet and its piece of the bar
const PORDER=[['No OSM','No OSM','#93A39C'],['Partial OSM','Partial OSM','#E0A458'],['Full OSM','Full OSM','#6CC489'],['LIDAR done','LIDAR done','#B39DE8'],
 ['In progress','in progress','#F07F6C'],['Built','published','#D8BE78'],['Done by Others','by others','#8CC7E8']];
function progress(L){L=L.filter(c=>!c.x);const total=L.length,sv=store.get(),cnt={};L.forEach(c=>{const k=stat(c,sv);cnt[k]=(cnt[k]||0)+1});const n=k=>cnt[k]||0,b=n('Built'),o=n('Done by Others');
 // three lines (owner, Nov 10 2026): the total beside the bar, level with the top links; then the automatic map
 // statuses; then his own build statuses, each in small type with its own coloured bullet
 const row=(lab,ks)=>{const h=PORDER.filter(([k])=>ks.includes(k)).map(([k,t,c])=>{const x=n(k);return x?`<span style="--c:${c}"><b>${x}</b> ${t}</span>`:''}).join('');
  return h?`<span class="pl"><i>${lab}</i>${h}</span>`:''};
 // (no "X of N done" text: the bar and the counts under it say it; owner, Nov 10 2026)
 $('pt').innerHTML=row('Maps',['No OSM','Partial OSM','Full OSM'])+row('Your builds',['LIDAR done','In progress','Built','Done by Others']);
 // the bar: one piece per status, as wide as its share of all courses, in the same order and colours
 const bar=document.querySelector('.prog .bar');
 if(bar){bar.innerHTML=PORDER.map(([k,t,c])=>n(k)?`<i style="flex:${n(k)} 1 0;background:${c}"></i>`:'').join('');
  bar.title=`${b+o} of ${total} done: `+PORDER.filter(([k])=>n(k)).map(([k,t])=>`${n(k)} ${t}`).join(' · ')}}
const TC={Ready:'#2F7A4B',Good:'#B8922F',Thin:'#8FA096'};
const RC={Green:'#2E6B4F',Frontier:'#C8631C','Red Carpet':'#8E2F3C','Great Plains':'#B9842B',Chickasaw:'#3F6F8C',Choctaw:'#5B4E7E'};
// [name, description]: on phones only the name shows (owner, Nov 10 2026)
const TK=[['Ready','scorecard and full hole map'],['Good','scorecard'],['Thin','needs research']];
// Local areas (owner, Dec 9 2026: "like the country region display on map, another choice"): his own picks, saved with his
// status and notes in 'okw' as loc ('OKC' / 'Tulsa'), so they sync privately like them; visitors have none, so the map's
// Local button shows only in his browsers. [saved value, key label, colour]
const LA=[['OKC','OKC area','#C9281F'],['Tulsa','Tulsa area','#2C6FB0']],LC=Object.fromEntries(LA.map(a=>[a[0],a[2]]));
async function home(){
 const [D,M]=await Promise.all([fetch('data/index.json').then(r=>r.json()),fetch('data/map.json').then(r=>r.json())]);
 progress(D);
 // Everything first and the default (owner, Nov 10 2026); Done by Others is in the status menu, not a tab
 // Out of state (c.x = the state; owner, Dec 22 2026, Moundbuilders): its own tab, never in the Oklahoma tabs, map or counts
 const T=[['Everything',c=>!c.x],['18 holes',c=>!c.x&&c.h==18&&c.st!=='Inactive'],['9 holes',c=>!c.x&&c.h==9&&c.st!=='Inactive'],['Lost courses',c=>!c.x&&c.st==='Inactive']];if(D.some(c=>c.x))T.push(['Out of state',c=>!!c.x]);
 let tab=0;
 $('tabs').innerHTML=T.map((t,i)=>`<button role="tab" data-i="${i}" aria-selected="${i==0}">${t[0]}<small></small></button>`).join('');
 let view='tier',ft='',fr='',fa='';
 // the Local view button exists only while he has a course marked with a local area
 const hasLoc=()=>Object.values(store.get()).some(v=>v&&v.loc);
 function locbtn(){let b=$('views').querySelector('[data-v=loc]');const on=hasLoc();
  if(on&&!b){$('views').insertAdjacentHTML('beforeend','<button type="button" data-v="loc" aria-pressed="false">Local</button>');b=$('views').lastElementChild}
  if(b)b.hidden=!on;if(!on&&view=='loc'){view='tier';fa=''}
  [...$('views').children].forEach(x=>x.setAttribute('aria-pressed',x.dataset.v==view))}
 const svg=$('map');svg.setAttribute('viewBox',M.vb.join(' '));
 svg.innerHTML=M.p.map((p,i)=>`<path class="co" d="${p}" data-r="${esc((M.pr||[])[i]||'').replace(' Country','')}"/>`).join('')+D.filter(c=>c.mx!=null).map(c=>`<a class="pin" data-s="${c.s}" href="course.html?c=${c.s}" aria-label="${esc(c.n)}"><circle class="dot" cx="${c.mx}" cy="${c.my}" r="4.2" fill="${TC[c.tier]}"/></a>`).join('')+M.towns.map(t=>`<text class="town" x="${t[1]}" y="${t[2]+14}" text-anchor="middle">${t[0]}</text>`).join('')+'<g id="hi"></g><text id="tip"></text>';
 const pins=Object.fromEntries([...svg.querySelectorAll('.pin')].map(p=>[p.dataset.s,p]));
 const tip=svg.querySelector('#tip'),hi=svg.querySelector('#hi');
 let cur=null;
 function clear(){if(!cur)return;document.querySelector(`.rows a[data-s="${cur}"]`)?.classList.remove('on');pins[cur]?.classList.remove('on');hi.textContent='';tip.textContent='';cur=null}
 function mark(s,on){if(!on){if(s===cur)clear();return}
  if(s===cur)return;clear();cur=s;const p=pins[s],c=D.find(x=>x.s==s);document.querySelector(`.rows a[data-s="${s}"]`)?.classList.add('on');if(!p)return;p.classList.add('on');
  // Near the top edge the flag hangs below the pin and the name sits beside it.
  const [vx,vy,vw,vh]=M.vb,left=c.mx>vx+vw*.62,low=c.my-34<vy,fy=low?c.my+24:c.my-24;
  hi.innerHTML=`<line x1="${c.mx}" y1="${c.my}" x2="${c.mx}" y2="${fy}" stroke="#12302A" stroke-width="1.2"/><path style="fill:#C9281F;stroke:none" d="M${c.mx} ${low?fy-10:fy}l14 5l-14 5z"/><circle cx="${c.mx}" cy="${c.my}" r="4.8" fill="#C9281F" stroke="#fff"/>`;
  label(c.n,c.mx+(left?-1:1)*(low?10:18),low?c.my+5:c.my-20,left,!low)}
 // Writes the name, wrapping long ones onto extra lines, then nudges it so it stays inside the map.
 function label(n,x,y,left,up){const [vx,vy,vw,vh]=M.vb,LH=16,maxW=Math.max(120,(left?x-vx:vx+vw-x)-4);
  tip.removeAttribute('transform');tip.textContent='';tip.setAttribute('text-anchor',left?'end':'start');
  const lines=[];let t=null;
  for(const w of n.split(' ')){const prev=t?.textContent;if(!t){t=document.createElementNS(svg.namespaceURI,'tspan');tip.appendChild(t);t.textContent=w}else t.textContent=prev+' '+w;
   if(prev!=null&&t.getComputedTextLength()>maxW){t.textContent=prev;lines.push(t);t=document.createElementNS(svg.namespaceURI,'tspan');tip.appendChild(t);t.textContent=w}}
  lines.push(t);const top=up?y-(lines.length-1)*LH:y;lines.forEach((s,i)=>{s.setAttribute('x',x);s.setAttribute('y',top+i*LH)});
  const b=tip.getBBox(),dx=Math.max(vx+2-b.x,0)+Math.min(vx+vw-2-(b.x+b.width),0),dy=Math.max(vy+2-b.y,0)+Math.min(vy+vh-2-(b.y+b.height),0);
  if(dx||dy)tip.setAttribute('transform',`translate(${dx} ${dy})`)}
 const rank={Ready:0,Good:1,Thin:2};
 function draw(){const q=$('q').value.toLowerCase().trim(),s=store.get();
  [...$('tabs').children].forEach((b,i)=>{const L=D.filter(T[i][1]);b.querySelector('small').textContent=`${L.filter(c=>DONE.includes(s[c.s]?.st)).length} of ${L.length} done`});
  let R=D.filter(q?()=>true:T[tab][1]).filter(c=>(!q||(c.n+' '+c.ci+' '+(c.ar||'')+' '+(c.aka||'')).toLowerCase().includes(q))&&(!ft||c.tier==ft)&&(!fr||c.r==fr)&&(!fa||s[c.s]?.loc==fa)&&(!$('mst').value||stat(c,s)==$('mst').value)&&(!$('dif').value||($('dif').value=='-'?!c.d:c.d==$('dif').value)));
  // Sort (owner, Nov 19 2026): name A-Z / Z-A, town, longest / shortest first; courses with no yardage go last either way
  const o=$('sort').value,nm=(a,b)=>a.n.localeCompare(b.n),len=d=>(a,b)=>(!a.y)-(!b.y)||d*((a.y||0)-(b.y||0))||nm(a,b);
  R.sort(o=='c'?(a,b)=>a.ci.localeCompare(b.ci)||nm(a,b):o=='nz'?(a,b)=>nm(b,a):o=='y'?len(-1):o=='ys'?len(1):nm);
  const fl=fa?(LA.find(a=>a[0]==fa)||[0,fa])[1]:fr?fr+' Country':ft;   // a picked map colour says so above the list, with a way out (Dec 3 2026)
  $('ct').innerHTML=esc(R.length+(R.length==1?' course':' courses')+(q?', searching all tabs':''))+(fl?` · <b>${esc(fl)} only</b> <button type="button" class="clrf" id="clrf">Show all</button>`:'');
  $('rows').innerHTML=R.length?R.map(c=>`<li><a data-s="${c.s}" href="course.html?c=${c.s}"><b>${esc(c.n)}${c.st=='Unconfirmed'?' <span class="nc">Not Confirmed</span>':''}</b><span class="num">${[c.p?'Par '+c.p:'',c.y?fmt(c.y)+' yds':''].filter(Boolean).join(', ')}</span><span class="m">${esc(c.ci)}${c.mx==null&&!c.x?', not on the map yet':''}, <span class="mine ${s[c.s]?.st?s[c.s].st.split(' ')[0]:'auto'}">${esc(slbl(stat(c,s)))}</span></span>${c.st=='Inactive'?'<span class="num"><span class="lost">Inactive</span></span>':`<span class="num tier ${c.tier}">${c.tier}</span>`}</a></li>`).join(''):'<li class="empty">No courses match. Clear the search, tap the selected map color again, or choose another tab.</li>';
  const show=new Set(R.map(c=>c.s));for(const k in pins)pins[k].classList.toggle('off',!show.has(k));save()}
 // The search, tab, sort, filters and scroll position stay for this browser tab, so coming back to the list keeps them.
 const SK='okw-list';let saved=null;
 function save(){try{sessionStorage.setItem(SK,JSON.stringify({tabn:T[tab][0],q:$('q').value,sort:$('sort').value,mst:$('mst').value,dif:$('dif').value,view,ft,fr,fa,y:scrollY}))}catch{}}
 try{saved=JSON.parse(sessionStorage.getItem(SK)||'null')}catch{}
 if(saved){tab=Math.max(0,T.findIndex(t=>t[0]===saved.tabn));  // the tab is kept by name; anything else opens on Everything
  $('q').value=saved.q||'';$('sort').value=saved.sort||'n';if($('sort').selectedIndex<0)$('sort').value='n';$('mst').value=saved.mst=='-'?'':saved.mst||'';if($('mst').selectedIndex<0)$('mst').value='';$('dif').value=saved.dif||'';if($('dif').selectedIndex<0)$('dif').value='';
  view=['reg','loc'].includes(saved.view)?saved.view:'tier';ft=saved.ft||'';fr=saved.fr||'';fa=saved.fa||'';
  // a picked map colour (region or data level) stays only when coming Back from a course page; a refresh or a new visit
  // shows the whole map again (owner, Dec 3 2026: Frontier Country stayed picked and he thought courses were lost)
  try{if((performance.getEntriesByType('navigation')[0]||{}).type!=='back_forward')ft=fr=fa=''}catch{}
  [...$('tabs').children].forEach((x,i)=>x.setAttribute('aria-selected',i==tab));[...$('views').children].forEach(x=>x.setAttribute('aria-pressed',x.dataset.v==view))}
 addEventListener('pagehide',save);
 // Top button (owner, Nov 19 2026): PC, phones and tablets (his Fire HD 10 has no tap-the-clock shortcut); shows after
 // a screen of scrolling and glides all the way back to the top of the page; home page only
 {const tt=$('totop'),upd=()=>{tt.hidden=scrollY<innerHeight};
  addEventListener('scroll',upd,{passive:true});upd();
  tt.onclick=()=>scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
 $('tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;tab=+b.dataset.i;[...$('tabs').children].forEach(x=>x.setAttribute('aria-selected',x==b));draw()};
 ['q','sort','mst','dif'].forEach(i=>$(i).oninput=draw);
 function paint(){const rg=view=='reg',lc=view=='loc',sv=store.get();svg.classList.toggle('rg',rg);
  svg.querySelectorAll('.co').forEach(p=>p.style.fill=rg&&RC[p.dataset.r]?RC[p.dataset.r]:'');
  // Local: his OKC / Tulsa courses in their colours, every other course grey
  svg.querySelectorAll('.pin').forEach(a=>{const c=D.find(x=>x.s==a.dataset.s);a.firstChild.setAttribute('fill',lc?LC[sv[c.s]?.loc]||'#C5CEC8':rg?RC[c.r]||'#8FA096':TC[c.tier]);
   if(lc&&LC[sv[c.s]?.loc])svg.insertBefore(a,hi)});  // his local pins drawn last, so grey ones never cover them
  const items=lc?LA.map(a=>[a[0],a[1],a[2],D.filter(c=>sv[c.s]?.loc==a[0]).length]):rg?Object.keys(RC).map(r=>[r,r+' Country',RC[r],D.filter(c=>c.r==r).length]):TK.map(t=>[t[0],t[1],TC[t[0]],D.filter(c=>!c.x&&c.tier==t[0]).length]),sel=lc?fa:rg?fr:ft;
  $('key').classList.toggle('tk',!rg&&!lc);  // Ready/Good/Thin: one row of three on phones
  $('key').innerHTML=items.map(i=>`<button type="button" data-k="${esc(i[0])}" aria-pressed="${sel==i[0]}" style="--c:${i[2]}">${lc?`<span>${esc(i[1])}</span>`:rg?`<span>${esc(i[0])}<span class="kc"> Country</span></span>`:`<span>${esc(i[0])}<span class="kd">: ${esc(i[1])}</span></span>`} <small>${i[3]}</small></button>`).join('')}
 $('views').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.v==view)return;view=b.dataset.v;ft=fr=fa='';[...$('views').children].forEach(x=>x.setAttribute('aria-pressed',x==b));paint();draw()};
 $('key').onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.k;if(view=='loc')fa=fa==k?'':k;else if(view=='reg')fr=fr==k?'':k;else ft=ft==k?'':k;paint();draw()};
 $('ct').onclick=e=>{if(e.target.id=='clrf'){ft=fr=fa='';paint();draw()}};
 locbtn();paint();
 const ev=(el,sel)=>{el.addEventListener('mouseover',e=>{const a=e.target.closest(sel);if(a)mark(a.dataset.s,true)});el.addEventListener('mouseout',e=>{const a=e.target.closest(sel);if(a)mark(a.dataset.s,false)});el.addEventListener('focusin',e=>{const a=e.target.closest(sel);if(a)mark(a.dataset.s,true)});el.addEventListener('focusout',e=>{const a=e.target.closest(sel);if(a)mark(a.dataset.s,false)})};
 ev($('rows'),'a');ev(svg,'.pin');svg.addEventListener('mouseleave',clear);$('rows').addEventListener('mouseleave',clear);addEventListener('pageshow',e=>{clear();if(e.persisted){progress(D);draw()}});addEventListener('scroll',()=>{if(cur&&document.activeElement?.dataset?.s===cur)return;clear()},{passive:true,capture:true});draw();
 if(saved?.y)requestAnimationFrame(()=>scrollTo(0,saved.y));
 if(matchMedia('(hover:none)').matches)svg.addEventListener('click',e=>{e.preventDefault();const m=svg.getScreenCTM();let b=null,bd=28;D.forEach(c=>{if(!pins[c.s]||pins[c.s].classList.contains('off'))return;const d=Math.hypot(m.a*c.mx+m.e-e.clientX,m.d*c.my+m.f-e.clientY);if(d<bd){bd=d;b=c}});clear();$('pick').hidden=!b;if(b){mark(b.s,true);$('pick').innerHTML=`<a class="btn go" href="course.html?c=${b.s}">Open ${esc(b.n)}</a>`}});
 // The backup also carries 2K25 setting changes under "_2k25" and hand-drawn hole routes (draw.js) under "_trace" (never slugs), and the CSV button exports the 2K25 changes for the Details 25 sheet.
 const known=s=>D.some(c=>c.s==s),gk=()=>{$('gk').hidden=!Object.keys(gstore.get()).some(known)};gk();addEventListener('pageshow',gk);
 $('bk').onclick=async()=>{let t;try{t=await TRACE.all()}catch(e){$('rsm').textContent=typeof e=='string'?e:'The backup could not be made. Reload the page and try again.';return}const g=gstore.get();fileout('oklahoma-workshop-progress.json',JSON.stringify({...store.get(),...(Object.keys(g).length?{_2k25:g}:{}),...(Object.keys(t).length?{_trace:t}:{})},null,1),'application/json')};
 $('gk').onclick=async()=>{const cs=await Promise.all(D.filter(c=>c.g).map(c=>c.s).map(s=>fetch(`data/c/${s}.json`).then(r=>r.json())));
  cs.sort((a,b)=>a.n.localeCompare(b.n));fileout('oklahoma-workshop-2k25-settings.csv',gcsv(cs.map(c=>{const b=gbase(c),m=gmine(c);return [c.n,k=>k in m?m[k]:b[k]??'']})),'text/csv')};
 $('rs').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const v=JSON.parse(await f.text());if(typeof v!='object'||Array.isArray(v)||!v)throw 0;const ok=Object.fromEntries(Object.entries(v).filter(([k])=>known(k)));store.set({...store.get(),...ok});
  const g=v._2k25&&typeof v._2k25=='object'?Object.fromEntries(Object.entries(v._2k25).filter(([k,x])=>known(k)&&x&&typeof x=='object')):{};if(Object.keys(g).length)gstore.set({...gstore.get(),...g});
  const tr=v._trace&&typeof v._trace=='object'?Object.fromEntries(Object.entries(v._trace).filter(([k,x])=>known(k)&&x&&typeof x.h=='object')):{};let bad=0;for(const [k,x] of Object.entries(tr))if(!await TRACE.set(k,x))bad++;
  progress(D);draw();gk();const n=Object.keys(ok).length,m=Object.keys(g).length,t=Object.keys(tr).length;const cn=x=>`${x} ${x==1?'course':'courses'}`;
  $('rsm').textContent=[n?`Restored ${cn(n)}.`:'',m?`Alignment for ${cn(m)}.`:'',t-bad?`Drawn hole routes for ${cn(t-bad)}.`:'',bad?`Could not save the drawing for ${cn(bad)}: this browser has no room.`:''].filter(Boolean).join(' ')||'Nothing in that file matched a course.'}catch{$('rsm').textContent='That file is not a progress backup. Choose the file made by Download my progress.'}}
 syncui(()=>{progress(D);locbtn();paint();draw();gk()})}
// The home page's Sync with GitHub section (owner, Nov 19 2026); refresh() redraws the page after a sync brings changes
function syncui(refresh){if(!$('sync'))return;
 const show=()=>{const c=SYNC.cfg(),l=SYNC.last(),t=l?.at?new Date(l.at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'';
  if($('keepw'))$('keepw').textContent=c?'save in this browser and sync to your other connected devices':'save in this browser only';
  $('syoff').hidden=!!c||!$('syform').hidden;$('syon').hidden=!c;
  $('syst').textContent=!c?'Not connected. Your progress is saved in this browser only.':!l?'Connected; syncing…':l.ok?`Synced ${t}${c.device?' · this device: '+c.device:''}`:`Not synced: ${l.msg}`;
  $('syst').className=c&&l&&!l.ok?'bad':''};
 $('syc').onclick=()=>{$('syform').hidden=false;$('syoff').hidden=true;$('syk').focus()};
 $('syx').onclick=()=>{$('syform').hidden=true;$('syk').value='';show()};
 $('syform').onsubmit=async e=>{e.preventDefault();$('sygo').disabled=true;$('syst').className='';$('syst').textContent='Checking the key with GitHub…';
  try{const l=await SYNC.connect($('syk').value,$('syr').value,$('syn').value.trim());$('syk').value='';$('syform').hidden=true;show()}
  catch(err){$('syst').className='bad';$('syst').textContent=typeof err=='string'?err:'Couldn\'t reach GitHub. Check the internet connection and try again.'}
  finally{$('sygo').disabled=false}};
 $('sys').onclick=async()=>{$('syst').textContent='Syncing…';await SYNC.run();show()};
 $('syd').onclick=()=>{if($('syd').dataset.sure){delete $('syd').dataset.sure;$('syd').textContent='Disconnect';SYNC.disconnect();show();return}
  $('syd').dataset.sure=1;$('syd').textContent='Click again to disconnect';setTimeout(()=>{if($('syd').dataset.sure){delete $('syd').dataset.sure;$('syd').textContent='Disconnect'}},5000)};
 addEventListener('okw-sync-status',show);addEventListener('okw-synced',refresh);show()}
// Leaflet (the map library) loads only when a map is first shown; resolves false if it can't load.
const USGS='https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}';let LL;
// (named loadLeaflet, not leaflet: Leaflet 1.9 sets window.leaflet to itself, which overwrote the old name and broke the pin map)
function loadLeaflet(){if(window.L)return Promise.resolve(true);if(LL)return LL;
 const l=document.createElement('link');l.rel='stylesheet';l.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';l.integrity='sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';l.crossOrigin='';document.head.append(l);
 return LL=new Promise(r=>{const s=document.createElement('script');s.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';s.integrity='sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';s.crossOrigin='';s.onload=()=>r(true);s.onerror=()=>r(false);document.head.append(s)})}
// Shape colors, the same as the hole-map pictures (Build Kit/hole_map_style.py). Water is left out on purpose.
// Listed bottom to top: the driving range sits under everything (owner, Nov 8 2026: range and tees with green edges).
const SHAPE_STYLE={driving_range:{fillColor:'rgb(200,235,120)',fillOpacity:.27,color:'rgb(85,170,85)',weight:3},
 fairway:{fillColor:'rgb(60,200,60)',fillOpacity:.37,color:'rgb(105,190,75)',weight:2},tee:{fillColor:'rgb(170,225,150)',fillOpacity:.67,color:'rgb(40,120,45)',weight:2},
 green:{fillColor:'rgb(110,255,140)',fillOpacity:.59,color:'rgb(235,255,235)',weight:3},bunker:{fillColor:'rgb(255,236,170)',fillOpacity:.92,color:'rgb(110,80,20)',weight:2}};
// Satellite layers: USGS's ready-made tiles stop at zoom 16, so from 17 up the sharper USGS NAIP photos are asked for
// tile by tile (sharp to about 18, enlarged past that). The zoom-16 tiles stay underneath in case NAIP is slow or down.
const NAIP='https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage';
// Photo shift (owner, Dec 1 2026): the hole editor sets PSHIFT (metres east/north: where the photo shows a thing minus
// where the course's LIDAR has it, measured by Build Kit/photo_shift.py) and each photo tile is fetched that far over,
// so the photo sits on the LIDAR ground. Zero everywhere else. PHOTOS lists the photo layers to redraw.
const PSHIFT={e:0,n:0},PHOTOS=[];let photoKept=null;  // photoKept(tile): the Map Editor has that photo stored (lidar.js)
function imagery(map,max){const u=L.tileLayer(USGS,{maxNativeZoom:16,maxZoom:max,attribution:'USGS'}).addTo(map);
 const N=L.TileLayer.extend({getTileUrl(c){if(photoKept?.(c))return L.Util.emptyImageUrl;const W=20037508.342789244,s=2*W/2**c.z;let x=-W+c.x*s,y=W-c.y*s;
  if(PSHIFT.e||PSHIFT.n){const k=Math.cos(Math.atan(Math.sinh((y-s/2)/6378137)));x+=PSHIFT.e/k;y+=PSHIFT.n/k}
  // format=jpgpng (Nov 24 2026): for some exact tiles the service answers format=jpg with a solid black picture every
  // time (Jimmie Austin: 3 of 49 zoom-17 tiles); the same tile as jpgpng is fine, and gaps come back see-through
  return `${NAIP}?bbox=${x},${y-s},${x+s},${y}&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&f=image`}});
 // Nov 25 2026: jpgpng spoils other tiles the same way (Oak Tree East: one zoom-18 tile always purple, colour-infrared).
 // So every photo tile is looked at as it arrives (USGS allows reading the pixels) and a black or purple one is asked
 // for again as png, then jpg.
 const nl=new N('',{minZoom:17,maxNativeZoom:18,maxZoom:max,attribution:'USGS NAIP',crossOrigin:'anonymous'}).addTo(map);PHOTOS.push(nl);
 const cv=document.createElement('canvas');cv.width=cv.height=24;const cx=cv.getContext('2d',{willReadFrequently:true});
 nl.on('tileload',e=>{const t=e.tile;let d;try{cx.clearRect(0,0,24,24);cx.drawImage(t,0,0,24,24);d=cx.getImageData(0,0,24,24).data}catch{return}
  let dark=0,seen=0,rg=0,bg=0;for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;seen++;if(Math.max(d[i],d[i+1],d[i+2])<8)dark++;rg+=d[i]-d[i+1];bg+=d[i+2]-d[i+1]}
  const bad=seen>50&&(dark>seen*.5||(rg/seen>15&&bg/seen>15)),n=+(t.dataset.okwTry||0);
  if(bad&&n<2){t.dataset.okwTry=n+1;t.src=t.src.replace(/format=\w+/,'format='+(n?'jpg':'png'))}});
 return u}
function shapeLayer(g,pane){const order=Object.keys(SHAPE_STYLE),fs=g.features.filter(f=>SHAPE_STYLE[f.properties.kind]&&/Polygon/.test(f.geometry.type)).sort((a,b)=>order.indexOf(a.properties.kind)-order.indexOf(b.properties.kind));
 return L.geoJSON({type:'FeatureCollection',features:fs},{pane,interactive:false,style:f=>({...SHAPE_STYLE[f.properties.kind],opacity:1})})}
function shapeKey(g){const k=L.control({position:'bottomleft'});k.onAdd=()=>{const d=L.DomUtil.create('div','skey');
 d.innerHTML=[['Fairway','fairway'],['Green','green'],['Tee','tee'],['Bunker','bunker'],...(g?.features.some(f=>f.properties.kind=='driving_range')?[['Range','driving_range']]:[])].map(([t,s])=>`<span><i style="background:${SHAPE_STYLE[s].fillColor};border-color:${SHAPE_STYLE[s].color}"></i>${t}</span>`).join('');return d};return k}
// Hole map view: zoomable USGS satellite map with the course's shapes, hole lines and numbered tees. Shows the
// hole-map picture instead in the preview, when the map library can't load, or when the USGS tiles fail.
let hm,hmFail=false;async function holemap(c){const box=$('vh'),pic=()=>{hmFail=true;box.hidden=true;$('vz').hidden=true;$('vi').hidden=false;$('vi').src=`img/holes/${c.s}.jpg`};
 if(hm){box.hidden=false;$('vz').hidden=false;$('vi').hidden=true;hm.invalidateSize();return}
 if(hmFail||window.OKW_PREVIEW||!c.ob||!await loadLeaflet())return pic();
 box.hidden=false;$('vz').hidden=false;$('vi').hidden=true;
 // one finger on the map moves it (phones and tablets too, owner Nov 8 2026); outside the map the page scrolls
 // whole zoom steps only (Nov 11 2026): resting between steps scales the photo tiles and leaves thin grid lines
 hm=L.map(box,{dragging:true,scrollWheelZoom:false,maxZoom:19,zoomSnap:1});hm.createPane('shapes').style.zIndex=350;
 const t=imagery(hm,19);let got=0,bad=0;
 t.on('tileload',()=>got++);t.on('tileerror',()=>{if(++bad>=4&&!got&&hm){hm.remove();hm=null;pic()}});
 const frame=L.latLngBounds([[c.ob[0],c.ob[1]],[c.ob[2],c.ob[3]]]);hm.fitBounds(frame);
 // the box changes size (window resized, phone turned, page laid out late): re-fit the course until the visitor
 // has zoomed or moved the map, else just resize (Nov 17 2026: opened at phone width, it stayed zoomed far out)
 let moved=false;hm.on('zoomstart movestart',e=>{if(!fitting)moved=true});let fitting=false;
 const refit=()=>{fitting=true;hm.fitBounds(frame);setTimeout(()=>fitting=false,0)};refit();
 if(window.ResizeObserver)new ResizeObserver(()=>{if(!hm||box.hidden)return;hm.invalidateSize();if(!moved)refit()}).observe(box);
 let g=null,a=null;if(c.gj)try{g=await fetch(`files/geojson/${c.s}.geojson`).then(r=>r.json())}catch{}
 // every other OpenStreetMap golf shape around the course (other courses next door, practice greens ...), same colours,
 // under the course's own shapes (owner, Nov 12 2026; Build Kit/around_shapes.py). Not counted anywhere.
 if(c.ag)try{a=await fetch(`files/around/${c.s}.geojson`).then(r=>r.json())}catch{}
 if(!hm)return;const shp=L.layerGroup();for(const x of [a,g])if(x)shapeLayer(x,'shapes').addTo(shp);
 const all={features:[...(a?.features||[]),...(g?.features||[])]},has=shp.getLayers().some(l=>l.getLayers().length),holes=L.layerGroup().addTo(hm);if(has)shp.addTo(hm);
 for(const f of g?.features||[]){if(f.properties.kind!='hole'||f.geometry.type!='LineString')continue;const p=f.geometry.coordinates.map(q=>[q[1],q[0]]);
  L.polyline(p,{color:'#000',opacity:.55,weight:6,interactive:false}).addTo(holes);L.polyline(p,{color:'#fff',weight:3,interactive:false}).addTo(holes);
  const n=String(f.properties.ref??'').split(';')[0].match(/(\d+)\s*$/)?.[1];if(n)L.marker(p[0],{interactive:false,keyboard:false,icon:L.divIcon({className:'',html:`<div class="htee">${n}</div>`,iconSize:[26,26],iconAnchor:[13,13]})}).addTo(holes)}
 const ctl=L.control({position:'topright'});ctl.onAdd=()=>{const d=L.DomUtil.create('div','hmctl');d.innerHTML='<button type="button" data-a="fit">Fit course</button>'+(has?'<button type="button" data-a="shp" aria-pressed="true">Shapes on</button>':'');
  L.DomEvent.disableClickPropagation(d);d.onclick=e=>{const a=e.target.dataset.a;if(a=='fit'){refit();moved=false}
   if(a=='shp'){const on=hm.hasLayer(shp);on?hm.removeLayer(shp):shp.addTo(hm);e.target.setAttribute('aria-pressed',!on);e.target.textContent=on?'Shapes off':'Shapes on'}};return d};ctl.addTo(hm);
 if(has)shapeKey(all).addTo(hm);
 // the mouse wheel zooms only after a click on the map, so scrolling the page doesn't get caught by it
 hm.on('click',()=>hm.scrollWheelZoom.enable());hm.on('mouseout',()=>hm.scrollWheelZoom.disable())}
let pm;async function pinmap(p){if(pm){pm.invalidateSize();return}
 if(!await loadLeaflet()){$('vf').innerHTML='<p class="none">The map could not load. Use the Google Earth link below.</p>';return}
 pm=L.map('vf',{dragging:true,scrollWheelZoom:false}).setView(p,15);
 L.tileLayer(USGS,{maxNativeZoom:16,maxZoom:18,attribution:'USGS'}).addTo(pm);
 L.marker(p,{title:'Open in Google Earth',alt:'Open this pin in Google Earth',icon:L.divIcon({className:'pinflag',html:'<svg viewBox="0 0 28 36" width="28" height="36" aria-hidden="true"><path d="M5 2v31" stroke="#fff" stroke-width="3"/><path d="M5 2v31" stroke="#12302A" stroke-width="1.5"/><path d="M6 3l20 7-20 7z" fill="#C9281F" stroke="#fff"/></svg>',iconSize:[28,36],iconAnchor:[5,34]})}).on('click',()=>window.open(document.querySelector('#vp a').href,'_blank','noopener')).addTo(pm)}
// Tee colour bullets (owner, Nov 11 2026). cs: one or two colour names from the build (tc / teelist tc); a two-colour
// tee (White/Blue) gets a half-and-half bullet. A tee with a colour shows the bullet alone, no name (owner: the yardages
// tell the tees apart); the name stays in the tooltip and for screen readers. A tee with no known colour shows its name.
// The bullet is a small golf tee (owner), split down the middle for two colours. Both tee tables list the forward tees
// first, longest last, like the 2K25 scorecard (owner); the data keeps longest first (draw.js reads tee 0 as the longest).
let TGID=0;
// Tees, ratings and slopes: one row per tee like the printable scorecard (owner, Nov 29 2026), men's and women's
// rating/slope side by side; women's par shown only where it differs. Shortest tee first.
function teeTable(list){
 const G=[];
 for(const t of [...list].sort((a,b)=>(a.yardage??1e9)-(b.yardage??1e9))){
  const w=/^f/i.test(t.gender||'')?'w':'m',k=`${String(t.tee_name??'').toLowerCase()}|${t.yardage??''}`;
  let g=G.find(x=>x.k===k&&!x[w]);if(!g){g={k,t};G.push(g)}g[w]=t}
 const hasM=G.some(g=>g.m),hasW=G.some(g=>g.w),mh=G.some(g=>g.m&&/^m/i.test(g.m.gender||''))||hasW?'Men':'Rating / slope';
 const rs=(t,p)=>t?`${t.course_rating??''}${t.slope!=null?` / ${t.slope}`:''}${t.par!=null&&p!=null&&t.par!==p?`<br><small>par ${t.par}</small>`:''}`:'—';
 return `<table><thead><tr><th>Tee</th><th>Par</th><th>Yards</th>${hasM?`<th>${mh}</th>`:''}${hasW?'<th>Women</th>':''}</tr></thead><tbody>${G.map(g=>{
  const p=(g.m||g.w).par;return `<tr><td>${tlab(g.t.tc,g.t.tee_name)}</td><td>${p??''}</td><td>${fmt(g.t.yardage)}</td>${hasM?`<td>${rs(g.m)}</td>`:''}${hasW?`<td>${rs(g.w,p)}</td>`:''}</tr>`}).join('')}</tbody></table>`}
const TCOL={black:'#1b1b1b',blue:'#1f5fbf',white:'#ffffff',red:'#d42a20',gold:'#e0a91f',yellow:'#f2d33a',green:'#2f8a3c',silver:'#b8bec4',maroon:'#7a1f2b',orange:'#ef7d1a',gray:'#8a8f94',copper:'#b8733a',bronze:'#9c6b30',purple:'#6d3fa0',cream:'#f3edcf'};
function tlab(cs,name){cs=(cs||[]).filter(x=>TCOL[x]);name=String(name??'');if(!cs.length)return esc(name);const w=cs.join('/'),said=cs.every(x=>new RegExp(`\\b${x}\\b`,'i').test(name)),t=said?name:`${name} (${w})`;
 const g=`tg${++TGID}`,a=TCOL[cs[0]],b=TCOL[cs[1]||cs[0]];
 return `<svg class="tdot" viewBox="0 0 14 22" aria-hidden="true"><title>${esc(t)}</title><defs><linearGradient id="${g}"><stop offset=".5" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/></linearGradient></defs><path d="M1 1.5H13Q13 5.2 8.7 6.4L8.4 17.6L7 21L5.6 17.6L5.3 6.4Q1 5.2 1 1.5Z" fill="url(#${g})"/></svg><span class="vh">${esc(t)}</span>`}
// The printable scorecard (make_scorecard.py, Nov 17 2026): a PDF per course with a full card and numbered holes
// (c.sc), saved under the course's name. Left out of the preview artifact, which carries no downloads.
function sclink(c,cls,txt){return c.sc&&!window.OKW_PREVIEW?`<a${cls?` class="${cls}"`:''} href="files/scorecards/${c.s}.pdf" download="${esc(c.n.replace(/[\\/:*?"<>|]/g,''))} Scorecard.pdf">${txt}</a>`:''}
function scorecard(c){if(!c.holes.length)return `<p>No hole-by-hole card has been found for this course. ${c.card==='Totals only'?'Course totals are listed under tees.':'A phone call or a photo of the paper card would fill this in.'}</p>`;
 const H=c.holes,nine=H.length<=9,part=(a,b,f)=>H.slice(a,b).reduce((s,h)=>s+(f(h)||0),0);
 const cols=[...H.slice(0,9).map(h=>({h})),...(nine?[]:[{t:'Out',a:0,b:9}]),...H.slice(9).map(h=>({h})),...(nine?[{t:'Total',a:0,b:H.length}]:[{t:'In',a:9,b:18},{t:'Total',a:0,b:18}])];
 const row=(l,f,sum,lab)=>`<tr><td>${lab??esc(l)}</td>${cols.map(x=>x.h?`<td>${f(x.h)??''}</td>`:`<td class="tot">${sum?part(x.a,x.b,f)||'':''}</td>`).join('')}</tr>`;
 // nn: the names of the two nines of an 18 made from two named nines (e.g. Heritage/Legends), shown above each nine's columns
 const nn=H.length==18&&Array.isArray(c.nn)&&c.nn.length==2?`<tr class="nines"><td></td>${c.nn.map(n=>`<th scope="colgroup" colspan="10">${esc(n)}</th>`).join('')}<td></td></tr>`:'';
 return `<div class="sw"><table><thead>${nn}<tr><th scope="col">Hole</th>${cols.map(x=>`<th scope="col">${x.h?x.h[0]:x.t}</th>`).join('')}</tr></thead><tbody>${c.tees.map((t,i)=>[t,i]).reverse().map(([t,i])=>row(t,h=>h[3][i],1,tlab(c.tc&&c.tc[i],t))).join('')}${row('Par',h=>h[1],1)}${row(H.some(h=>h[4])?"Men's handicap":'Handicap',h=>h[2])}${H.some(h=>h[4])?row("Women's handicap",h=>h[4]):''}</tbody></table></div>`}
// The Game tab: the owner's PGA Tour 2K25 designer settings (data/my_settings.json + his newest .course files,
// import_game_settings.py; the workbook was retired Dec 9 2026, edits come in through db_sync.py).
// Panels follow the game's own menus and labels, scorecard-style: Fairway, Green, Rough on the left; Bunker, Environment on the right.
// Every value can be edited; edits stay in this browser (localStorage 'okw-game', never 'okw') and download as a CSV row
// laid out like the owner's "Details 25" sheet (column A name, settings in C to V, theme in W), ready to paste in.
// Green Flag (column N) and Tee Marker (column X) added Nov 25 2026 (owner): numbers from "2K25 Flag and Tee Marker Numbers.pdf".
// Bunker designer settings (owner, Nov 30 2026): columns Z-AF (Y is a spacer), filled from his published builds. Depths in inches like the
// game; Mask, High-Res and Default Pot are pick lists (GOPT).
// The game's own menus (owner's screenshots of Trosper GC HD, Dec 3 2026): every setting, in each menu's order and words.
// Firmness and Roll ("speed" in the file): file value x100, -1 (never set) shows 50. Terrain Firmness: course-wide.
// (Fairway Roll left out, owner Dec 3 2026: "don't think it does anything"; the file didn't keep his 75 either)
const GCOND=[['Fairway Firmness','fairwayFirmness'],['Green Firmness','greenFirmness'],
 ['Light Rough Firmness','roughFirmness'],['Light Rough Roll','roughSpeed'],['Heavy Rough Firmness','heavyRoughFirmness'],['Heavy Rough Roll','heavyRoughSpeed'],
 ['Bunker Firmness','bunkerFirmness'],['Bunker Roll','bunkerSpeed'],['Terrain Firmness','terrainFirmness']];
// widths and sizes: the file's radius in metres, shown in yards like the menus
const GSIZE=[['Tee Box Size','teeRadius'],['Fairway Width','fairwayRadius'],['Light Rough Width','roughRadius'],['Heavy Rough Width','heavyRoughRadius'],['Green Size','greenRadius']];
// Start, Edge, Slope, Fringe, Green Speed: read with scales from two courses (courseSettings()); Shape not decoded
const TSETS=[1,2,3,4,5].map(i=>'Tee Set '+i);  // the game's tee sets 1-5, each with a Tee Color (GTCOL)
const GTYPE=['Fairway Start','Fairway Edge','Green Slope','Green Speed','Green Fringe Width','Tee Shape'];
const GL=['Fairway Texture','Fairway Mow Width','Fairway Mow Intensity','Light Rough Texture','Heavy Rough Texture','Green Texture','Green Mow Width','Green Mow Intensity','Green Flag','Bunker Texture','Terrain Water','Terrain Hills','Terrain Trees','Terrain Plants','Terrain Grass','Terrain Rocks','Tee Marker',
 'Bunker Mask','Bunker High-Res Stamping','Bunker Base Depth','Bunker Lip Depth','Bunker Lip Start','Bunker Lip Steepness','Bunker Default Pot','Backdrop','Align E/W','Align N/S',
 // read from his .course files only (owner, Dec 3 2026; import_game_settings.file_extras, courseSettings()): CSV columns AL-BM
 'Tee Marker Width','Light Time','Light Orientation',...GCOND.map(x=>x[0]),...GSIZE.map(x=>x[0]),'Fairway End','Green Bunkers','Tee Texture',...GTYPE,...TSETS,
 ...[1,2,3,4,5].map(i=>'Path Slot '+i),...['Street','Road','Parking Lot','Cart Path','Sidewalk'].flatMap(k=>['Width','Edge','Slot','Edge Slot'].map(p=>`Path ${k} ${p}`)),
 'Light Inclination',  // added last (Dec 4 2026) so the CSV's earlier columns don't move
 'Path Driveway Width','Path Driveway Edge','Path Driveway Slot','Path Driveway Edge Slot','Path Other','Fairway Roll','Green Fringe Texture',...[1,2,3,4].map(i=>`Terrain Ground ${i} Texture`),...[1,2,3,4,5].map(i=>'Path Blend '+i)];  // Dec 4 2026, last again
// Paths (owner, Dec 3 2026): the game's five path slots (① on top of everything, ⑤ under everything) and which slot each
// kind of path uses, with its edge (secondary) surface; an edge must sit in a lower slot than its path (pcheck()).
// Other (not counted) line (owner, Dec 4 2026): first 5 items, then ONE link that opens the rest AND the rules note under
// the table (both hidden until clicked; owner: one click); with no more items it reads "path rules". "show less" closes both.
const pother=t=>{const a=t?String(t).split('; '):[],rest=a.slice(5),lab=rest.length?`+${rest.length} more`:'path rules';
 const btn=`<button type="button" class="pmore" aria-expanded="false" onclick="const o=this.getAttribute('aria-expanded')!='true';this.closest('.gpx').querySelectorAll('[data-more]').forEach(e=>e.hidden=!o);this.setAttribute('aria-expanded',o);this.textContent=o?'show less':'${lab}'">${lab}</button>`;
 return `<p class="pother">${a.length?`<b>Other</b> (not counted): ${esc(a.slice(0,5).join('; '))}`:''}${rest.length?`<span data-more hidden>; ${esc(rest.join('; '))}</span>`:''} ${btn}</p>`};
const PKINDS=[['Street','Street'],['Road','Road'],['Driveway','Driveway'],['Parking Lot','Parking'],['Cart Path','Cart path'],['Sidewalk','Sidewalk']],CIRC=['','①','②','③','④','⑤'];
// Backdrop (owner, Nov 30 2026): the game's Backdrop menu is 6 pictures with no names, so it's the picture's place, 1-6.
// Mask: "Both" is the game's word (owner's screenshot, Dec 3 2026; was "Brush & Spline")
// Tee Color (owner's picker screenshots, Dec 3 2026): each tee set (1-5) picks one of 6 colours, stored in the file's
// teeColours in the picker's order (0 Green, 1 Black, 2 Blue, 3 White, 4 Red, 5 Gold); Trosper = Red, Green, White, Blue
const GTCOL={Green:'#1F5C46',Black:'#2B2B2B',Blue:'#1736A8',White:'#DDDFE0',Red:'#A3142B',Gold:'#C2A93A'};
const GOPT={...Object.fromEntries(TSETS.map(k=>[k,Object.keys(GTCOL)])),'Bunker Mask':['Off','Brush Only','Spline Only','Both'],'Bunker High-Res Stamping':['On','Off'],'Bunker Default Pot':['On','Off'],'Tee Marker Width':['Very Narrow','Narrow','Standard','Wide']};
const GLAB={'Tee Marker Width':'Marker Width','Tee Marker':'Markers','Tee Box Size':'Box Size','Tee Shape':'Shape','Tee Texture':'Texture (= Green)',...Object.fromEntries(TSETS.map(k=>[k,k])),'Light Time':'Time of Day','Light Orientation':'Orientation','Light Inclination':'Inclination',
 'Fairway Width':'Width','Fairway Texture':'Texture','Fairway Firmness':'Firmness','Fairway Roll':'Roll','Fairway Start':'Start','Fairway End':'End','Fairway Edge':'Edge',
 'Green Size':'Size','Green Slope':'Slope','Green Texture':'Texture','Green Firmness':'Firmness','Green Speed':'Speed (stimp)','Green Fringe Width':'Fringe Width','Green Fringe Texture':'Fringe Texture','Green Flag':'Flag Texture',
 'Light Rough Width':'Light Width','Light Rough Texture':'Light Texture','Light Rough Firmness':'Light Firmness','Light Rough Roll':'Light Roll',
 'Heavy Rough Width':'Heavy Width','Heavy Rough Texture':'Heavy Texture','Heavy Rough Firmness':'Heavy Firmness','Heavy Rough Roll':'Heavy Roll',
 'Bunker Texture':'Texture','Bunker Firmness':'Firmness','Bunker Roll':'Roll','Terrain Firmness':'Firmness',
 ...Object.fromEntries([1,2,3,4,5].map(i=>['Path Slot '+i,'Slot '+CIRC[i]])),'Bunker Mask':'Mask Fairways & Greens','Bunker High-Res Stamping':'High-Res Stamping','Bunker Base Depth':'Base Depth (in)','Bunker Lip Depth':'Lip Depth (in)','Bunker Lip Start':'Lip Start','Bunker Lip Steepness':'Lip Steepness','Bunker Default Pot':'Default Pot Bunker','Align E/W':'E/W (m)','Align N/S':'N/S (m)'};
// THEMES: the 2K25 designer's Theme menu, in its order (owner's photo, Nov 2026).
const GCOL=[2,3,4,6,8,10,11,12,13,14,16,17,18,19,20,21,23,25,26,27,28,29,30,31,32,33,34,...Array.from({length:GL.length-27},(_,i)=>37+i)],THEMES=['Desert','Boreal','Tropical','Countryside','Harvest','Winter','Delta','Rustic','Swiss','Steppe','Autumn','Highlands','Temperate','Fjordlands'];
// Panels in page order (owner, Nov 30 2026; rebalanced Dec 1 2026 after Alignment made the right side long and the Tee
// box stretched): Theme (with Backdrop), Fairway, Green, Tee, Terrain on the left; Rough, Bunker, Alignment on the right. On a PC the last panel of each column stretches so both columns end level (app.css .gc).
// Dec 3 2026 (owner): Lighting and Conditions join the left column, Paths the right, kept level.
const GS=[['Theme','th',/^(Theme|Backdrop)$/],['Fairway','fw',/^Fairway /],['Green','gr',/^Green /],['Rough','ro',/ Rough /],['Tee','tm',/^Tee /],['Bunker','bu',/^Bunker /],['Terrain','te',/^Terrain /],
 ['Lighting','li',/^Light (Time|Orientation|Inclination)$/],['Paths','pa',/^Path Slot /],['Alignment','al',/^Align [EN]/]];
// boxes in the game menus' order (owner's screenshots, Dec 3 2026); other panels keep GL's order
const GPO={fw:['Fairway Width','Fairway Texture','Fairway Mow Width','Fairway Mow Intensity','Fairway Firmness','Fairway Roll','Fairway Start','Fairway End','Fairway Edge'],
 gr:['Green Size','Green Slope','Green Texture','Green Fringe Texture','Green Mow Width','Green Mow Intensity','Green Firmness','Green Speed','Green Fringe Width','Green Bunkers','Green Flag'],
 ro:['Light Rough Width','Light Rough Texture','Light Rough Firmness','Light Rough Roll','Heavy Rough Width','Heavy Rough Texture','Heavy Rough Firmness','Heavy Rough Roll'],
 bu:['Bunker Texture','Bunker Firmness','Bunker Roll','Bunker Mask','Bunker High-Res Stamping','Bunker Base Depth','Bunker Lip Depth','Bunker Lip Start','Bunker Lip Steepness','Bunker Default Pot'],
 tm:['Tee Box Size','Tee Shape','Tee Texture','Tee Marker Width','Tee Marker',...TSETS]};
// Terrain Firmness isn't shown (owner, Dec 7 2026: no game slider; 100 written in Brush Test changed no bounce or roll);
// it stays in GL so the CSV columns don't move
const gfields=([,k,re])=>GPO[k]||['Theme',...GL].filter(l=>re.test(l)&&l!='Terrain Firmness');
const glab=l=>GLAB[l]||l.replace(/^(Fairway|Green) Mow/,'Mow').replace('Terrain Water','Water Level').replace(/^(Terrain|Green|Tee) (?!Texture)/,'');
const gstore={get(){try{return JSON.parse(localStorage.getItem('okw-game')||'{}')}catch{return {}}},set(v){try{localStorage.setItem('okw-game',JSON.stringify(v))}catch{}}};
// TGC alignment (owner, Dec 1 2026: "recorded in the page when I run bunker check", no rebuild or publish): the published
// offset (c.al, alignment.py) is the base; a newer bunker check read in his browser is saved with his Game tab values
// ('okw-game', so the GitHub sync carries it to his other devices) as Align E/W, Align N/S and these details (ALX).
// A published check as new or newer wins, and the browser copy is dropped (alprune()).
const ALX=['Align Checked','Align Bunkers','Align File'],ALL=['Align E/W','Align N/S',...ALX];
// Tee Shape: only for fantasy courses (owner, Dec 3 2026: he always uses the rectangle), so always "n/a". Same for the
// generator sizes (owner, Dec 4 2026: Tee Box Size, Fairway/Rough Widths, Green Size only shape courses the game makes
// for you; 0 in all his files): n/a unless the file or his sheet has a value (kept for the odd course and fantasy use)
const GNA=['Tee Shape',...GSIZE.map(x=>x[0])];
// Game defaults when nothing is recorded (owner, Dec 7 2026, every course): Fringe Width 50 (the game's own, file -1 = never
// set; his Brush Test: 25 = 0.6, the fringe grows INWARD over the green shape), Default Pot Bunker Off (when a course has no file).
const GDEF={'Green Fringe Width':'50','Bunker Default Pot':'Off'};
const gbase=c=>{const g=c.gm||{},a=c.al,s=Object.fromEntries(g.set||[]);for(const k in GDEF)if(s[k]==null||s[k]==='')s[k]=GDEF[k];if(s['Green Texture']!=null&&s['Green Texture']!=='')s['Tee Texture']=s['Green Texture'];/* one setting in the game (owner's test Dec 8 2026) */return Object.assign(s,{Theme:g.theme??''},Object.fromEntries(GNA.filter(k=>k!='Tee Shape'&&k in s&&!(+s[k]>0)).map(k=>[k,''])),
 a?{'Align E/W':(+a.e||0).toFixed(1),'Align N/S':(+a.n||0).toFixed(1),'Align Checked':a.made||'','Align Bunkers':a.m!=null?String(a.m):'','Align File':a.osm||''}:{})};
// "Use this file" (owner, Dec 24 2026): c.gm.pin = when he pointed this course at its file. Settings typed in this browser BEFORE that are put aside
// (kept in 'okw-game-before-file'), so the file's values show; alignment stays.
function pinprune(c,force){const at=force||c.gm?.pin&&Date.parse(c.gm.pin),all=gstore.get(),m=all[c.s];if(!at||!m)return;let ts=0;try{ts=JSON.parse(localStorage.getItem('okw-sync-ts')||'{}')['okw-game|'+c.s]||0}catch{}
 if(!force&&ts>at+1000)return;const k=Object.keys(m).filter(x=>!/^Align /.test(x));if(!k.length)return;try{const o=JSON.parse(localStorage.getItem('okw-game-before-file')||'{}');o[c.s]=Object.fromEntries(k.map(x=>[x,m[x]]));localStorage.setItem('okw-game-before-file',JSON.stringify(o))}catch{}
 k.forEach(x=>delete m[x]);if(Object.keys(m).length)all[c.s]=m;else delete all[c.s];gstore.set(all)}
const fday=s=>{if(!s)return'';const d=new Date(String(s).replace(' ','T'));return isNaN(d)?String(s):d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})};
// One CSV laid out like Details 25: list holds [course name, value getter] pairs. Columns AH-AK: alignment E/W, N/S, the
// bunker check's date and bunker count (not in his workbook).
function gcsv(list){const q=x=>/[",\r\n]/.test(x)?`"${x.replace(/"/g,'""')}"`:x,row=(n,v,h)=>{const r=Array(Math.max(...GCOL)+1).fill('');r[0]=n;GL.forEach((k,i)=>r[GCOL[i]]=v(k));r[22]=v('Theme');r[35]=h?'Align Checked':fday(v('Align Checked'));r[36]=v('Align Bunkers');return r};
 return [row('Course Name',k=>k.replace('Terrain Water','Terrain Water Level'),1),...list.map(([n,v])=>row(n,v))].map(r=>r.map(x=>q(String(x??''))).join(',')).join('\r\n')+'\r\n'}
// OpenStreetMap check. c.ob is the course's map area [south,west,north,east]; c.osm is what the last
// update_hole_map.py pull used: {at: OpenStreetMap data time, h: [[way id, version, hole number], ...]}.
// Two public Overpass servers are asked at once; the first good answer wins and the other request is cancelled.
const OVERPASS=['https://overpass-api.de/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
async function osmHoles(c){const q=`[out:json][timeout:50];way["golf"="hole"](${c.ob.join(',')});out meta geom;`,stop=new AbortController(),t=setTimeout(()=>stop.abort(),60000);
 try{const d=await Promise.any(OVERPASS.map(async u=>{const r=await fetch(u+'?data='+encodeURIComponent(q),{signal:stop.signal});if(!r.ok)throw new Error(r.status);const j=await r.json();if(!j.elements)throw new Error('bad answer');return j}));
  return d.elements.filter(e=>e.geometry?.length>1).map(e=>{const ref=String(e.tags?.ref??'').split(';')[0],m=ref.match(/(\d+)\s*$/);
   return {id:e.id,v:e.version,ts:e.timestamp,n:m?+m[1]:null,g:e.geometry.map(p=>[p.lat,p.lon])}})}
 finally{clearTimeout(t);stop.abort()}}
function osmCompare(c,ws){const by=new Map(ws.map(w=>[w.id,w])),o=c.osm;
 if(!o)return {found:[...new Set(ws.filter(w=>w.n).map(w=>w.n))].sort((a,b)=>a-b)};
 const mine=new Set(o.h.map(h=>h[0])),r={edited:[],removed:[],added:[]};
 for(const [id,v,n] of o.h){const w=by.get(id);if(!w)r.removed.push({n});else if(w.v!=v)r.edited.push({n,ts:w.ts})}
 r.added=ws.filter(w=>!mine.has(w.id)&&w.n&&w.ts>o.at);return r}
// This course's holes from an OpenStreetMap answer: the lines the last pull used (in this course's numbering),
// plus numbered lines added since. With no pull on record, every numbered line in the area, nearest first.
function osmPick(c,ws,nums,start){const known=new Map((c.osm?.h||[]).map(h=>[h[0],h[2]])),got={},d2=(a,b)=>(a[0]-b[0])**2+((a[1]-b[1])*Math.cos(a[0]*Math.PI/180))**2;
 for(const w of ws){let n=known.get(w.id);if(n==null){if(c.osm&&!(w.ts>c.osm.at))continue;n=w.n}if(!nums.includes(n))continue;
  const d=d2(start(n)||[c.la,c.lo],w.g[0]);if(!got[n]||d<got[n].d)got[n]={g:w.g,d}}
 return Object.fromEntries(Object.entries(got).map(([n,x])=>[n,x.g]))}
// Check my map (owner, Dec 22 2026: checks without Claude): is a course's tracing ready for Full OSM? H: {hole: [[lat,lng],...]},
// S: [{k,g:[[lat,lng],...],t}]. The same check as Build Kit/map_check.py (used by Update Guide): change both together.
function mapCheck(c,H,S){const R=6378137,mc=p=>[p[1]*Math.PI/180*R,R*Math.log(Math.tan(Math.PI/4+p[0]*Math.PI/360))],
  seg=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)},
  ed=r=>r.map((a,i)=>[a,r[(i+1)%r.length]]),ins=(p,r)=>ed(r).reduce((o,[a,b])=>(a[1]>p[1])!=(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]?!o:o,false),
  away=(p,r)=>ins(p,r)?0:Math.min(...ed(r).map(([a,b])=>seg(p,a,b))),
  line=(p,x)=>Math.min(...x.slice(1).map((b,i)=>seg(p,x[i],b))),
  along=x=>{const d=x.slice(1).map((b,i)=>Math.hypot(b[0]-x[i][0],b[1]-x[i][1])),T=d.reduce((a,b)=>a+b,0),o=[x[0]];let i=0,s=0;
   for(let k=1;k<20;k++){const w=T*k/20;while(i<d.length-1&&s+d[i]<w)s+=d[i++];const t=d[i]?(w-s)/d[i]:0;o.push([x[i][0]+t*(x[i+1][0]-x[i][0]),x[i][1]+t*(x[i+1][1]-x[i][1])])}return [...o,x.at(-1)]},
  rng=ns=>{const o=[];for(let i=0;i<ns.length;){let j=i;while(j+1<ns.length&&ns[j+1]==ns[j]+1)j++;o.push(j-i>=2?`${ns[i]}–${ns[j]}`:ns.slice(i,j+1).join(', '));i=j+1}return o.join(', ')},
  card=new Map(c.holes.map(h=>[+h[0],h])),want=c.h||card.size||18,X=new Map(Object.entries(H).filter(([,g])=>g?.length>1).map(([n,g])=>[+n,g.map(mc)]).sort((a,b)=>a[0]-b[0]));
 if(!X.size)return {ready:false,missing:['No holes placed.'],far:[],n:{}};
 const lat=Object.values(H).find(g=>g?.length>1)[0][0],yd=y=>y/1.0936/Math.cos(lat*Math.PI/180);
 // a shape counts when its middle is by one of the holes (a shape numbered with ref: by that hole)
 const mine=S.filter(f=>f.g.length>2).map(f=>({k:f.k,x:f.g.map(mc),ref:parseInt(f.t?.ref)})).filter(f=>{const xs=f.x.map(p=>p[0]),ys=f.x.map(p=>p[1]),m=[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2];
  if(f.ref&&['green','tee','fairway'].includes(f.k)&&X.has(f.ref)&&line(m,X.get(f.ref))<300)return true;return [...X.values()].some(x=>line(m,x)<90)}),
  of=k=>mine.filter(f=>f.k==k).map(f=>f.x),G=of('green'),W=of('fairway'),long=[...card.values()].filter(h=>h[1]>=4).map(h=>+h[0]),all=[...X],
  miss=Array.from({length:want},(_,i)=>i+1).filter(n=>!X.has(n)),nog=all.filter(([,x])=>!G.some(g=>away(x.at(-1),g)<=yd(30))).map(x=>x[0]),
  nof=all.filter(([n,x])=>long.includes(n)&&!along(x).some(p=>W.some(w=>away(p,w)<=yd(10)))).map(x=>x[0]),out=[],s=a=>a.length>1?'s':'';
 if(miss.length)out.push(`Hole${s(miss)} ${rng(miss)} not placed.`);if(nog.length)out.push(`No green at the end of hole${s(nog)} ${rng(nog)}.`);
 if(nof.length)out.push(`No fairway on hole${s(nof)} ${rng(nof)} (par 4s and 5s need one).`);
 const full=!miss.length&&G.length>=want&&(long.length?W.length>=long.length:W.length+of('bunker').length>0);
 if(!out.length&&!full)out.push(G.length<want?`${G.length} greens for ${want} holes: the guide counts one for each hole.`:long.length?`${W.length} fairways for ${long.length} par 4s and 5s: the guide counts one for each.`:'No fairway or bunker anywhere.');
 const len=g=>g.slice(1).reduce((t,b,i)=>t+Math.hypot((b[1]-g[i][1])*111320*Math.cos((b[0]+g[i][0])*Math.PI/360),(b[0]-g[i][0])*110574),0)*1.0936,
  dif=all.map(([n])=>[n,Math.max(0,...(card.get(n)?.[3]||[]).filter(Boolean))]).filter(x=>x[1]).map(([n,y])=>[n,Math.round(len(H[n])-y)]),far=dif.filter(x=>Math.abs(x[1])>15),
  avg=dif.reduce((t,x)=>t+Math.abs(x[1]),0)/(dif.length||1);
 // another course's holes, or numbered wrong (Cedar Valley Augusta's file held International's hole lines, Dec 22 2026)
 if(dif.length>=6&&avg>70)out.unshift(`The holes don't match the scorecard: ${Math.round(avg)} yards off on average. They may be another course's holes, or numbered wrong.`);
 return {ready:full&&!out.length,missing:out,far,n:{holes:X.size,greens:G.length,fairways:W.length,tees:of('tee').length,bunkers:of('bunker').length}}}
// its answer in words (HTML); what: 'Your tracing' / "The guide's map"; next: said after a pass
const mapSays=(r,what,next)=>`<b class="${r.ready?'okm':'bad'}">${r.ready?'Ready for Full OSM ✓':'Not ready for Full OSM.'}</b> `+(r.missing.length?r.missing.map(esc).join(' ')+' ':'')
 +(r.n.holes?`${what}: ${Object.entries(r.n).map(([k,v])=>`${v} ${v==1?k.slice(0,-1):k}`).join(', ')}.`:'')
 +(r.far.length?` More than 15 yards off the card (your call): ${r.far.map(([n,d])=>`hole ${n} ${d>0?'+':'−'}${Math.abs(d)}`).join(', ')}.`:'')+(r.ready&&next?' '+next:'');
// the course page's button: this device's tracing, or the guide's own map when nothing is traced here
async function mapCheckPage(c){const st=$('osmst'),b=$('mapck');st.hidden=false;b.disabled=true;st.textContent='Checking…';
 try{const t=await TRACE.get(c.s);
  if(t?.f?.length)st.innerHTML=mapSays(mapCheck(c,t.h||{},t.f),'Your tracing','To put it in the guide: Save for TGC in the Map Editor, then drop the file on Update Guide on your PC.');
  else{const g=c.gj?await fetch(`files/geojson/${c.s}.geojson`).then(r=>{if(!r.ok)throw 0;return r.json()}):{features:[]},H={},S=[],sw=q=>[q[1],q[0]];
   for(const f of g.features){const p=f.properties,o=f.geometry;if(p.kind=='hole'&&o.type=='LineString')H[parseInt(p.ref)]=o.coordinates.map(sw);else if(o.type=='Polygon')S.push({k:p.kind,g:o.coordinates[0].slice(0,-1).map(sw),t:p})}
   st.innerHTML='No shapes traced on this device, so this is the map in the guide now. '+mapSays(mapCheck(c,H,S),"The guide's map")}}
 catch(e){st.textContent=typeof e=='string'?e:"Couldn't check the map. Reload the page and try again."}finally{b.disabled=false}}
async function osmCheck(c){const st=$('osmst'),b=$('osmck'),day=t=>new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}),rng=ns=>{const o=[];for(let i=0;i<ns.length;){let j=i;while(j+1<ns.length&&ns[j+1]==ns[j]+1)j++;o.push(j-i>=2?`${ns[i]}–${ns[j]}`:ns.slice(i,j+1).join(', '));i=j+1}return o.join(', ')},
  list=a=>rng([...new Set(a.map(x=>x.n).filter(n=>n!=null))].sort((x,y)=>x-y)),s=a=>a.length>1?'s':'';
 st.hidden=false;if(window.OKW_PREVIEW){st.textContent="The OpenStreetMap check can't reach OpenStreetMap from this preview. It works on the website and the local test site.";return}
 b.disabled=true;st.textContent='Checking OpenStreetMap… (this can take up to a minute when its servers are busy)';
 try{const r=osmCompare(c,await osmHoles(c));let msg,ch=false;
  // made with Update Guide from his own file (Dec 22 2026): no update request, it would swap his map for OpenStreetMap's
  if(c.own)msg=`This map was made from your own map file, so there's nothing to compare. ${r.found.length?`OpenStreetMap has holes ${rng(r.found)} here too.`:'OpenStreetMap has no holes here.'}`;
  else if(!c.osm){if(!r.found.length)msg='No holes in OpenStreetMap here yet.';else{ch=true;msg=c.mapped?`This map has no record of which OpenStreetMap lines it came from, so it can't be compared. OpenStreetMap has numbered hole lines in this area: ${rng(r.found)}.`:`OpenStreetMap has numbered hole lines in this area (${rng(r.found)}) that this map doesn't use yet.`}}
  else{const p=[];if(r.added.length)p.push(`new hole line${s(r.added)} ${list(r.added)}`);if(r.edited.length)p.push(`hole${s(r.edited)} ${list(r.edited)} changed`);if(r.removed.length)p.push(`hole${s(r.removed)} ${list(r.removed)} removed`);
   const last=[...r.added,...r.edited].map(x=>x.ts).sort().pop();
   if(p.length){ch=true;msg=`OpenStreetMap has changes: ${p.join(', ')}${last?` (latest ${day(last)})`:''}.`}else msg=`Up to date: no changes to these holes in OpenStreetMap since ${day(c.osm.at)}.`}
  st.innerHTML=esc(msg)+(ch?` <button class="btn" id="osmcp" type="button">Copy update request</button> <small>Paste it to Claude to redraw this map from OpenStreetMap.</small>`:'');
  if(ch)$('osmcp').onclick=async()=>{const t=`/updatecourse ${c.s}`;try{await navigator.clipboard.writeText(t);$('osmcp').textContent='Copied'}catch{prompt('Copy this and paste it to Claude:',t)}}}
 catch{st.textContent="Couldn't get an answer from OpenStreetMap. Its servers may be busy; try again in a few minutes."}finally{b.disabled=false}}
function fileout(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
// What uses the meter (owner, Dec 27 2026: costs in every app): c.mt = Build Kit\meter.py short(): what he placed, priced by the game's own numbers; drawn walls by their posts
const mpct=x=>x>=10?x.toFixed(1)+'%':x>=.1?x.toFixed(2)+'%':x>0?'under 0.1%':'0%',mwhole=m=>`about ${Math.min(100,Math.round(m.t))}%`;
function meterBox(c){const m=c.mt;if(!m||!m.k.length)return '';const mx=Math.max(...m.k.map(r=>r[2]),.01);
 return `<section class="gp mt"><h3>What uses the meter</h3><p class="mtp"><b>${mpct(m.p)}</b> of the Objects meter is things you placed. With the ground and the course shapes, ${mwhole(m)}.</p>
 <table class="mtt"><tbody>${m.k.map(([k,n,p])=>`<tr><th scope="row">${esc(k)}</th><td>${n?n.toLocaleString():''}${k=='Walls and fences'&&m.l.length?(n?' + lines':'lines'):''}</td><td class="mb"><i style="width:${p/mx*100}%"></i></td><td>${mpct(p)}</td></tr>`).join('')}</tbody></table>
 ${m.l.length?`<h4>Walls and fences drawn as lines</h4><table class="mtt"><tbody>${m.l.map(([n,y,q,p])=>`<tr><th scope="row">${esc(n)}</th><td>${y.toLocaleString()} yd</td><td class="mq">${q.toLocaleString()} posts</td><td>${mpct(p)}</td></tr>`).join('')}</tbody></table>`:''}
 <p class="pnote">Counted from ${esc(m.f[0])} (saved ${fday(m.f[1])}). Prices are the game's own; a drawn wall costs only its posts, and pickets count one by one. The ground is a rough estimate (up to 7 points off your meter so far), so the meter in the game has the last word.${m.a?` ${m.a} fill area${m.a==1?' is':'s are'} not priced: the file doesn't say how many plants stand in ${m.a==1?'it':'them'}.`:''}${m.n?` ${m.n.toLocaleString()} copies have no price in the game.`:''}</p></section>`}
// Read only since Dec 27 2026 (owner: he changes settings in the Course Editor or the game; the course file is the truth). This browser keeps only the alignment and which file the course follows;
// anything typed here before that is ignored.
const GKEEP=/^(Align |Use File$)/,gmine=c=>Object.fromEntries(Object.entries(gstore.get()[c.s]||{}).filter(([k])=>GKEEP.test(k)));
// pictures of textures, flags, tee markers, themes and backdrops (data/game_pics.json, build_site.py gamepics(); owner, Dec 27 2026): every one the
// game has, hidden ones too, so whatever the Course Editor puts in a course shows. 0 / Theme = the theme's own texture.
const GPB='',GPX={};
const gpicload=()=>GPX.p??=fetch(GPB+'data/game_pics.json').then(r=>r.ok?r.json():null).catch(()=>null).then(j=>GPX.j=j);
const gpic=(k,v,th)=>{const j=GPX.j;v=String(v??'').trim();if(!j||!v)return null;const t=j.t[th]||{};if(k=='Tee Texture')k='Green Texture';if(k=='Backdrop')return t.Backdrop?.[v]||null;
 if(v=='Theme'||(v=='0'&&/ Texture$/.test(k)))return t[k]?[...t[k],1]:null;return j.k[k.replace(/^Path Slot \d$/,'Path Slot')]?.[v]||j.a[v]||(GPX.m??=Object.fromEntries(Object.values(j.a).map(p=>[p[1],p])))[v]||null};
function game(c){const g=c.gm||{},base=gbase(c),mine=gmine(c),val=k=>String(k in mine?mine[k]:base[k]??'');
 const pub={you:'Published by Oklahoma Course Workshop',others:'Published by another designer'}[g.pub]||'Not published yet';
 const lab=glab;
 const field=k=>{const id='g-'+k.replace(/ /g,'-').toLowerCase();return `<div${isdf(c,k,mine)?' class="df"':''}><label for="${id}">${esc(lab(k))}</label>${k=='Theme'?`<select id="${id}" data-k="Theme"><option value="">Not set</option>${(!val(k)||THEMES.includes(val(k))?THEMES:[val(k),...THEMES]).map(t=>`<option${t==val(k)?' selected':''}>${esc(t)}</option>`).join('')}</select>`
  :(val(k)&&/ Texture$|^Green Flag$|^Tee Marker$/.test(k)&&isNaN(val(k)))||/Fringe Texture$|^Terrain Ground/.test(k)?`<input id="${id}" data-k="${esc(k)}" type="text" title="${esc(val(k))}" value="${esc(val(k))}">`  /* a hidden texture, flag or marker: its name */
  :GOPT[k]?`${TSETS.includes(k)?`<i class="tsw" style="background:${GTCOL[val(k)]||'transparent'}" aria-hidden="true"></i>`:''}<select id="${id}" data-k="${esc(k)}"><option value="">Not set</option>${(!val(k)||GOPT[k].includes(val(k))?GOPT[k]:[val(k),...GOPT[k]]).map(t=>`<option${t==val(k)?' selected':''}>${esc(t)}</option>`).join('')}</select>`
  :/Depth$/.test(k)?`<input id="${id}" data-k="${esc(k)}" type="number" inputmode="decimal" min="0" max="100" step="0.1" value="${esc(val(k))}">`
  :/^Align /.test(k)?`<input id="${id}" data-k="${esc(k)}" type="number" inputmode="decimal" min="-50" max="50" step="0.1" value="${esc(val(k))}">`
  :/^(Light Time|Path Slot |Green Speed$|Tee (Shape|Color)$)/.test(k)?`<input id="${id}" data-k="${esc(k)}" type="text"${k=='Tee Shape'?' placeholder="n/a"':''}${/^Path Slot/.test(k)?` data-b="${esc(val(k.replace('Slot','Blend')))}"`:''} value="${esc(val(k))}">`
  :GSIZE.some(x=>x[0]==k)?`<input id="${id}" data-k="${esc(k)}" type="number" inputmode="decimal" min="0" max="200" step="0.1" placeholder="n/a" value="${esc(val(k))}">`
  :k=='Light Orientation'?`<input id="${id}" data-k="${esc(k)}" type="number" inputmode="decimal" min="-360" max="360" step="0.1" value="${esc(val(k))}">`
  :k=='Light Inclination'?`<input id="${id}" data-k="${esc(k)}" type="number" inputmode="decimal" min="0" max="90" step="0.1" value="${esc(val(k))}">`
  :`<input id="${id}" data-k="${esc(k)}" type="number" inputmode="numeric" min="${k=='Backdrop'?1:0}" max="${k=='Backdrop'?6:100}" step="1" value="${esc(val(k))}">`}${c.gm?.df?.includes(k)?'<span class="dft" title="Never set in the course file, so the game uses its own value">(default)</span>':''}</div>`};
 // Alignment adds the bunker check's date and bunker count, what to do with the numbers, and (PC) Read bunker check and
 // the HD Courses folder link (alwire())
 const PC=!matchMedia('(hover:none)').matches,canDir=PC&&!window.OKW_PREVIEW&&'showDirectoryPicker' in window;
 const alx=()=>`<p class="alc">Checked <output id="g-al-ck"></output> · bunkers <output id="g-al-bk"></output></p>
  <p class="alnote" id="alnote"></p>${PC&&!window.OKW_PREVIEW?`<p class="albtn"><button type="button" class="btn sm" id="alread">Read bunker check</button>${canDir?'<button type="button" class="btn sm" id="aldir"></button>':''}</p><p class="alst" id="alst" role="status"></p>`:''}`;
 // Paths: the five slots' textures, then a small table of what each kind of path uses (width and edge in yards)
 const sl=(k,edge)=>`<select data-k="${esc(k)}" aria-label="${esc(k.replace(/^Path /,''))}"><option value=""></option>${[1,2,3,4,5].map(i=>`<option value="${i}"${val(k)==i?' selected':''}>${CIRC[i]}</option>`).join('')}${edge?`<option value="None"${val(k)=='None'?' selected':''}>—</option>`:''}</select>`;
 const yd=k=>`<input data-k="${esc(k)}" aria-label="${esc(k.replace(/^Path /,''))} (yd)" type="number" inputmode="decimal" min="0" max="50" step="0.1" value="${esc(val(k))}">`;
 // Lighting (owner, Dec 4 2026): he works greens with the time dark and has nearly published dark courses, so anything
 // but 12:00 PM gets a red line (pcheck); Build Kit\Publish Check.bat sets it back to exactly 12:00
 const ptab=k=>k=='li'?'<p class="pchk" id="lchk" role="status"></p>':k!='pa'?'':`<table class="pt"><thead><tr><th></th><th>Width</th><th>Edge</th><th>Slot</th><th>Edge</th></tr></thead><tbody>${PKINDS.map(([n,s])=>`<tr data-p="${n}"><th scope="row">${s}</th><td>${yd(`Path ${n} Width`)}</td><td>${yd(`Path ${n} Edge`)}</td><td>${sl(`Path ${n} Slot`)}</td><td>${sl(`Path ${n} Edge Slot`,1)}</td></tr>`).join('')}</tbody></table>`;
 const panel=s=>`<section class="gp ${s[1]}${s[1]=='al'?'':' ro1'}"><h3>${s[0]}</h3>${((h)=>s[1]=='al'?h:h.replace(/<(input|select) /g,'<$1 disabled '))(`${gfields(s).map(field).join('')}${ptab(s[1])}`)}</section>`;
 const col=ks=>GS.filter(s=>ks.includes(s[1])).map(panel).join('');
 // his build from above, turned to match the real course, with a switch to the USGS aerial of the same ground
 // (build_pictures.py, owner Nov 19 2026); tapping the picture opens it full size
 const bp=c.bp,bpd=bp&&new Date(bp.d+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
 const fig=bp?`<figure class="bp"><div class="bpsw" role="group" aria-label="Picture"><button type="button" class="on" aria-pressed="true" data-i="img/builds/${c.s}.jpg">Your 2K25 build</button><button type="button" aria-pressed="false" data-i="img/builds/${c.s}-a.jpg">Real course (USGS aerial)</button></div>
 <a id="bpa" href="img/builds/${c.s}.jpg" target="_blank" rel="noopener"><img id="bpi" src="img/builds/${c.s}.jpg" width="${bp.w[0]}" height="${bp.w[1]}" alt="Top-down picture of the PGA Tour 2K25 build of ${esc(c.n)}" loading="lazy"></a>
 <figcaption>Built in PGA Tour 2K25 by Bamamba85 · <b>${esc(bp.n)}</b> · ${bpd}. Tap the picture to open it full size.</figcaption></figure>`:'';
 return `<div class="gh"><h2>PGA Tour 2K25</h2><span>${pub}</span></div>${fig}
 <div class="gt"><button type="button" class="btn" id="gdl">Download Game Setting (CSV)</button>${PC&&!window.OKW_PREVIEW&&'DecompressionStream' in window?`<button type="button" class="btn" id="grc" title="See this course's 2K25 files and pick the one the guide follows">Choose file</button>${canDir?'<button type="button" class="btn" id="gcf"></button>':''}`:''}<button type="button" class="btn" id="grs" hidden>Undo my alignment</button><span id="gst" role="status"></span></div>
 <div class="grq" id="grq" role="status" hidden></div>
 <p class="gdisp"><b>Display only.</b> Nothing here changes your course. To change it, use the Course Editor or the game.</p>
  <div class="gsamp" id="gsamp" role="status" hidden></div><div id="gtl"></div><div class="gpx">${pother(val('Path Other'))}<p class="pchk" id="pchk" role="status"></p><p class="pnote" data-more hidden>Widths in yards. Named by size, whatever the slot: lines 10 yd and wider are streets, 4 to 10 roads (under 60 m with a free end: driveways), 2.5 to 4 cart paths, narrower sidewalks; filled areas are parking, unless a road runs into them (cul-de-sacs). Standard: sidewalk 2.0 / 2.5, cart path 3.0 / 3.3, driveway 6.0 / none (7.0 for house #118, the two-car brick), road 5.0 / 5.5, parking 2.0 / 2.5. Each row shows the most used setting. ① sits on top of everything, ⑤ under everything, so an edge goes in a lower slot than its path.</p></div><section class="gs gal"><h3>Alignment</h3><div id="altg"></div>${alx()}</section><div id="gtm"></div>
  <div class="gc" hidden>${GS.map(panel).join('')}</div>
 <p class="gn">${g.from=='tool'?`These are the TGC tool's starting settings, read from your LIDAR Done file${g.file?` (${esc(g.file)})`:''}. Texture 0 means the theme's own texture. They change when you save the course from the game.`:g.typed?'Typed in by hand: there is no course file to read for this one yet.':g.set&&g.set.length?`Read from the course file <b>${esc(g.src?.[0]||'')}</b>${g.src?` (saved ${fday(String(g.src[1]).length==10?g.src[1]+' 12:00':g.src[1])})${g.pin?', the file you picked':''}`:''}. Textures are the numbers in each picker (0 = the theme\'s own); hidden ones show their name.`:'No 2K25 course file for this one yet.'} To change a setting, use the Course Editor or the game, then run Update Numbers.</p>`}
// The printed build sheet's 2K25 block (owner, Nov 8 2026): every game setting as plain text, values as the Game tab
// shows them in this browser (✱ = changed here, not yet in the guide); blank lines to write on when there's none.
// Dec 3 2026: same boxes and order as the Game tab's panels (gfields), then path slots and paths.
const GPRINT=[...GS.filter(s=>!['pa','al'].includes(s[1])).map(s=>[s[0],gfields(s).map(k=>[k=='Theme'?'':glab(k),k])]),
 ['Slots',[1,2,3,4,5].map(i=>[CIRC[i],'Path Slot '+i])],['Paths',PKINDS.map(([k,s])=>[s,'='+k])],
 ['Alignment',[['E/W','Align E/W'],['N/S','Align N/S'],['checked','Align Checked']]]];
// TGC Designer Tools hole name filter (owner, Nov 11 2026): only for courses with other courses' holes nearby
// (osm_check.py -> data/tgc_filter.json -> c.tgc). The tool keeps holes whose OpenStreetMap `name` contains the
// filter text and needs plain hole numbers; this says what to type, or what to fix in OpenStreetMap first.
const TGCST={ready:'Ready',names:'Needs hole names',refs:'Needs plain hole numbers',clash:'Needs different hole names'};
// Show LIDAR (owner, Nov 17 2026): asks USGS's tile index (TNM, from the browser) which point-cloud tiles lie under
// the course, draws the listed ones (yellow) and the survey's other tiles (white) over the holes, numbered the same
// way as Build Kit/lidar_map.py (per survey, north-west first), and marks hole parts no listed tile covers (magenta).
// It only shows; changing the list is done with Claude ("check lidar <course>").
const TNM='https://tnmaccess.nationalmap.gov/api/v1/products';let lm;
async function lidarCheck(c){const box=$('lidbox'),st=$('lidst'),b=$('lidck');
 if(!box.hidden&&lm){box.hidden=true;b.setAttribute('aria-pressed','false');return}
 box.hidden=false;b.setAttribute('aria-pressed','true');if(lm){lm.invalidateSize();return}
 st.textContent='Asking USGS which tiles cover the course…';
 if(!await loadLeaflet()){st.textContent="The map library didn't load. Check the internet connection and try again.";return}
 let g=null;if(c.gj)try{g=await fetch(`files/geojson/${c.s}.geojson`).then(r=>r.json())}catch{}
 // what the tiles must cover: points along the holes and on the greens, tees and fairways (as lidar_map.py)
 const pts=[];for(const f of g?.features||[]){const k=f.properties.kind,t=f.geometry.type,cs=f.geometry.coordinates;if(!['hole','green','tee','fairway'].includes(k))continue;
  const rings=t=='LineString'?[cs]:t=='Polygon'?[cs[0]]:t=='MultiPolygon'?cs.map(q=>q[0]):[];
  for(const r of rings){for(let i=0;i+1<r.length;i++){const[x0,y0]=r[i],[x1,y1]=r[i+1],n=Math.max(1,Math.floor(Math.hypot((x1-x0)*92000,(y1-y0)*111320)/10));for(let j=0;j<n;j++)pts.push([x0+(x1-x0)*j/n,y0+(y1-y0)*j/n])}if(r.length)pts.push(r[r.length-1].slice(0,2))}}
 let need;if(pts.length){const lo=pts.map(p=>p[0]),la=pts.map(p=>p[1]),m=60/111320,mx=m/Math.cos(la[0]*Math.PI/180);need=[Math.min(...lo)-mx,Math.min(...la)-m,Math.max(...lo)+mx,Math.max(...la)+m]}
 else need=[c.ob[1],c.ob[0],c.ob[3],c.ob[2]];
 const items=[];try{for(let off=0;;off+=200){const q=new URLSearchParams({datasets:'Lidar Point Cloud (LPC)',bbox:[need[0]-.01,need[1]-.01,need[2]+.01,need[3]+.01].map(v=>v.toFixed(6)).join(','),max:200,offset:off,outputFormat:'JSON'});
  const j=await fetch(`${TNM}?${q}`).then(r=>{if(!r.ok)throw 0;return r.json()});items.push(...(j.items||[]));if(off+200>=(j.total||0))break}}
 catch{st.textContent="USGS didn't answer. Its tile index is sometimes busy; try again in a few minutes.";return}
 const P={};for(const it of items){if(!['LAZ',''].includes((it.format||'').toUpperCase()))continue;const m=(it.downloadURL||'').match(/\/Projects\/([^/]+)\/(?:[^/]+\/)?(?:LAZ|laz)\//);if(!m)continue;(P[m[1]]=P[m[1]]||[]).push({t:it.title,u:it.downloadURL,b:it.boundingBox})}
 for(const ts of Object.values(P)){ts.sort((a,b)=>-Math.round(a.b.maxY*1e3)+Math.round(b.b.maxY*1e3)||a.b.minX-b.b.minX);ts.forEach((t,i)=>t.n=i+1)}
 const inside=(b,p,buf=0)=>p[0]>=b.minX-buf/92000&&p[0]<=b.maxX+buf/92000&&p[1]>=b.minY-buf/111320&&p[1]<=b.maxY+buf/111320,
  share=bs=>pts.length?pts.filter(p=>bs.some(b=>inside(b,p))).length/pts.length:0,near=ts=>ts.filter(t=>pts.some(p=>inside(t.b,p,30)));
 const mine=new Set(c.lidar.map(f=>f.u)),pj=Object.keys(P).find(k=>P[k].some(t=>mine.has(t.u)))||null,listed=pj?P[pj].filter(t=>mine.has(t.u)):[];
 const bb=t=>[[t.b.minY,t.b.minX],[t.b.maxY,t.b.maxX]],all=L.latLngBounds([[need[1],need[0]],[need[3],need[2]]]);for(const t of listed)all.extend(bb(t));
 lm=L.map('lidmap',{dragging:true,scrollWheelZoom:false,maxZoom:18,zoomSnap:.25});lm.fitBounds(all,{padding:[6,6]});imagery(lm,18);
 const view=all.pad(.35);
 const tl=L.layerGroup().addTo(lm),lab=(t,on)=>L.marker([(t.b.minY+t.b.maxY)/2,(t.b.minX+t.b.maxX)/2],{interactive:false,keyboard:false,icon:L.divIcon({className:'',html:`<div class="ltn${on?' on':''}">${t.n}</div>`,iconSize:[40,30],iconAnchor:[20,15]})});
 // tiles and files point at each other (owner, Nov 17 2026): a compact numbered list of the listed files sits right
 // under the map, the file table below gets the same numbers, and pointing at a tile or a file lights up both.
 // The highlight is its own layer that ignores the mouse (restyling the tile itself fought the pointer).
 const nm=t=>t.t.replace('USGS Lidar Point Cloud ',''),R=new Map(),rows=new Map(),lis=new Map(),note=$('lidnote'),fl=$('lidfiles');
 for(const tr of fl?fl.querySelectorAll('tbody tr'):[]){const a=tr.querySelector('a');if(a)rows.set(a.getAttribute('href'),tr)}
 const hl=L.rectangle([[0,0],[0,0]],{color:'#fff700',weight:6,fillColor:'#fff700',fillOpacity:.3,interactive:false});
 const hot=(t,on,from)=>{const r=R.get(t.u);if(on&&r)hl.setBounds(r.b).addTo(lm);else hl.remove();
  rows.get(t.u)?.classList.toggle('lhot',on);lis.get(t.u)?.classList.toggle('lhot',on);
  if(on&&from=='row'&&r&&!lm.getBounds().contains(r.b))lm.panTo(r.b.getCenter());
  note.textContent=on?`Tile ${t.n}: ${nm(t)}${rows.has(t.u)?(from=='tile'?' (click to download)':''):', not in this course\'s list'}`:''};
 if(pj)for(const t of P[pj]){const on=mine.has(t.u);if(!on&&!view.intersects(bb(t)))continue;
  const rect=L.rectangle(bb(t),on?{color:'#FFD600',weight:3,fillColor:'#FFD600',fillOpacity:.14}:{color:'#fff',weight:1.5,opacity:.8,fillOpacity:0}).bindTooltip(nm(t)).addTo(tl);
  R.set(t.u,{b:L.latLngBounds(bb(t))});lab(t,on).addTo(tl);
  rect.on('mouseover',()=>hot(t,true,'tile'));rect.on('mouseout',()=>hot(t,false,'tile'));
  // click a yellow tile to download its file (owner liked it): started after the click is fully over, so the map
  // is never left mid-drag (Leaflet sends no click after a drag, so dragging the map doesn't download)
  if(on&&rows.has(t.u))rect.on('click',()=>setTimeout(()=>{const a=document.createElement('a');a.href=t.u;a.download='';document.body.append(a);a.click();a.remove();note.textContent=`Downloading tile ${t.n}: ${nm(t)}`},50))}
 if(pj){const num=new Map(P[pj].map(t=>[t.u,t])),mb=new Map(c.lidar.map(f=>[f.u,f.mb]));
  // the compact list under the map: tile number, the tile's short name and size, each a download link
  const ls=[...rows.keys()].filter(u=>num.has(u)).map(u=>num.get(u)).sort((a,b)=>a.n-b.n);
  $('lidlist').innerHTML=ls.map(t=>`<a href="${esc(t.u)}" data-u="${esc(t.u)}"><span class="ltag">${t.n}</span>${esc(nm(t).split(' ').pop())}<small>${mb.get(t.u)??''} MB</small></a>`).join('');
  for(const a of $('lidlist').children){const t=num.get(a.dataset.u);lis.set(t.u,a);a.onmouseenter=()=>hot(t,true,'row');a.onmouseleave=()=>hot(t,false,'row')}
  // the file table below: same numbers, same order (files no tile here covers stay last)
  if(fl){const tb=fl.querySelector('tbody');
   for(const[u,tr]of rows){const t=num.get(u);if(!t)continue;const td=tr.cells[0];td.querySelector('.ltag')?.remove();td.insertAdjacentHTML('afterbegin',`<span class="ltag">${t.n}</span>`);
    tr.onmouseenter=()=>hot(t,true,'row');tr.onmouseleave=()=>hot(t,false,'row')}
   [...rows.entries()].sort((a,b)=>(num.get(a[0])?.n??1e9)-(num.get(b[0])?.n??1e9)).forEach(([,tr])=>tb.append(tr))}}
 for(const f of g?.features||[]){if(f.properties.kind!='hole'||f.geometry.type!='LineString')continue;const p=f.geometry.coordinates.map(q=>[q[1],q[0]]);
  L.polyline(p,{color:'#000',opacity:.55,weight:5,interactive:false}).addTo(lm);L.polyline(p,{color:'#ff463c',weight:2.5,interactive:false}).addTo(lm)}
 const lb=listed.map(t=>t.b),miss=pts.filter(p=>!lb.some(b=>inside(b,p)));
 for(const p of miss.filter((_,i)=>i%2==0))L.circleMarker([p[1],p[0]],{radius:3,stroke:false,fillColor:'#ff00dc',fillOpacity:1,interactive:false}).addTo(lm);
 lm.on('click',()=>lm.scrollWheelZoom.enable());lm.on('mouseout',()=>lm.scrollWheelZoom.disable());
 const cov=share(lb),yr=k=>Math.max(0,...(k.match(/(?<!\d)20\d\d(?!\d)/g)||[]).map(Number),...((k.match(/_D(\d\d)\b/)||[])[1]?[2000+ +k.match(/_D(\d\d)\b/)[1]]:[]));
 const other=Object.keys(P).filter(k=>k!=pj).map(k=>({k,n:near(P[k]).length,s:share(near(P[k]).map(t=>t.b))})).filter(o=>o.n).sort((a,b)=>yr(b.k)-yr(a.k));
 const pc=x=>Math.round(x*100)+'%',lines=[];
 if(!pts.length)lines.push('<b>No hole map yet</b>, so there is nothing to measure against. Check the LIDAR with Claude once the holes are drawn.');
 else if(!pj)lines.push('<b>None of the listed tiles were found</b> in the USGS index for this spot.');
 else lines.push(`The <b>${listed.length} listed ${listed.length==1?'tile':'tiles'}</b> (yellow, survey ${esc(pj)}) cover <b>${pc(cov)}</b> of the holes, greens, tees and fairways.`);
 // no "more than 6 tiles" warning since Nov 24 2026 (owner: Beta 8.5 on his Windows 11 PC built Battle Creek from 12)
 if(pts.length&&pj&&cov<.99)lines.push('<span class="lw">Magenta dots: parts of the course no listed tile covers.</span>');
 if(other.length)lines.push('Other surveys here: '+other.map(o=>`${esc(o.k)} (${yr(o.k)||'year?'}) covers ${pc(o.s)} with ${o.n} ${o.n==1?'tile':'tiles'}`).join('; ')+'.');
 lines.push(`Not right? Tell Claude <button type="button" class="btn sm" id="lidcp">Copy “check lidar ${esc(c.n)}”</button>`);
 st.innerHTML=lines.map(l=>`<span>${l}</span>`).join('');
 $('lidcp').onclick=async()=>{const t=`check lidar ${c.n}`;try{await navigator.clipboard.writeText(t);$('lidcp').textContent='Copied'}catch{$('lidcp').textContent=t}}}
function tgcbox(c){const t=c.tgc;if(!t)return'';const pl=s=>/[-,]/.test(s);
 const near=[...t.near.map(n=>n.replace(' - ',' – ')),...(t.unl?[`${t.unl} hole${t.unl>1?'s':''} not in the guide`]:[])].join(', ');
 const say=t.st=='ready'?`<p>Type <code>${esc(t.f)}</code> in the hole name filter. It matches all ${t.holes} holes here and none nearby.</p>`
  :t.st=='names'?`<p>Hole${pl(t.miss)?'s':''} ${esc(t.miss)} ${pl(t.miss)?'have':'has'} no <code>name</code> tag in OpenStreetMap, so the filter would skip ${pl(t.miss)?'them':'it'}. Add <code>name=${esc(t.ex)}</code> (and so on) in JOSM, then type <code>${esc(t.f)}</code> in the filter.</p>`
  :t.st=='refs'?`<p>Hole${pl(t.bad)?'s':''} ${esc(t.bad)} ${pl(t.bad)?'have':'has'} a hole number (<code>ref</code>) or par the tool can't read. Make ${pl(t.bad)?'each':'it'} a plain number in JOSM.</p>`
  :`<p>No text is in every hole name here and in none of the nearby ones. Rename this course's holes (e.g. <code>${esc(t.ex)}</code>).</p>`;
 return `<div class="tgcf ${t.st=='ready'?'ok':'todo'}"><h3>TGC hole name filter <span class="chip">${TGCST[t.st]||''}</span></h3>${say}<p class="tgn">Other holes nearby: ${esc(near)}.</p></div>`}
// TGC alignment offset: the course-wide shift from its latest bunker check, in words ("1.0 m east, 0.5 m south")
const alt=a=>{const w=(v,p,q)=>`${Math.abs(v).toFixed(1)} m ${v<0?q:p}`;return +a.e||+a.n?`${w(+a.e,'east','west')}, ${w(+a.n,'north','south')}`:'none'};
// The offset as the Game tab shows it: the browser's newer reading, else the published one ({e,n,made,m,osm,here})
function alcur(c){const m=gstore.get()[c.s]||{},b=gbase(c),v=k=>k in m?m[k]:b[k]??'';
 return {e:v('Align E/W'),n:v('Align N/S'),made:v('Align Checked'),m:v('Align Bunkers'),osm:v('Align File'),here:'Align Checked' in m}}
// A published bunker check as new as the browser's (after a rebuild and publish) replaces the browser's copy
function alprune(c){const all=gstore.get(),m=all[c.s];if(!m||!m['Align Checked']||!c.al?.made||c.al.made<m['Align Checked'])return;
 for(const k of ALL)delete m[k];if(!Object.keys(m).length)delete all[c.s];gstore.set(all)}
// Save a bunker check (the file bunker_check.py writes) as this course's offset in this browser. Values the guide
// already has aren't stored twice.
function alrec(c,d,fname){const all=gstore.get(),m=all[c.s]||{},b=gbase(c);
 const put={'Align E/W':(+d.course_shift_e||0).toFixed(1),'Align N/S':(+d.course_shift_n||0).toFixed(1),'Align Checked':d.made||'','Align Bunkers':d.measured!=null?String(d.measured):'','Align File':d.osm||fname||''};
 const same=c.al&&put['Align Checked']==(c.al.made||'');
 for(const k of ALL){if(same||put[k]===String(b[k]??''))delete m[k];else m[k]=put[k]}
 if(!same&&!m['Align Checked'])m['Align Checked']=put['Align Checked']||new Date().toISOString().slice(0,16).replace('T',' ');
 if(Object.keys(m).length)all[c.s]=m;else delete all[c.s];gstore.set(all)}
// Is a bunker check file this course's? Its .osm named "<slug> tgc.osm" settles it; else the HD Courses folder name,
// written like import_game_settings.norm() (c.alk.n, made by build_site.py). 'yes', 'no' (another course's), or 'maybe'.
const ALAB={gc:'golf course',cc:'country club',gcc:'golf country club',gac:'golf athletic club',st:'state',natl:'national',intl:'international',fgc:'family golf course',rgc:'golf course'},
 ALSTOP=new Set(['the','of','golf','course','club','country','and','ok','at','nine']);
const alnorm=s=>(String(s||'').toLowerCase().replace(/&/g,' and ').replace(/'/g,'').match(/[a-z0-9]+/g)||[]).flatMap(w=>(ALAB[w]||w).split(' ')).filter(w=>!ALSTOP.has(w)).join(' ');
function almatch(c,d,fname){const k=c.alk||{n:[alnorm(c.n)],s:[c.s]},first=String(d.osm||'').split(' ')[0];
 if(/^[a-z0-9]+(-[a-z0-9]+)+$/.test(first))return k.s.includes(first)?'yes':'no';
 const name=d.course||String(fname||'').replace(/ bunker check\.json$/i,''),plain=name.replace(/\s*\([^)]*\)\s*$/,'');
 return k.n.includes(alnorm(name))||k.n.includes(alnorm(plain))?'yes':'maybe'}
// The linked HD Courses folder (owner, Dec 1 2026): Edge/Chrome keep the folder's handle (IndexedDB 'okw-files'), and
// the page asks to read it again after the browser restarts. Never written to, never synced.
const alidb=(mode,f)=>new Promise((ok,no)=>{const r=indexedDB.open('okw-files',1);r.onupgradeneeded=()=>r.result.createObjectStore('h');r.onerror=()=>no(r.error);
 r.onsuccess=()=>{const t=r.result.transaction('h',mode),q=f(t.objectStore('h'));t.oncomplete=()=>{ok(q&&q.result);r.result.close()};t.onerror=()=>no(t.error)}});
// every "<course> bunker check.json" in the folder (as alignment.py: not in "_" folders or backups)
async function alfiles(dir,depth=0,out=[]){for await(const [n,h] of dir.entries()){
  if(h.kind=='file'){if(/ bunker check\.json$/i.test(n))out.push(h)}else if(depth<5&&!n.startsWith('_')&&!/backup/i.test(n))await alfiles(h,depth+1,out)}return out}
// Open a 2K25 .course file (gzip -> UTF-16 JSON whose binaryData.CourseDescription is base64 gzip) and return the
// CourseDescription. Used by the Game tab's Read course and the hole editor's Check wires.
async function courseOpen(file){const gunzip=async buf=>new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 // UTF-16 with or without a byte-order mark (FF FE: files the game saved have one), else UTF-8
 const utxt=b=>new TextDecoder(b[1]===0||(b[0]===0xFF&&b[1]===0xFE)?'utf-16le':'utf-8').decode(b);
 const top=JSON.parse(utxt(await gunzip(await file.arrayBuffer())));
 if(!top.binaryData?.CourseDescription)throw 'not a 2K25 course file';
 const part=async k=>JSON.parse(utxt(await gunzip(Uint8Array.from(atob(top.binaryData[k]),ch=>ch.charCodeAt(0)))));
 // the info part (CourseMetadata) rides along as _meta: it holds the Fairway Firmness the menu shows (terrainFirmness)
 const cd=await part('CourseDescription');try{if(top.binaryData.CourseMetadata)cd._meta=await part('CourseMetadata')}catch{}return cd}
// Read course (owner, Dec 2 2026): a .course file's designer settings as Game tab values. Same conversions as
// Build Kit/import_game_settings.py from_build(more=True), checked against his 28 builds (193 of 201 matched).
// Texture slots: the file names the texture ("Fairway19_TPC_Boston"), the picker numbers skip, so only textures seen in
// his builds + workbook are known (CTEX); an unknown one is left for him to type and named in the box's tooltip.
// No texture picked = 0 (the theme's own). Theme numbers known so far: 5 Boreal, 7 Countryside, 11 Rustic.
const CTHEME={5:'Boreal',7:'Countryside',11:'Rustic'},CMOW={Rustic:[19,11],Boreal:[13,6],Countryside:[13,6]},CMASK={'true,false':'Brush Only','false,true':'Spline Only','true,true':'Both','false,false':'Off'};
const CSURF={0:'Bunker Texture',6:'Green Texture',8:'Fairway Texture',9:'Light Rough Texture',10:'Heavy Rough Texture'};
const CTEX={Sand02:1,Sand03:0,Sand04:3,Sand08:7,Sand49_RoyalPortrushGC:37,Green10:9,Green19_TPC_Boston:19,Green28_TPC_Sawgrass:27,Green31_Copperhead:30,
 Fairway05:4,Fairway06:0,Fairway10:9,Fairway19_TPC_Boston:19,Fairway28_TPC_Sawgrass:27,Fairway31_Copperhead:30,Fairway32_QuailHollow:31,Fairway35_BayHill:33,Fairway39_TopOfTheRock:37,Fairway47_TPC_ScottsdaleVS:45,
 LightRough06:0,LightRough12:11,LightRough19_TPC_Boston:19,LightRough28_TPC_Sawgrass:27,LightRough31_Copperhead:30,LightRough35_BayHill:33,LightRough39_TopOfTheRock:37,LightRough43_RenaissanceClub:41,LightRough47_TPC_ScottsdaleVS:45,
 HeavyRough03:2,HeavyRough06:0,HeavyRough19_TPC_Boston:19,HeavyRough28_TPC_Sawgrass:27,HeavyRough31_Copperhead:30,HeavyRough39_TopOfTheRock:37,HeavyRough41_PebbleBeach:39,HeavyRough43_RenaissanceClub:41,HeavyRough47_TPC_ScottsdaleVS:45};
// N = data/game_names.json: the game's own lists with the hidden items (owner, Dec 27 2026); without it only the names below are known.
const gnames=()=>fetch('data/game_names.json').then(r=>r.ok?r.json():null).catch(()=>null);
function courseSettings(j,N){const v={},unk={},n=x=>typeof x=='number'?x:null,r1=x=>String(Math.round(x*10)/10);
 const th=N?.themes[j.theme]||CTHEME[j.theme];if(th)v.Theme=th;else if(j.theme!=null)unk.Theme=`theme number ${j.theme}`;
 (j.surfaces2||[]).forEach((s,i)=>{const lab=CSURF[i];if(!lab)return;if(!s.name||N?.own?.[j.theme]?.[Object.keys(CSURF).indexOf(String(i))]===s.name)v[lab]='0';else if(N&&s.name in N.tex)v[lab]=RegExp('^'+{0:'Sand',6:'Green',8:'Fairway',9:'LightRough',10:'HeavyRough'}[i]+'\\d').test(s.name)?String(N.tex[s.name]):s.name;else if(s.name in CTEX)v[lab]=String(CTEX[s.name]);else unk[lab]=s.name});
 if(n(j.FairwayMowTiling)!=null)v['Fairway Mow Width']=String(Math.round(j.FairwayMowTiling*100));
 if(n(j.GreenMowTiling)!=null)v['Green Mow Width']=String(Math.round(j.GreenMowTiling/0.0109375));
 [['Fairway Mow Intensity','FairwayMowIntensity',0],['Green Mow Intensity','GreenMowIntensity',1]].forEach(([lab,k,i])=>{const x=n(j[k]);if(x==null)return;
  if(x>=0)v[lab]=String(Math.round(x/0.003));else if(CMOW[th])v[lab]=String(CMOW[th][i])});
 if(n(j.waterAmount)!=null)v['Terrain Water']=String(Math.round(j.waterAmount/0.0035));if(n(j.hillsHeight)!=null)v['Terrain Hills']=String(Math.round(j.hillsHeight/0.3));  // as import_game_settings.py (Dec 27 2026)
 const t=n(j.treeOptions?.density);if(t!=null)v['Terrain Trees']=String(Math.round(t/200));
 [['Terrain Plants','plantDensity'],['Terrain Grass','detailDensity'],['Terrain Rocks','rockDensity']].forEach(([lab,k])=>{if(n(j[k])!=null)v[lab]=String(Math.round(j[k]*100))});
 // Dec 15 2026: the file stores the place in the game's FULL flag / tee-marker list (hidden ones included); picker number =
 // shown items up to it (Build Kit data/2k25_flags_tees.json). Hidden ones (not in his picker) stay blank.
 const FLAGF=[0,1,2,3,4,5,6,7,8,9,12,13,14,15,16],TEEF=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,26,28,29,30,33,34,35];
 if(FLAGF.includes(j.flagSet))v['Green Flag']=String(FLAGF.indexOf(j.flagSet)+1);
 if(TEEF.includes(j.teeType))v['Tee Marker']=String(TEEF.indexOf(j.teeType)+1);
 const hf=N?.flags[j.flagSet],ht=N?.tees[j.teeType];if(hf)v['Green Flag']=hf;if(ht)v['Tee Marker']=ht;
 if(Number.isInteger(j.backdrop)&&j.backdrop>=0)v.Backdrop=String(j.backdrop+1);
 const m=CMASK[`${j.bunkerBrushMaskFairwayGreen},${j.bunkerSplineMaskFairwayGreen}`];if(m)v['Bunker Mask']=m;
 const b=j.bunkerSettings2||{},rb=b.regularBunkerDepressionSettings||{};
 if(typeof b.highResStamping=='boolean')v['Bunker High-Res Stamping']=b.highResStamping?'On':'Off';
 // Default Pot Bunker is saved as bunkerSettings2.flatFloor (Dec 15 2026, his Oak Tree National / East)
 if(typeof b.flatFloor=='boolean')v['Bunker Default Pot']=b.flatFloor?'On':'Off';
 if(n(rb.baseDepth)!=null)v['Bunker Base Depth']=r1(rb.baseDepth*39.3700787);if(n(rb.lipDepth)!=null)v['Bunker Lip Depth']=r1(rb.lipDepth*39.3700787);
 if(n(rb.lipStart)!=null)v['Bunker Lip Start']=String(Math.round(rb.lipStart*100));if(n(rb.lipSteepness)!=null)v['Bunker Lip Steepness']=String(Math.round(rb.lipSteepness*100));
 // Dec 3 2026 (owner): tee marker width, lighting, conditions, paths. Same as import_game_settings.file_extras().
 const tw=n(j.teeMarkerWidth);if(tw!=null){const w=[[3.048,'Very Narrow'],[3.9624,'Narrow'],[4.572,'Standard'],[6.096,'Wide']].sort((a,b)=>Math.abs(a[0]-tw)-Math.abs(b[0]-tw))[0];if(Math.abs(w[0]-tw)<0.05)v['Tee Marker Width']=w[1]}
 const td=n(j.timeOfDay);if(td!=null&&td>=0&&td<=1){const mins=Math.round(td*1440)%1440,h=Math.floor(mins/60);v['Light Time']=`${h%12||12}:${String(mins%60).padStart(2,'0')} ${h<12?'AM':'PM'}`}
 // shown as the game's menu shows them (owner, Dec 4 2026: -180.0, not 180): sign kept, one decimal
 if(n(j.sunOrientation)!=null)v['Light Orientation']=j.sunOrientation.toFixed(1);
 if(n(j.sunInclination)!=null)v['Light Inclination']=j.sunInclination.toFixed(1);
 GCOND.forEach(([lab,k])=>{const x=n(j[k]);if(x!=null)v[lab]=x<0?'50':String(Math.round(x*100))});{const x=n(j.fairwaySpeed);if(x!=null)v['Fairway Roll']=x<0?'50':String(Math.round(x*100))}  // Fairway Roll (owner, Dec 8 2026): back, like the other Roll boxes
 // Scales from two courses (owner's menus, Dec 3 2026: Trosper GC HD and Brush Test): Fairway Firmness when the fairway's
 // own is unset = the info part's terrainFirmness (0.5 = 50, 0.75 = 75); Start = fairwayStart / 2.5 (75 = 30, 150 = 60);
 // Edge = fairwayNoiseScale x 100 (0.8 = 80, 0.197 = 20); Slope = greenNoise.scale / 0.004518 (0.1545 = 34, 0.3614 = 80);
 // Fringe = 250 x greenFringeRadius - 125 (0.6 = 25, 0.8 = 75; -1 left blank); Green Speed (stimp) = 3.0 + 7.47 x greenSpeed
 // (0.536 = 7.0 Moderate, 1.5 = 14.2 Ultra Fast). Fairway Roll 75 wasn't found in the file: typed.
 if(n(j.fairwayFirmness)!=null&&j.fairwayFirmness<0&&n(j._meta?.terrainFirmness)!=null)v['Fairway Firmness']=String(Math.round(j._meta.terrainFirmness*100));
 if(n(j.fairwayStart)!=null)v['Fairway Start']=String(Math.round(j.fairwayStart/2.5));
 if(n(j.fairwayNoiseScale)!=null)v['Fairway Edge']=String(Math.round(j.fairwayNoiseScale*100));
 if(n(j.greenNoise?.scale)!=null)v['Green Slope']=String(Math.round(j.greenNoise.scale/0.004518));
 if(n(j.greenFringeRadius)!=null&&j.greenFringeRadius>=0)v['Green Fringe Width']=String(Math.round(250*j.greenFringeRadius-125));
 if(n(j.greenSpeed)!=null&&j.greenSpeed>=0)v['Green Speed']=(3+7.47*j.greenSpeed).toFixed(1);
 GSIZE.forEach(([lab,k])=>{const x=n(j[k]);if(x>0){const y=x/0.9144*(lab=='Fairway Width'?2:1);v[lab]=lab=='Tee Box Size'?y.toFixed(1):String(Math.round(y))}});  // as the game's menus show them (owner's Tropical Juney screenshots, Dec 8 2026): fairway = twice the file's radius; whole yards except the tee box  // generator sizes: only when set, else n/a (gbase)
 if(n(j.fairwayEnd)!=null)v['Fairway End']=String(Math.round(j.fairwayEnd));if(n(j.hazardGreenCount)!=null)v['Green Bunkers']=String(Math.round(j.hazardGreenCount*10));
 {const t=n(j.teeTexture);if(t!=null&&(t==0||(t>=8&&t<=77))){const p=Math.max(0,t-8);v['Tee Shape']=`Page ${Math.floor(p/15)+1}, #${p%15+1}`}}  /* Tee Shape = file teeTexture (brush 8-77, 15 a page; owner's test Dec 8 2026); not the tee texture */{const names=Object.keys(GTCOL),n=Math.max(0,...(j.holes3||[]).map(h=>(h.tees||[]).length));(j.teeColours||[]).slice(0,n).forEach((x,i)=>{if(names[x])v[TSETS[i]]=names[x]})}
 const s2=j.surfaces2||[];for(let i=1;i<=5;i++)if(i<s2.length){v['Path Slot '+i]=s2[i].name||'Theme';if(n(s2[i].blend)!=null)v['Path Blend '+i]=String(Math.round(s2[i].blend*100))}
 [[7,'Green Fringe Texture'],...[1,2,3,4].map(i=>[i+10,`Terrain Ground ${i} Texture`])].forEach(([i,l])=>{if(i<s2.length)v[l]=s2[i].name||'Theme'});
 const SL={7:1,8:2,10:3,12:4,13:5},yd=m=>(m/0.9144).toFixed(1),r3=x=>Math.round((x||0)*1000)/1000;
 // Named by size and form, whatever the slot (owner, Dec 4 2026: the game only has path shapes on slots 1-5; "road" and
 // "parking lot" are our names): filled areas = Parking; open lines (owner's standard, Dec 4 2026) 10 yd and wider =
 // Street, 4-10 = Road, 2.5-4 = Cart path, under 2.5 = Sidewalk; the slot never decides it. Slot 3 (mulch, pond outlines) left out. Each row = the setting most shapes use; filled areas under
 // 100 m2 (turnarounds) don't count as parking, nor lines under 20 m (scraps). Same as import_game_settings.file_extras().
 const pts=s=>(s.waypoints||[]).map(q=>q.waypoint||q).filter(q=>q&&q.x!=null);
 const area=s=>{const p=pts(s);let t=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];t+=a.x*b.z-b.x*a.z}return Math.abs(t)/2};
 const len=s=>{const p=pts(s);let t=0;for(let i=1;i<p.length;i++)t+=Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z);return t};
 // Driveways (owner, Dec 4 2026): 4-10 yd lines under 60 m not joined at BOTH ends to another wide line or filled shape.
 // Cul-de-sacs ("count as road"): a filled shape a 4 yd+ line runs into isn't parking (and doesn't vote: its width is the
 // edge brush). 'Path Other' lists widths 0.5 yd or more off their row's (decoration strips, apartment walkways ...).
 const segd=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,L=dx*dx+dz*dz,t=L?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/L)):0;return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz)};
 const dist=(p,P,cl)=>{const Q=cl?[...P,P[0]]:P;let m=1e9;for(let i=1;i<Q.length;i++)m=Math.min(m,segd(p,Q[i-1],Q[i]));return m};
 const sh=[];for(const s of j.surfaceSplines2||[]){const w=s.width||0;if(w<=0.05||s.surface==10||!SL[s.surface]||(s.state!=0&&s.state!=3))continue;const P=pts(s);if(P.length<2)continue;
  const line=s.state==0;sh.push({s,P,yd:Math.round(w/0.9144*10)/10,line,L:line?len(s):0,A:line?0:area(s)})}
 const wide=sh.filter(x=>x.line&&x.L>=20&&x.yd>=4),lots=sh.filter(x=>!x.line&&x.A>=100),ends=x=>[x.P[0],x.P[x.P.length-1]];
 const joined=(e,me)=>{const r=me.s.width/2+3;return wide.some(o=>o!==me&&dist(e,o.P)<=o.s.width/2+r)||lots.some(o=>dist(e,o.P,1)<=r)};
 const kind=x=>{if(!x.line){if(x.A<100)return null;return wide.some(o=>Math.min(...ends(o).map(e=>dist(e,x.P,1)))<=o.s.width/2+3)?null:'Parking Lot'}
  if(x.L<20)return null;const w=x.yd;if(w>=4&&w<10&&x.L<60&&!(joined(x.P[0],x)&&joined(x.P[x.P.length-1],x)))return 'Driveway';
  return w>=10?'Street':w>=4?'Road':w>=2.5?'Cart Path':'Sidewalk'};
 const q=m=>Math.round((m||0)/0.9144*10)/10*0.9144,grp={};
 for(const x of sh){const nm=kind(x);if(!nm)continue;const s=x.s,key=[q(s.width),q(s.secondaryWidth),s.secondarySurface,s.surface].join('|');(grp[nm]=grp[nm]||new Map()).set(key,((grp[nm].get(key))||0)+1)}
 const other=[];
 PKINDS.forEach(([nm,lab])=>{const cnt=grp[nm];
  if(!cnt||!cnt.size)return;const [w,sw,ss,sf]=[...cnt].sort((a,b)=>b[1]-a[1])[0][0].split('|').map(Number);
  v[`Path ${nm} Width`]=yd(w);v[`Path ${nm} Slot`]=String(SL[sf]);
  if(SL[ss]&&sw>0){v[`Path ${nm} Edge`]=yd(sw);v[`Path ${nm} Edge Slot`]=String(SL[ss])}else v[`Path ${nm} Edge Slot`]='None';
  if(nm=='Parking Lot')return;const ow=new Map();
  for(const [k,c] of cnt){const [w2,,,sf2]=k.split('|').map(Number);if(Math.abs(w2-w)/0.9144>=0.45){const kk=yd(w2)+'|'+SL[sf2];ow.set(kk,(ow.get(kk)||0)+c)}}
  for(const [k,c] of ow){const [a,b]=k.split('|');other.push([c,`${lab} ${a} yd slot ${b}`+(c>1?` (${c})`:'')])}});
 if(other.length){other.sort((a,b)=>b[0]-a[0]);v['Path Other']=other.map(o=>o[1]).join('; ')}  // all of them (owner: "+1 more" hid his narrow cart path)
 return {v,unk}}
// Is this .course file name this course's? Same names as the bunker check (c.alk), the name before ".course" with any
// "(...)" or trailing number/REDO dropped. Since Dec 4 2026 (owner: "Oak Tree CC East paths level" was missed) also any
// name that STARTS with the course's name, word by word ("<course> paths level", "<course> test"); the list shows them all.
function courseMatch(c,fname){const k=c.alk||{n:[alnorm(c.n)]},base=fname.replace(/\.course$/i,''),tail=/(\s+(\d+|redo|-?23|\d*hd))+$/i,plain=base.replace(/^\d+\s+/,'').replace(tail,'').replace(/\s*\([^)]*\)\s*$/,'').replace(tail,'');
 if([base,plain].some(x=>k.n.includes(alnorm(x))))return true;const w=alnorm(base.replace(/^\d+\s+/,''));
 return k.n.some(n=>n&&w.startsWith(n+' '))}
// The owner's three folders (Dec 3 2026), same as import_game_settings.course_files(): with his Courses folder linked,
// its own files (working copies), Published (not its "23" folder) and _00New Converted with its letter folders; with
// _00New Converted itself linked (the older link), everything in it. Returns [{h, where}] (where = the folder's name).
async function coursefiles(dir){const out=[],conv=n=>n.toLowerCase()=='_00new converted';
 const walk=async(d,where,deep)=>{for await(const [n,h] of d.entries()){if(h.kind=='file'){if(/\.course$/i.test(n))out.push({h,where})}
  else if(deep&&!/backup/i.test(n))await walk(h,`${where} / ${n}`,true)}};
 if(conv(dir.name)){await walk(dir,dir.name,true);return out}
 for await(const [n,h] of dir.entries()){if(h.kind=='file'){if(/\.course$/i.test(n))out.push({h,where:dir.name})}
  else if(n.toLowerCase()=='published')await walk(h,n,false);else if(conv(n))await walk(h,n,true)}
 return out}
// "50 (default)" (owner, Dec 17 2026): the file holds -1 = never set, so the game uses its own value. c.gm.df lists those boxes
// (import_game_settings.defaults()); the tag shows until the box is changed here, and the number alone goes in the CSV.
const isdf=(c,k,mine)=>!!c.gm?.df?.includes(k)&&!(k in mine);
function gprint(c){const g=c.gm||{},base=gbase(c),mine=gmine(c);let ed=false;
 // alignment isn't in his workbook, so a reading from this browser gets no ✱
 const raw=k=>String((k in mine?mine[k]:base[k])??'').trim(),cs=x=>CIRC[+x]||(x=='None'?'—':x);
 const v=k=>{if(k[0]=='='){const p=s=>`Path ${k.slice(1)} ${s}`,ks=['Width','Edge','Slot','Edge Slot'].map(p);if(!ks.some(raw))return '<span class="blank"></span>';
   const own=ks.some(q=>q in mine);if(own)ed=true;return esc(`${raw(ks[0])||'?'}/${raw(ks[1])||'–'} ${cs(raw(ks[2]))||'?'}/${cs(raw(ks[3]))||'–'}`)+(own?'<sup>✱</sup>':'')}
  let x=raw(k);const own1=x=='Theme'||(x=='0'&&/ Texture$/.test(k));if(isNaN(x)&&/^Path Slot| Texture$/.test(k))x=gpic(k,x,raw('Theme'))?.[1]||x;const df=own1&&x!='Theme'?'<i class="pdf">(theme)</i>':isdf(c,k,mine)?'<i class="pdf">(default)</i>':'';if(!x)return df||'<span class="blank"></span>';if(k=='Align Checked')x=fday(x);const own=k in mine&&!/^Align /.test(k);if(own)ed=true;return esc(x)+(own?'<sup>✱</sup>':'')+(df&&' '+df)};
 const pub={you:'Published by Oklahoma Course Workshop',others:'Published by another designer'}[g.pub]||'Not published yet';
 const rows=GPRINT.map(([t,fs])=>`<dt>${t}</dt><dd>${fs.filter(([,k])=>!/^Terrain Ground/.test(k)||(raw(k)&&raw(k)!='Theme')).map(([l,k])=>`<span>${l?esc(l)+' ':''}<b>${v(k)}</b></span>`).join('')}</dd>`).join('');
 const tg=c.tgc?`<p class="pgtgc">TGC hole name filter: <b>${esc(c.tgc.f||'none yet')}</b>${c.tgc.st=='ready'?'':` (${TGCST[c.tgc.st].toLowerCase()} first)`}</p>`:'';
 return `<h2>PGA Tour 2K25 settings</h2><p class="pgpub">${pub}</p>${tg}<dl class="pg">${rows}</dl>${ed?'<p class="pgnote">✱ changed in this browser, not yet in the guide</p>':''}`}
// The Game tab's build picture full screen, on the page (owner, Nov 19 2026: opening the image itself left the page,
// and Back reloaded it on the Hole map tab). × / Esc / Back (a history entry of its own) close it; a click or tap
// switches between fit-to-screen and full size, and pinch zoom works too.
function bigpic(src,alt,back,list,at){let v=$('bpz');
 if(!v){v=document.createElement('div');v.id='bpz';v.className='bpz';v.setAttribute('role','dialog');v.setAttribute('aria-modal','true');
  v.innerHTML='<button type="button" class="bpzx" aria-label="Close the picture">×</button><button type="button" class="bpzn prev" aria-label="Previous picture">‹</button><button type="button" class="bpzn next" aria-label="Next picture">›</button><div class="bpzs"><img alt=""></div><p class="bpzh">Click or tap to zoom · × or Back to close</p>';
  const step=d=>{const L=v._list;if(!L||L.length<2)return;v._i=(v._i+d+L.length)%L.length;const im=v.querySelector('img');v.classList.remove('big');im.src=L[v._i][0];im.alt=L[v._i][1]};
  v.querySelector('.prev').onclick=()=>step(-1);v.querySelector('.next').onclick=()=>step(1);
  addEventListener('keydown',e=>{if(v.hidden)return;if(e.key=='ArrowLeft')step(-1);if(e.key=='ArrowRight')step(1)});
  document.body.appendChild(v);
  const im=v.querySelector('img'),sc=v.querySelector('.bpzs'),hint=v.querySelector('.bpzh');
  const say=()=>hint.textContent=v.classList.contains('big')?'Drag to move · click to zoom out · × or Back to close':'Click or tap to zoom · × or Back to close';
  let drag=null,moved=false;im.draggable=false;
  im.onpointerdown=e=>{if(e.pointerType!='mouse'||e.button!==0||!v.classList.contains('big'))return;
   drag={x:e.clientX,y:e.clientY,l:sc.scrollLeft,t:sc.scrollTop};moved=false;im.setPointerCapture(e.pointerId);v.classList.add('grab');e.preventDefault()};
  im.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>5)moved=true;sc.scrollLeft=drag.l-dx;sc.scrollTop=drag.t-dy};
  im.onpointerup=im.onpointercancel=()=>{drag=null;v.classList.remove('grab')};
  im.onclick=e=>{if(moved){moved=false;return}const r=im.getBoundingClientRect(),fx=(e.clientX-r.left)/r.width,fy=(e.clientY-r.top)/r.height;
   v.classList.toggle('big');say();if(v.classList.contains('big'))requestAnimationFrame(()=>{sc.scrollLeft=fx*im.offsetWidth-sc.clientWidth/2;sc.scrollTop=fy*im.offsetHeight-sc.clientHeight/2})};
  v.querySelector('.bpzx').onclick=()=>history.state&&history.state.bpz?history.back():shut();
  addEventListener('popstate',()=>{if(!v.hidden)shut()});
  addEventListener('keydown',e=>{if(e.key=='Escape'&&!v.hidden)v.querySelector('.bpzx').click()});
  function shut(){v.hidden=true;v.classList.remove('big');say();document.body.classList.remove('bpzon');v._back&&v._back.focus()}}
 const im=v.querySelector('img');im.src=src;im.alt=alt||'';v.setAttribute('aria-label',alt||'Picture');v._back=back;
 v._list=list||null;v._i=at||0;v.querySelectorAll('.bpzn').forEach(b=>b.hidden=!list||list.length<2);
 v.hidden=false;document.body.classList.add('bpzon');history.pushState({bpz:1},'');v.querySelector('.bpzx').focus()}
// ---- pictures with Add / Delete (owner, Dec 22 2026: "only mine with way to add/delete", "on fantasy" too; the same code in both
// sites' app.js). The buttons show only on his PC's local server (Build Kit\\fresh_server.py + pictures.py); visitors only see pictures.
// ---- Video tab (owner, Dec 15 2026: "put choctaw creek video ... on the to-do list"): "video" in courses.json, the same player as the
// fantasy site: YouTube's privacy mode, put in only while the tab is open; our own Full screen button (fills the window where the
// browser refuses real full screen; ×, Esc or Back close it).
const vbig=on=>{const f=document.querySelector('#vv .vframe');if(!f)return;f.classList.toggle('vbig',on);document.body.classList.toggle('vbigon',on);
 if(on)history.pushState({vbig:1},'');else if(history.state&&history.state.vbig)history.back()};
function vfull(){const f=document.querySelector('#vv .vframe');if(!f)return;let done=false;
 document.addEventListener('fullscreenchange',()=>{done=true},{once:true});
 try{const p=f.requestFullscreen&&f.requestFullscreen();if(p&&p.catch)p.catch(()=>{if(!done){done=true;vbig(true)}})}catch(e){}
 setTimeout(()=>{if(!done&&!document.fullscreenElement){done=true;vbig(true)}},400)}
function vidshow(c,on){const v=$('vv');if(!v)return;if(!on&&document.querySelector('#vv .vbig'))vbig(false);on=on&&!!c.vid;v.hidden=!on;
 v.innerHTML=on?`<div class="vframe"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(c.vid)}?rel=0&amp;modestbranding=1" title="${esc(c.n)} showcase video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><button class="vx" type="button" aria-label="Close full screen">×</button></div><button class="btn vfs" type="button">⛶ Full screen</button><p class="muted">${esc(c.n)} showcase · plays from YouTube.</p>`:'';
 if(on){v.querySelector('.vfs').onclick=vfull;v.querySelector('.vx').onclick=()=>vbig(false)}
 if(!window._vbigWired){window._vbigWired=1;addEventListener('keydown',e=>{if(e.key=='Escape'&&document.querySelector('.vbig'))vbig(false)});
  addEventListener('popstate',()=>{const f=document.querySelector('.vbig');if(f){f.classList.remove('vbig');document.body.classList.remove('vbigon')}})}}
async function picsrv(){if(!/^(127\.0\.0\.1|localhost)$/.test(location.hostname))return false;
 try{return (await fetch('pictures/ok',{headers:{'X-OKW':'1'}})).ok}catch{return false}}
function picwire(box,o){let can=false,arm=-1,tm,busy=false,msg='',v='';
 const L=()=>o.list().map(([s,a,p])=>[s+v,a,p]);
 const draw=()=>{const l=L();box.innerHTML=(can?`<div class="pbar"><button type="button" class="btn" data-add${busy?' disabled':''}>Add pictures</button><input type="file" accept="image/*,.heic,.heif" multiple hidden><span role="status">${esc(msg)}</span></div>`:'')
   +(l.length?`<div class="phg">${l.map(([s,a,p],i)=>`<div class="pitem"><a class="pic" href="${s}" data-i="${i}"><img src="${s}" width="${p.w[0]}" height="${p.w[1]}" alt="${esc(a)}" loading="lazy"></a>${o.cap&&p.n?`<p class="pcap">${esc(p.n)}</p>`:''}${can?`<button type="button" class="btn pdel${arm==i?' sure':''}" data-del="${i}" aria-label="Delete picture ${i+1}"${busy?' disabled':''}>${arm==i?'Click again to delete':'Delete'}</button>`:''}</div>`).join('')}</div>`:can?'<p class="muted">No pictures yet. Add some from your computer.</p>':'')};
 const send=async(what,n,body)=>{let r,j={};try{r=await fetch(`pictures/${o.slug}/${what}?n=${encodeURIComponent(n)}`,{method:'POST',headers:{'X-OKW':'1'},body});j=await r.json()}catch{throw Error('The local server didn\'t answer. Is its window still open?')}
  if(!r.ok)throw Error(j.error||'That didn\'t work.');o.set(j.pics);v='?t='+Date.now()};
 box.onclick=async e=>{const a=e.target.closest('a[data-i]'),d=e.target.closest('[data-del]');
  if(a){e.preventDefault();const l=L(),i=+a.dataset.i;return bigpic(l[i][0],l[i][1],a,l,i)}
  if(e.target.closest('[data-add]'))return box.querySelector('input').click();
  if(!d||busy)return;const i=+d.dataset.del;clearTimeout(tm);
  if(arm!=i){arm=i;draw();tm=setTimeout(()=>{arm=-1;draw()},4000);return}
  arm=-1;busy=true;const p=o.list()[i][2];try{await send('delete',o.stem(p),'x');msg='Deleted. The picture itself is kept in the course\'s "Deleted" folder.'}catch(x){msg=x.message}busy=false;draw();o.done&&o.done()};
 box.onchange=async e=>{const fs=[...e.target.files];if(!fs.length)return;busy=true;let ok=0;const bad=[];
  for(const [i,f] of fs.entries()){msg=`Adding ${i+1} of ${fs.length}…`;draw();try{await send('add',f.name,f);ok++}catch(x){bad.push(x.message)}}
  busy=false;msg=[ok?`${ok} added.`:'',...bad].filter(Boolean).join(' ');draw();o.done&&o.done()};
 draw();picsrv().then(x=>{if(x){can=true;o.can&&o.can();draw()}})}
function gwire(c){alprune(c);pinprune(c);const base=gbase(c),box=$('vg');
 // The tiles (tiles.js) are what he sees; the old boxes stay hidden under them and hold the values for the CSV, the checks and the alignment. over = a picked file's own numbers
 let over=null,overName='',target=null;const tiles=()=>gpicload().then(()=>{const [a,b]=gametiles(c,k=>String((over||base)[k]??'').trim(),!!over);$('gtl').innerHTML=a;$('gtm').innerHTML=over?'':b;const w=$('gsamp');w.hidden=!over;  /* owner, Dec 28 2026: "that's what messed me up is not seeing that fact" */
  if(over){w.innerHTML=`<b>FOR DISPLAY ONLY. THE GUIDE HAS NOT BEEN UPDATED.</b> These tiles show <b>${esc(overName)}</b> on this screen only. To put it on the guide, use <b>Save and update guide</b> in the Course Editor, or double-click <b>Update Numbers</b>. <button type="button" class="btn sm" id="gback">Show what the guide has now</button>`;$('gback').onclick=()=>{over=null;tiles()}}});tiles();
 // the slot order rule: an edge (secondary) surface must be in a lower slot (higher number) than its path
 function pcheck(){const l=$('lchk'),t=box.querySelector('[data-k="Light Time"]');
  if(l)l.textContent=t&&t.value.trim()&&t.value.trim().toUpperCase()!='12:00 PM'?`✗ Not 12:00 PM: set Time of Day to 12:00 before publishing (Publish Check)`:'';
  const o=$('pchk');if(!o)return;const bad=[];
  box.querySelectorAll('tr[data-p]').forEach(tr=>{const n=tr.dataset.p,s=+box.querySelector(`[data-k="Path ${n} Slot"]`).value,e=+box.querySelector(`[data-k="Path ${n} Edge Slot"]`).value,x=s&&e&&e<s;
   tr.classList.toggle('bad',!!x);if(x)bad.push(`${PKINDS.find(p=>p[0]==n)[1]}: edge ${CIRC[e]} is above its path ${CIRC[s]}`)});
  o.textContent=bad.length?'✗ '+bad.join(' · '):''}
 function mark(){const m=gmine(c),n=Object.keys(m).filter(k=>/^Align/.test(k)&&!ALX.includes(k)).length;box.querySelectorAll('[data-k]').forEach(i=>{i.classList.toggle('ed',i.dataset.k in m);i.parentNode.classList.toggle('df',isdf(c,i.dataset.k,m))});$('grs').hidden=!n;const uf=m['Use File'];$('gst').textContent=(n?'Alignment set here is saved in this browser. ':'')+(uf&&!(uf=='auto'?!c.gm?.pin:c.gm?.pin&&c.gm.src?.[0]==uf)?uf=='auto'?'Goes back to the published file when you run Update Numbers.':`Will follow ${uf} when you run Update Numbers.`:'');pcheck();
  box.querySelectorAll('.tsw').forEach(s=>{const x=s.nextElementSibling;if(x)s.style.background=GTCOL[x.value]||'transparent'});}
 box.oninput=e=>{const k0=e.target.dataset.k;if(!k0)return;const all=gstore.get(),m=all[c.s]||{},v=e.target.value.trim();
  if(v===String(base[k0]??''))delete m[k0];else m[k0]=v;if(Object.keys(m).length)all[c.s]=m;else delete all[c.s];gstore.set(all);mark()};
 $('grs').onclick=()=>{if(!confirm('Put the alignment back to the one saved in the guide? The numbers set here will be removed.'))return;const all=gstore.get(),m=all[c.s]||{};for(const k in m)if(/^Align /.test(k))delete m[k];if(Object.keys(m).length)all[c.s]=m;else delete all[c.s];gstore.set(all);alshow()};
 // Alignment panel: shows the offset, the check's date and bunkers, and what to do with them
 function alshow(keep){const a=alcur(c),has=a.e!==''||a.n!=='',shift=+a.e||+a.n;
  for(const k of ['Align E/W','Align N/S']){const i=box.querySelector(`[data-k="${k}"]`);if(i&&document.activeElement!==i)i.value=k=='Align E/W'?a.e:a.n}
  $('g-al-ck').textContent=fday(a.made)||'not yet';$('g-al-bk').textContent=a.m||'–';
  const at={e:+a.e||0,n:+a.n||0,on:has};if(!target)target=aligntarget($('altg'),at,(e,n)=>{for(const [k,v] of [['Align E/W',e],['Align N/S',n]]){const i=box.querySelector(`[data-k="${k}"]`);i.value=v.toFixed(1);i.dispatchEvent(new Event('input',{bubbles:true}))}alshow(true)});else if(!keep)target.show(at);
  $('alnote').innerHTML=!has?'No bunker check yet. Run it on the course (Prep Course for Editor) and it fills in here.'
   :(shift?'Type these in the tool\'s <b>CFS Alignment Viewer</b> (shapes move '+esc(alt(a))+'). Or use <b>Line up with LIDAR</b> in the hole editor and leave the viewer at 0.':'<b>No shift needed</b>: leave the CFS Alignment Viewer at 0.')
    +(a.made?`<small>From the bunker check of ${esc(a.osm||'the course file')}${a.here?' · read in this browser':' · in the guide'}.</small>`:'');mark()}
 alshow();
 // Read bunker check: pick the file; the HD Courses link (Edge/Chrome) reads the newest one by itself on every visit
 const st=$('alst'),say=t=>{if(st)st.textContent=t};
 const use=(d,fname,why)=>{const old=alcur(c).made;alrec(c,d,fname);alshow();
  say(`${why}: ${fname}, ${fday(d.made)}${old&&d.made&&d.made<old?' (older than the one shown before)':''}.`)};
 const parse=async f=>{try{const d=JSON.parse(await f.text());return 'course_shift_e' in d?d:null}catch{return null}};
 if($('alread')){const pick=document.createElement('input');pick.type='file';pick.accept='.json';pick.hidden=true;box.append(pick);
  const take=async f=>{const d=await parse(f);if(!d){say(`${f.name} isn't a bunker check file.`);return}
   const ok=almatch(c,d,f.name);
   if(ok=='no'){say(`Not used: ${f.name} is the bunker check for ${d.osm}, not ${c.n}.`);return}
   if(ok=='maybe'){st.innerHTML=`${esc(f.name)} is from the folder “${esc(d.course||'?')}”, which isn't a name the guide knows for ${esc(c.n)}. <button type="button" class="btn sm" id="alyes">Use it for this course</button>`;
    $('alyes').onclick=()=>use(d,f.name,'Read');return}
   use(d,f.name,'Read')};
  pick.onchange=()=>{if(pick.files[0])take(pick.files[0])};
  $('alread').onclick=async()=>{if(window.showOpenFilePicker){let fh;
    try{[fh]=await showOpenFilePicker({id:'okw-tgc-export',types:[{description:'Bunker check',accept:{'application/json':['.json']}}]})}catch(e){if(e.name=='AbortError')return;fh=null}
    if(fh){take(await fh.getFile());return}}
   pick.value='';pick.click()}}
 const db=$('aldir');let dir=null;if(db){
 const label=state=>{db.textContent=state=='none'?'Link HD Courses folder':state=='ask'?'Allow reading HD Courses':'Look in HD Courses again';
  db.title=state=='none'?'Pick your HD Courses folder once; then this page reads each course\'s newest bunker check by itself':'Reads the newest bunker check for this course from your HD Courses folder'};
 // the newest of this course's bunker checks in the folder, if newer than the one shown
 const scan=async quiet=>{say('Looking in HD Courses for this course\'s bunker check…');let best=null,bf='';
  try{for(const h of await alfiles(dir)){const f=await h.getFile(),d=await parse(f);if(d&&almatch(c,d,f.name)=='yes'&&(!best||(d.made||'')>(best.made||''))){best=d;bf=f.name}}}
  catch{say('Couldn\'t read the HD Courses folder. Click Link HD Courses folder and pick it again.');label('none');return}
  const now=alcur(c).made;
  if(!best){say(quiet?'':'No bunker check for this course in HD Courses yet.');return}
  if(!now||(best.made||'')>now)use(best,bf,'New bunker check found in HD Courses');else say(quiet?'':`Up to date with HD Courses (${bf}, ${fday(best.made)}).`)};
 const ready=async(ask,quiet)=>{let p=await dir.queryPermission({mode:'read'});if(p=='prompt'&&ask)p=await dir.requestPermission({mode:'read'});
  if(p=='granted'){label('ok');await scan(quiet)}else{label('ask');say(quiet?'':'The browser needs your OK to read HD Courses again.')}};
 db.onclick=async()=>{try{if(!dir){dir=await showDirectoryPicker({id:'okw-hd-courses',mode:'read'});await alidb('readwrite',s=>s.put(dir,'hd'))}await ready(true,false)}
  catch(e){if(e.name!='AbortError')say('Couldn\'t open that folder.')}};
 label('none');alidb('readonly',s=>s.get('hd')).then(h=>{if(h){dir=h;return ready(false,true)}}).catch(()=>{});
 // another device's reading arriving through the GitHub sync
 }
 addEventListener('okw-synced',()=>alshow());
 // Read course (owner, Dec 2 2026): fill the boxes from the course's .course file. With the linked "_00New Converted"
 // folder (Documents\My Games\PGA TOUR 2K25\Courses\_00New Converted, letter folders A-C ... T-Z; handle 'conv' in
 // IndexedDB 'okw-files') it finds the newest file named for this course; otherwise a file window. When the boxes
 // already hold values that differ, he chooses: replace them all, or only fill the empty boxes.
 const rc=$('grc');if(rc){const q=$('grq'),cf=$('gcf');let cdir=null;
  const say=(h,html)=>{q.hidden=!h;if(html)q.innerHTML=h;else q.textContent=h||''};
  // the picked file's own numbers in the boxes straight away (only on this screen; the guide gets them from Update Numbers)
  const look=async f=>{say(`Reading ${f.name}… (big files take a few seconds)`);const {v}=courseSettings(await courseOpen(f),await gnames());
   box.querySelectorAll('.ro1 [data-k]').forEach(i=>{const k=i.dataset.k,x=k=='Tee Texture'?v['Green Texture']??'':v[k]??'';if(i.tagName=='SELECT'&&x&&![...i.options].some(o=>o.value==x||o.text==x))i.add(new Option(x,x),1);if(i.type=='number'&&x&&isNaN(x))i.type='text';i.value=x;i.parentNode.classList.remove('df')});overName=f.name;over={...v,'Tee Texture':v['Green Texture']??''};tiles();mark()};
  const pick=async()=>{if(window.showOpenFilePicker){try{const [fh]=await showOpenFilePicker({id:'okw-course-read',types:[{description:'2K25 course',accept:{'application/octet-stream':['.course']}}]});return await fh.getFile()}catch(e){if(e.name=='AbortError')return null}}
   return new Promise(res=>{const p=document.createElement('input');p.type='file';p.accept='.course';p.onchange=()=>res(p.files[0]||null);p.click()})};
  // every file named for this course in the linked folder, newest first (owner, Dec 3 2026: "choices with dates")
  const find=async()=>{if(!cdir)return [];let p=await cdir.queryPermission({mode:'read'});if(p=='prompt')p=await cdir.requestPermission({mode:'read'});if(p!='granted')return [];
   const got=[];for(const {h,where} of await coursefiles(cdir)){if(!courseMatch(c,h.name))continue;got.push({f:await h.getFile(),where})}return got.sort((a,b)=>b.f.lastModified-a.f.lastModified)};
  const when=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
  // point the guide at one file ('Use File', synced; db_sync.py keeps it and the next rebuild reads that file); 'auto' = the published file again, else the newest
  const use=async(name,f)=>{const all=gstore.get();(all[c.s]??={})['Use File']=name;gstore.set(all);mark();if(f)await look(f);
   say(name=='auto'?'The guide will follow the published file again (the newest one if none is published). Run Update Numbers to put it on the guide.':`Picked: ${name}. The guide has not been updated yet; it will follow this file the next time you update it.`)};
  const other=async()=>{const f=await pick();if(f)await use(f.name,f);else say('')};
  const choose=list=>{const cu=gmine(c)['Use File'],at=list.findIndex(x=>x.f.name==(cu&&cu!='auto'?cu:c.gm?.src?.[0]));say(`<b>Files for ${esc(c.n)}</b> (newest first)<span class="grql">${list.map((x,i)=>`<label><input type="radio" name="grqp" value="${i}"${i==Math.max(0,at)?' checked':''}> <b>${esc(x.f.name.replace(/\.course$/i,''))}</b> · <i>${esc(x.where)}</i> · saved ${esc(when(x.f.lastModified))}${i==at?' <span class="grqn">the guide follows this</span>':''}</label>`).join('')}</span>
    <span class="grqb"><button type="button" class="btn sm go" id="grqu" title="The guide follows this file from now on">Use this file</button>${c.gm?.pin||cu&&cu!='auto'?'<button type="button" class="btn sm" id="grqr" title="Stop following one picked file">Follow the published file</button>':''}<button type="button" class="btn sm" id="grqo">Other file…</button><button type="button" class="btn sm" id="grqc">Cancel</button></span>`,true);
   $('grqu').onclick=()=>{const f=list[+(q.querySelector('input[name=grqp]:checked')?.value||0)].f;use(f.name,f).catch(bad)};if($('grqr'))$('grqr').onclick=()=>use('auto');
   $('grqo').onclick=()=>other().catch(bad);$('grqc').onclick=()=>say('')};
  const bad=e=>say(`Couldn't read that file: ${typeof e=='string'?e:'it may not be a 2K25 course file'}.`);
  rc.onclick=async()=>{rc.disabled=true;try{let list=[];if(cdir){say('Looking in your 2K25 folders for this course…');list=await find().catch(()=>[])}
    if(list.length){choose(list);return}
    say(cdir?'No file named for this course in your 2K25 folders: pick it.':'');await other()}
   catch(e){bad(e)}finally{rc.disabled=false}};
  if(cf){const lab=()=>{cf.textContent=cdir?`${cdir.name} folder ✓`:'Link Courses folder';cf.title=cdir?'Read course lists this course\'s files from here. Click to pick a different folder.':'Pick your 2K25 Courses folder once (Documents\\My Games\\PGA TOUR 2K25\\Courses); Read course then lists each course\'s files from it, _00New Converted and Published. Read only: nothing is ever changed there.'};lab();
   cf.onclick=async()=>{try{cdir=await showDirectoryPicker({id:'okw-converted',mode:'read'});await alidb('readwrite',s=>s.put(cdir,'conv'));lab();say(`Linked ${cdir.name} (read only). Read course now lists this course's files from it.`)}catch(e){if(e.name!='AbortError')say('Couldn\'t open that folder.')}};
   alidb('readonly',s=>s.get('conv')).then(h=>{if(h){cdir=h;lab()}}).catch(()=>{})}}
 box.querySelectorAll('.bpsw button').forEach(b=>b.onclick=()=>{box.querySelectorAll('.bpsw button').forEach(x=>{x.classList.toggle('on',x==b);x.setAttribute('aria-pressed',x==b)});$('bpi').src=$('bpa').href=b.dataset.i;
  $('bpi').alt=b.dataset.i.endsWith('-a.jpg')?`USGS aerial photo of ${c.n}, same ground as the build picture`:`Top-down picture of the PGA Tour 2K25 build of ${c.n}`});
 if($('bpa'))$('bpa').onclick=e=>{e.preventDefault();bigpic($('bpi').getAttribute('src'),$('bpi').alt,$('bpa'))};
 $('gdl').onclick=()=>fileout(`${c.s}-2k25-settings.csv`,gcsv([[c.n,k=>{const i=box.querySelector(`[data-k="${k}"]`);return i?i.value.trim():String((over||base)[k]??alcur(c)[{'Align Checked':'made','Align Bunkers':'m'}[k]]??'')}]]),'text/csv');
 mark()}
async function kit(){
 const slug=new URLSearchParams(location.search).get('c'),K=$('kit');
 if(!slug||!/^[a-z0-9-]+$/.test(slug)){K.innerHTML='<p>Choose a course from the <a href="index.html">course list</a>.</p>';return}
 let c;try{c=await fetch(`data/c/${slug}.json`).then(r=>{if(!r.ok)throw 0;return r.json()})}catch{K.innerHTML='<p>That course was not found. Go back to the <a href="index.html">course list</a>.</p>';return}
 fetch('data/index.json').then(r=>r.json()).then(d=>progress(d));
 pinprune(c);document.title=c.n+' Build Kit';const s=store.get(),me=s[c.s]||{};
 const ck=(st,t,sub)=>`<li><i class="${st}">${st=='y'?'✓':st=='p'?'~':'✕'}</i><span>${t}${sub?`<small>${sub}</small>`:''}</span></li>`;
 // Hole shapes: what OpenStreetMap really has (c.sh counts; c.shp is the build's strict rating: ✓ a green for
 // every hole plus fairways or bunkers, ~ incomplete, ✕ none — hole lines or water alone don't count).
 const shapes=c=>{const s=c.sh||{},nm={green:['green','greens'],fairway:['fairway','fairways'],tee:['tee box','tee boxes'],bunker:['bunker','bunkers'],water:['water area','water areas']},
  list=Object.entries(s).filter(([k])=>nm[k]).map(([k,n])=>`${n} ${nm[k][n>1?1:0]}`).join(', '),st=c.shp||'n',nh=c.h||c.mapped||18,
  // clubhouse, driving range and cart paths: listed so he knows they're in OpenStreetMap (not part of the rating;
  // the range is drawn on the map, the others aren't)
  ext=[s.clubhouse?(s.clubhouse>1?`${s.clubhouse} clubhouses`:'clubhouse'):'',s.driving_range?(s.driving_range>1?`${s.driving_range} driving ranges`:'driving range'):'',s.tee_names&&s.tee_names.length?`tees named ${s.tee_names.join(', ')}`:'',s.cartpath_m?`${s.cartpath_m>=1000?(s.cartpath_m/1000).toFixed(1)+' km':s.cartpath_m+' m'} of cart paths`:'',s.path_m?`${s.path_m>=1000?(s.path_m/1000).toFixed(1)+' km':s.path_m+' m'} of walking paths`:''].filter(Boolean).join(' · '),xt=ext?` · ${ext}`:'';
  const miss=st=='p'?[(s.green||0)<nh?`${(s.green||0)?'only '+s.green:'no'} green${s.green==1?'':'s'} for ${nh} holes`:'',!(s.fairway||s.bunker)?'no fairways or bunkers':''].filter(Boolean).join(', '):'';
  return ck(st,'Hole shapes',(st=='y'?list:st=='p'?`Incomplete: ${miss}. Has ${list}`:c.mapped?`No greens, fairways or bunkers mapped yet${s.water?` (only ${list})`:''}`:ext?'No greens, fairways or bunkers mapped':'Not mapped')+xt)};
 const lat=c.la,lon=c.lo,mb=a=>a.reduce((x,i)=>x+i.mb,0),feet=(c.pn||'').includes('ftUS');
 const ft=a=>`<div class="sw"><table><thead><tr><th>File</th><th>EPSG</th><th>Size</th><th>Published</th></tr></thead><tbody>${a.map(f=>`<tr><td><a href="${esc(f.u)}">${esc(f.t.replace('USGS Lidar Point Cloud ','').replace('USGS 1 Meter ',''))}</a></td><td>${f.e??''}</td><td>${f.mb} MB</td><td>${esc(f.d||'')}</td></tr>`).join('')}</tbody></table></div>`;
 const earth=c.pin?`https://earth.google.com/web/search/${c.pin[0]},${c.pin[1]}`:`https://earth.google.com/web/@${lat},${lon},400a,2500d,35y,0h,0t,0r`;
 // PC: a computer with a mouse or trackpad. Phones and tablets (no mouse pointer) don't get the PC-only tools:
 // Download Course Preview and Check OpenStreetMap (owner, Nov 8 2026). Draw hole map / Edit shapes: tablets too (Dec 22 2026).
 const PC=!matchMedia('(hover:none)').matches,links=[];
 if(lat){links.push(['Satellite view in Google Maps',`https://www.google.com/maps/@${lat},${lon},1200m/data=!3m1!1e3`,'Latest imagery, good for checking bunkers and paths']);links.push(['Open in Google Earth',earth,c.pin?'Goes to this course\'s pin. 3D view for reading slopes':'3D view for reading slopes']);links.push(['OpenStreetMap',`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`,c.x?'Streets and buildings; no golf holes mapped there':c.lay=='Traced hole map'?'Not mapped there yet. Add the holes to replace the traced ones':'The source of the hole lines'])}
 if(c.w)links.push(['Club website',c.w,'Clubhouse photos and current details']);{const g=encodeURIComponent;links.push(['Find on GolfPass',c.curl&&c.curl.includes('golfpass.com')?c.curl:`https://www.google.com/search?q=${g(`site:golfpass.com "${c.n}" ${c.ci}${c.x?'':' Oklahoma'}`)}`,'Scorecard and hole-by-hole layout']);links.push(['Find on GolfTraxx',`https://www.google.com/search?q=${g(`GolfTraxx "${c.n}" ${c.ci}${c.x?'':' Oklahoma'}`)}`,'Hole info and GPS layout (also in the GolfTraxx app)'])}if(c.curl)links.push(['Scorecard source',c.curl,c.csrc==='Official'?'Official card':'Directory listing']);
 const facts=[['Address',[c.a,c.ci,c.z].filter(Boolean).join(', ')],['Type',c.t],['Designer',c.ar],['Opened',c.yr],['Rating and slope',c.sl?`${c.ra} / ${c.sl}`:''],['Our difficulty label',c.d&&c.d+(c.dsrc=='estimate'?' (estimated: short course, no published rating)':c.dsrc?` (slope from ${c.dsrc})`:'')],['Grass',[c.fg,c.gg].filter(Boolean).join(' fairways, ')+(c.gg?' greens':'')],['Also known as',c.aka],['Ranking',c.rk],['On site',c.am.join(', ')],['Tournaments',c.ev.map(e=>e.y+' '+e.e).join('; ')]].filter(x=>x[1]);
 const cmpb=refAt(/\/compare(\.html)?$/);K.innerHTML=`<a class="back" id="back" href="${cmpb?esc(REF.pathname+REF.search):'index.html'}">← Back to ${cmpb?'Compare':'courses'}</a><p class="crumb"><a href="index.html">All courses</a> / ${esc(c.r)} / ${esc(c.ci)}</p><h1>${esc(c.n)}</h1>
 <p class="sum">${c.st!='Active'?`<span class="lost ${c.st}">${c.st=='Unconfirmed'?'Not Confirmed':c.st}</span> `:''}${[c.h?c.h+' holes':'',c.p?'par '+c.p:'',c.y?fmt(c.y)+' yards':''].filter(Boolean).join(', ')}${c.ci?' in '+esc(c.ci):''}.</p>
 <div class="acts"><button class="btn go" onclick="print()">Print build sheet</button><a class="btn" href="compare.html?add=${c.s}">Compare</a>${PC?sclink(c,'btn','Download scorecard'):''}${PC&&c.img?`<a class="btn" href="img/holes/${c.s}.jpg" download="${esc(c.n.replace(/[\\/:*?"<>|]/g,''))} course preview.jpg">Download Course Preview</a>`:''}${!PHONE&&c.la&&!c.md&&['Aerial only','None','Partial hole map'].includes(c.lay)?`<a class="btn" href="draw.html?c=${c.s}">Draw hole map</a>`:!PHONE&&c.la?`<a class="btn" href="draw.html?c=${c.s}" title="Open the hole editor to fix this course's greens, fairways, tees, bunkers, paths and water for your own TGC file (Open .osm file or Load from OSM, then Save for TGC)">Edit shapes</a>`:''}${!PHONE&&c.la&&!c.md?'<button class="btn" id="mapck" type="button" title="Is the tracing on this device ready for Full OSM?">Check my map</button>':''}${PC&&c.ob&&!c.x?'<button class="btn" id="osmck" type="button">Check OpenStreetMap</button>':''}${c.lidar.length?`<a class="btn" href="#lidar">Point cloud files, EPSG ${c.pe}</a>`:''}</div><p class="osmst" id="osmst" role="status" hidden></p>
 <div class="lead"><figure class="view"><div class="vt">${c.img?`<button aria-pressed="true" data-v="holes">Hole map</button><button aria-pressed="false" data-v="aerial">Clean aerial</button>${c.pin?'<button aria-pressed="false" data-v="pin">Satellite pin</button>':''}`:'<button aria-pressed="true" data-v="none">Aerial</button>'}<button aria-pressed="false" data-v="game">Game</button><button aria-pressed="false" data-v="pics"${(c.pics||[]).length?'':' hidden'}>Pictures</button>${c.vid?'<button aria-pressed="false" data-v="video">Video</button>':''}</div><div id="vv" hidden></div><div id="vq" hidden role="region" aria-label="Pictures of ${esc(c.n)}"></div><div id="vg" hidden role="region" aria-label="PGA Tour 2K25 settings for ${esc(c.n)}">${game(c)}</div>${c.img?`<img id="vi" width="1200" height="900" src="img/holes/${c.s}.jpg" alt="Aerial of ${esc(c.n)} with mapped holes"><div id="vh" hidden role="region" aria-label="Zoomable hole map of ${esc(c.n)}"></div>${c.pin?`<div id="vf" hidden role="region" aria-label="Satellite map with the pin for ${esc(c.n)}"></div>`:''}<figcaption><span id="vc">${c.lay=='Traced hole map'?`${c.mapped} holes traced by hand on this aerial. Routes are approximate; check them against the course before building.`:c.mapped?`${c.mapped} numbered tees mapped. White lines are hole routes; shaded areas are fairways, greens, tees and bunkers.`:'No hole routes mapped here yet, so this is the plain aerial.'}${c.size?` Area shown is about ${c.size[0]} by ${c.size[1]} km.`:''}${c.geo?' Location comes from the street address and may be off.':''}<span id="vz" hidden> ${PC?'Click the map, then scroll to zoom; drag to move.':'Drag with one finger to move the map; pinch to zoom. Scroll the page outside the map.'}</span></span>${c.pin?`<span id="vp" hidden>Satellite map centered on this course's Google Earth pin. Click the flag or this link: <a href="${earth}" target="_blank" rel="noopener">Open the pin in Google Earth</a></span>`:''}</figcaption>`:'<div class="none" id="vn">No location on record, so there is no aerial for this course.</div>'}</figure>
 <aside class="rail"><h2>What's ready</h2><ul class="check">
 ${ck(c.card=='Full'?'y':c.card=='None'?'n':'p','Scorecard',c.card=='Full'?`Hole by hole, ${c.csrc=='OpenGolfAPI'?'database record':c.csrc.toLowerCase()+' source'}`:c.card)}
 ${ck(c.lay=='Full hole map'?'y':c.lay=='Partial hole map'||c.lay=='Traced hole map'?'p':'n','Hole map',c.lay=='Traced hole map'?'Traced from the aerial, approximate':c.lay)}
 ${shapes(c)}
 ${ck(c.lidar.length?'y':'n','Point cloud',c.lidar.length?`EPSG ${c.pe}, ${feet?'US survey feet':'meters'}, ${c.lidar.length} ${c.lidar.length==1?'tile':'tiles'}, about ${fmt(Math.round(mb(c.lidar)))} MB`:'No match, location unknown')}
 ${ck(c.sl?'y':'n','Rating and slope',c.sl?`${c.ra} / ${c.sl}`:'Not found')}</ul>
 <h2>Your build</h2><label for="bs">Status</label><select id="bs"><option value="">${esc(c.os||'No OSM')} (automatic)</option><option>LIDAR done</option><option value="Built">Published</option><option>Done by Others</option></select><label for="bl">Local area</label><select id="bl"><option value="">None</option>${LA.map(a=>`<option value="${a[0]}">${esc(a[1])}</option>`).join('')}</select><label for="bn">Notes</label><textarea id="bn" placeholder="Share code, corrections, what's left"></textarea></aside></div>
 <section class="printonly pgame" id="pgame">${gprint(c)}</section><section class="printonly pnotes"><h2>Notes:</h2><div class="pnl"></div></section>
 ${c.lidar.length?`<section class="sec" id="lidar"><h2>Point cloud files</h2><p>These are the primary terrain files for this course. Use them on their own, with no conversion.</p>
 <dl class="facts pc"><dt>EPSG</dt><dd><b>${c.pe}</b>, ${esc(c.pn)}</dd><dt>Units</dt><dd>${feet?'US survey feet, for position and height':'Meters, for position and height'}</dd><dt>Files</dt><dd>${c.lidar.length} ${c.lidar.length==1?'tile':'tiles'}, about ${fmt(Math.round(mb(c.lidar)))} MB</dd><dt>In TGC Tools</dt><dd>Leave Force EPSG and the unit override blank. If the tool can't detect the projection, enter EPSG ${c.pe}${feet?' and a unit of 0.3048006096012192':''}.</dd></dl>${tgcbox(c)}
 <p class="acts"><a class="btn go" href="files/lidar/${c.s}.txt" download>Download point cloud link list</a> <a class="btn" href="files/Primary_Build_Files.csv" download>Download EPSG list, all courses</a>${PC&&c.ob&&!window.OKW_PREVIEW?' <button type="button" class="btn" id="lidck" aria-pressed="false" aria-controls="lidbox">Show LIDAR</button>':''}</p>
 <div id="lidbox" class="lidbox" hidden><div id="lidmap" class="lidmap"></div><p id="lidnote" class="lidnote" aria-live="polite"></p><div id="lidlist" class="lidlist"></div><p id="lidst" class="lidst" role="status"></p></div>
 <p>USGS limits rapid requests, so set a download manager to one or two files at a time and retry any that fail. Save all of a course's tiles in one folder.</p>
 <details open id="lidfiles"><summary>Point cloud tiles (LAZ): ${c.lidar.length} ${c.lidar.length==1?'file':'files'}</summary>${ft(c.lidar)}</details>
 <details><summary>Using LIDAR in 2K25</summary><p>The <a href="https://github.com/malifica/TGC-Designer-Tools/releases" rel="noopener">2K25 version of TGC Designer Tools</a> (Beta 3.1 or later) reads the coordinate system from each file and scales feet to meters itself, for both position and height. It works from local LAZ files and a local OpenStreetMap file, and exports a .course file. This workflow hasn't been tested here, so try one course before relying on it.</p><ul class="lk"><li><a href="https://tgctours.proboards.com/board/97/tgc-golf-tools-lidar-osm" rel="noopener">TGC Golf Tools, LIDAR and OSM forum</a></li><li><a href="https://tgctours.proboards.com/thread/36147/lidar-courses-2k25-resolution-bunkers" rel="noopener">LIDAR courses in 2K25 thread</a></li></ul></details>
 ${c.dem.length?`<details><summary>Backup only: 1-meter elevation model, ${c.dem.length} ${c.dem.length==1?'file':'files'}</summary><p>You don't need these for a normal build. Use them only if the point cloud won't load, and never combine them with it, because they use a different coordinate system.</p>${ft(c.dem)}</details>`:''}</section>`:''}
 ${!c.lidar.length&&c.tgc?`<section class="sec"><h2>LIDAR tool</h2>${tgcbox(c)}</section>`:''}
 <section class="sec"><h2>Scorecard</h2>${c.sc&&!window.OKW_PREVIEW?(()=>{const im=`<img src="img/scorecards/${c.s}.jpg" width="1600" height="800" loading="lazy" alt="Printable scorecard for ${esc(c.n)}">`;
  // PC: the card across the page, opening the PDF; phones: just the picture (owner, Nov 17 2026)
  return PC?`<figure class="scimg"><a href="files/scorecards/${c.s}.pdf" target="_blank" rel="noopener">${im}</a><figcaption>Printable scorecard, 11 by 5.5 inches. Click the card to open it, or ${sclink(c,'','download the PDF')}.</figcaption></figure>`:`<figure class="scimg">${im}</figure>`})():''}${scorecard(c)}
 ${c.teelist.length?`<details open><summary>Tees, ratings and slopes</summary><div class="sw">${teeTable(c.teelist)}</div></details>`:''}</section>
 <section class="sec two"><div><h2>Course facts</h2><dl class="facts">${facts.map(f=>`<dt>${f[0]}</dt><dd>${esc(f[1])}</dd>`).join('')}${c.nb?`<dt>Nearby (10 mi)</dt><dd class="nb">${c.nb.map(n=>`<a href="course.html?c=${encodeURIComponent(n[0])}">${esc(n[1])}</a> (${n[2]} mi)`).join(', ')}</dd>`:''}</dl></div><div><h2>Reference links</h2><ul class="lk">${links.map(l=>`<li><a href="${esc(l[1])}" target="_blank" rel="noopener">${esc(l[0])}</a><small>${esc(l[2])}</small></li>`).join('')}</ul></div></section>
 ${c.note&&c.st!='Active'?`<section class="sec"><h2>Data note</h2><p>${esc(c.note)}</p></section>`:''}
 ${c.cnote||c.pnote?`<section class="sec cnotes"><h2>Scorecard notes</h2>${[c.cnote,c.pnote].filter(Boolean).map(t=>`<p>${esc(t)}</p>`).join('')}</section>`:''}`;
 document.querySelectorAll('.vt button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.vt button').forEach(x=>x.setAttribute('aria-pressed',x==b));const v=b.dataset.v,pin=v=='pin',pq=v=='pics',gm=v=='game'||pq||v=='video';vidshow(c,v=='video');
  $('vg').hidden=v!='game';$('vq').hidden=!pq;if($('vn'))$('vn').hidden=gm;if(!c.img)return;
  $('vi').hidden=pin||gm;$('vc').hidden=pin||gm;$('vh').hidden=true;$('vz').hidden=true;if(c.pin){$('vf').hidden=!pin;$('vp').hidden=!pin}
  if(pin)pinmap(c.pin);else if(v=='holes')holemap(c);else if(!gm)$('vi').src=`img/${v}/${c.s}.jpg`});
 if(c.img)holemap(c);  // the Hole map view opens as the zoomable map
 // his own pictures of the real course (Dec 22 2026)
 {const tab=document.querySelector('.vt [data-v=pics]');picwire($('vq'),{slug:c.s,cap:true,list:()=>(c.pics||[]).map((p,i)=>[`img/pictures/${c.s}/${p.f}`,p.n?`${c.n}: ${p.n}`:`${c.n}: picture ${i+1}`,p]),set:x=>c.pics=x,stem:p=>p.o,can:()=>tab.hidden=false})}
 gwire(c);addEventListener('beforeprint',()=>{$('pgame').innerHTML=gprint(c)});  // print the Game tab as it is now
 // Back returns to the list as it was: browser history when we came from it, otherwise the saved search.
 // Go back (keeping the list's search and scroll) only when the page before was the home page, never the hole editor.
 $('back').onclick=e=>{if((cmpb||refAt(/(\/|index\.html|home\.html)$/))&&stepBack()){e.preventDefault();history.back()}};
 if($('osmck'))$('osmck').onclick=()=>osmCheck(c);if($('mapck'))$('mapck').onclick=()=>mapCheckPage(c);
 if($('lidck'))$('lidck').onclick=()=>lidarCheck(c);
 $('bs').value=me.st||'';$('bn').value=me.note||'';$('bl').value=me.loc||'';
 // status, local area (Dec 9 2026) and notes save together; any other field in the entry is kept, and an empty entry goes
 const save=()=>{const v=store.get(),e={...(v[c.s]||{}),st:$('bs').value,note:$('bn').value,loc:$('bl').value};if(!e.loc)delete e.loc;
  v[c.s]=e;if(Object.values(e).every(x=>!x))delete v[c.s];store.set(v);fetch('data/index.json').then(r=>r.json()).then(d=>progress(d))};
 $('bs').oninput=save;$('bn').oninput=save;$('bl').oninput=save;
 // a sync from another device updated this course: show it unless he's typing here right now
 addEventListener('okw-synced',()=>{const m=store.get()[c.s]||{};if(document.activeElement!==$('bs'))$('bs').value=m.st||'';if(document.activeElement!==$('bn'))$('bn').value=m.note||'';if(document.activeElement!==$('bl'))$('bl').value=m.loc||'';fetch('data/index.json').then(r=>r.json()).then(d=>progress(d))})}
