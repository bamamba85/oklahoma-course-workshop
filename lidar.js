// LIDAR kept on GitHub and on the device (owner, Dec 22 2026: "way to save lidar data view data so instant load"; "a github
// storage so devices would have the same lidar every time"). His PRIVATE repository okw-lidar (same owner and key as the
// progress sync, see SYNC in app.js) holds one folder per course: info.json, picture-<id>.webp|png (the course's LIDAR picture),
// view-<id>.pack (USGS's shaded ground) and photo-<id>.pack (USGS's NAIP photo; owner: "should we add the usgs aerials"). A pack is
// JPEG pieces one after another, listed in info.json. Build Kit/lidar_store.py fills
// it from the PC. A course opened here is copied into this browser (IndexedDB 'okw-lidar'), so next time it opens at once; when
// GitHub has a newer copy (another file name) that one is fetched. LIDAR loaded here first goes up to GitHub for the others.
// Tracing and its sync are never touched; if the browser runs out of room, LIDAR copies go first (free()).
const okwLidar=(()=>{const REPO='okw-lidar',API='https://api.github.com/repos/';let dbp=null;
 const open=()=>dbp||(dbp=new Promise((ok,no)=>{const to=setTimeout(()=>no(Error('slow')),8000),r=indexedDB.open('okw-lidar',1);r.onupgradeneeded=()=>r.result.createObjectStore('c');
  r.onerror=()=>{clearTimeout(to);no(r.error)};r.onsuccess=()=>{clearTimeout(to);const d=r.result;d.onclose=()=>{dbp=null};d.onversionchange=()=>{d.close();dbp=null};ok(d)}}).catch(e=>{dbp=null;throw e}));
 const tx=async(mode,f)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('c',mode),o={};t.oncomplete=()=>ok(o.r);t.onerror=t.onabort=()=>no(t.error||Error('stopped'));f(t.objectStore('c'),o)})};
 const get=s=>tx('readonly',(st,o)=>{const g=st.get(s);g.onsuccess=()=>{o.r=g.result}});
 const change=(s,f)=>tx('readwrite',st=>{const g=st.get(s);g.onsuccess=()=>st.put(f(g.result||{info:{}}),s)});
 // the courses kept here, longest unused first (never the open one)
 const oldest=s=>tx('readonly',(st,o)=>{const L=[];o.r=L;st.openCursor().onsuccess=e=>{const c=e.target.result;if(c){if(c.key!==s)L.push([c.value.used||0,c.key]);c.continue()}}}).then(L=>L.sort((a,b)=>a[0]-b[0]).map(x=>x[1]));
 const full=e=>e?.name=='QuotaExceededError';
 // keep one part; when the browser is out of room the longest unused courses make way. false = shown now, not kept
 async function keep(s,k,info,blob){let L=null;for(;;){try{await change(s,r=>({...r,info:{...r.info,[k]:info},[k]:blob,used:Date.now()}));return true}
  catch(e){if(!full(e))return false;L??=await oldest(s).catch(()=>[]);if(!L.length)return false;const x=L.shift();try{await tx('readwrite',st=>st.delete(x))}catch{return false}}}}
 // draw.js asks when tracing couldn't be saved: true if room was the trouble and the LIDAR copies were cleared
 async function free(){try{await tx('readwrite',st=>st.put(new Blob([new Uint8Array(2e6)]),'_room'));await tx('readwrite',st=>st.delete('_room'));return false}
  catch(e){if(!full(e))return false;try{await tx('readwrite',st=>st.clear());return true}catch{return false}}}
 const repo=()=>{const c=SYNC.cfg();return c?API+c.repo.split('/')[0]+'/'+REPO:null};
 const hdr=raw=>({Authorization:'Bearer '+SYNC.cfg().key,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'});
 const b64=async b=>{const u=new Uint8Array(await b.arrayBuffer()),o=[];for(let i=0;i<u.length;i+=0x8001-3)o.push(btoa(String.fromCharCode(...u.subarray(i,i+0x8001-3))));return o.join('')};  // 32766 bytes a time: a multiple of 3
 const id=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-1',await b.arrayBuffer()))].slice(0,5).map(x=>x.toString(16).padStart(2,'0')).join('');
 const NAME={pic:/^picture-[0-9a-f]{10}\.(webp|png)$/,view:/^view-[0-9a-f]{10}\.pack$/,photo:/^photo-[0-9a-f]{10}\.pack$/},KINDS=['photo','view','pic'],ok1=(k,i)=>i&&NAME[k].test(i.f)&&i.n>0;
 // one open course. on(kind) is called when its 'pic' or 'view' is ready to show; ready = both places have been looked at
 function course(slug,on){const have={},me={have,state:'looking',ready:null,put};
  // info.json there: {data, sha}; data null = this course isn't stored yet. Throws 'nokey' when the key can't see the repository
  async function read(){const u=repo();if(!u)throw 'nokey';const r=await fetch(`${u}/contents/${slug}/info.json`,{headers:hdr(),cache:'no-store',signal:AbortSignal.timeout(20000)});
   if(r.status==404){const q=await fetch(u,{headers:hdr(),cache:'no-store'});if(!q.ok)throw 'nokey';return {data:null}}
   if(r.status==401||r.status==403)throw 'nokey';if(!r.ok)throw 'net';const m=await r.json(),d=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m.content.replace(/\s/g,'')),c=>c.charCodeAt(0))));
   if(d?.v!==1)throw 'net';return {data:d,sha:m.sha}}
  const write=async(p,blob,sha)=>fetch(`${repo()}/contents/${slug}/${p}`,{method:'PUT',headers:{...hdr(),'Content-Type':'application/json'},body:JSON.stringify({message:`LIDAR ${slug}`,content:await b64(blob),...(sha?{sha}:{})})});
  async function send(k){const h=have[k],i={...h.info};delete i.up;
   const a=await write(i.f,h.blob);if(!a.ok&&a.status!=422)return false;  // 422: that very file is already there
   for(let t=0;t<4;t++){const {data,sha}=await read(),r=await write('info.json',new Blob([JSON.stringify({...(data||{v:1}),[k]:i},null,1)]),sha);
    if(r.ok){h.info=i;await keep(slug,k,i,h.blob);return true}if(r.status!=409&&r.status!=422)return false}
   return false}
  // LIDAR loaded on this device: shown already; keep it, then send it up. up = not on GitHub yet, tried again at the next opening
  async function put(k,blob,info,ext){const i={...info,f:`${k=='pic'?'picture':k}-${await id(blob)}.${ext}`,n:blob.size,up:1};
   if(have[k]?.info.f===i.f)return {kept:true,sent:!have[k].info.up};have[k]={info:i,blob};
   const kept=await keep(slug,k,i,blob);let sent=false;try{sent=await send(k)}catch(e){if(e=='nokey')me.state='nokey'}return {kept,sent}}
  me.ready=(async()=>{try{const r=await get(slug);if(r){for(const k of KINDS)if(r[k]&&ok1(k,r.info?.[k])){have[k]={info:r.info[k],blob:r[k]};on(k)}change(slug,x=>({...x,used:Date.now()})).catch(()=>{})}}catch{}
   try{const {data}=await read();me.state='ok';
    for(const k of KINDS){const i=data?.[k],h=have[k];if(h?.info.up){await send(k).catch(()=>{});continue}
     if(!ok1(k,i)||h?.info.f===i.f)continue;me.state='loading';
     const r=await fetch(`${repo()}/contents/${slug}/${i.f}`,{headers:hdr(true),signal:AbortSignal.timeout(180000)});if(!r.ok)throw 'net';const b=await r.blob();if(b.size!==i.n)throw 'net';
     if(have[k]?.info.up)continue;  // he picked one meanwhile
     have[k]={info:i,blob:b};await keep(slug,k,i,b);on(k)}
    me.state='ok'}catch(e){me.state=e=='nokey'?'nokey':'net'}})();
  return me}
 // USGS's shaded LIDAR ground (3DEP 1 m elevation, "Hillshade Gray") and NAIP photo as 1,024 px pieces, one per map tile of zoom 16
 const Z=16,PX=1024,W=20037508.342789244,ASK='?bboxSR=3857&imageSR=3857&f=image',DEM='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'+ASK+'&renderingRule='+encodeURIComponent('{"rasterFunction":"Hillshade Gray"}');
 const tx_=lo=>(lo+180)/360*2**Z,ty_=la=>(1-Math.log(Math.tan(la*Math.PI/180)+1/Math.cos(la*Math.PI/180))/Math.PI)/2*2**Z;
 const tiles=(s,w,n,e)=>{const o=[];for(let y=Math.floor(ty_(n));y<=Math.floor(ty_(s));y++)for(let x=Math.floor(tx_(w));x<=Math.floor(tx_(e));x++)o.push([x,y]);return o};
 // USGS now and then answers a photo tile all black or purple (see imagery() in app.js): such a piece is asked for in another format
 async function good(b){const m=await createImageBitmap(b),c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(m,0,0,48,48);const d=g.getImageData(0,0,48,48).data;
  let n=0,dark=0,rg=0,bg=0;for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;n++;if(Math.max(d[i],d[i+1],d[i+2])<8)dark++;rg+=d[i]-d[i+1];bg+=d[i+2]-d[i+1]}
  if(n<2300||dark>n*.5||(rg/n>15&&bg/n>15))return null;if(b.type=='image/jpeg')return b;
  c.width=c.height=PX;g.drawImage(m,0,0,PX,PX);return new Promise(ok=>c.toBlob(ok,'image/jpeg',.85))}
 async function piece(x,y,photo){const s=2*W/2**Z,x0=-W+x*s,y1=W-y*s;for(let i=0;i<3;i++){try{const r=await fetch(`${photo?NAIP+ASK:DEM}&format=${photo?['jpg','png','jpgpng'][i]:'jpg'}&bbox=${x0},${y1-s},${x0+s},${y1}&size=${PX},${PX}`,{signal:AbortSignal.timeout(60000)});
   if(r.ok){let b=await r.blob();if(photo&&/^image/.test(b.type))b=await good(b);if(b?.type=='image/jpeg'&&b.size>1000)return b}}catch{}await new Promise(r=>setTimeout(r,1500*(i+1)))}return null}
 // every piece, 4 at a time, the one nearest the middle of the screen first; got(x,y,blob|null) as each arrives
 async function fetchPack(L,mid,got,photo){const Q=L.slice(),R=[];const one=async()=>{while(Q.length){const [mx,my]=[tx_(mid().lng)-.5,ty_(mid().lat)-.5];let b=0;Q.forEach((q,i)=>{if(Math.hypot(q[0]-mx,q[1]-my)<Math.hypot(Q[b][0]-mx,Q[b][1]-my))b=i});
   const [x,y]=Q.splice(b,1)[0],p=await piece(x,y,photo);if(p)R.push([x,y,p]);got(x,y,p)}};
  await Promise.all([one(),one(),one(),one()]);if(R.length<L.length)return null;let at=0;const t=R.map(([x,y,p])=>{const r=[x,y,at,p.size];at+=p.size;return r});
  return {blob:new Blob(R.map(r=>r[2])),info:{z:Z,px:PX,t,made:new Date().toISOString().slice(0,10)}}}
 // a map layer made of stored pieces (P: 'x,y' -> JPEG). has(tile) = these pieces cover that map tile, so USGS needn't be asked
 // for it. shift = the photo shift (PSHIFT): the photo is drawn that far over, as imagery() fetches it.
 const Pack=L.GridLayer.extend({initialize(o){this.P=new Map();L.GridLayer.prototype.initialize.call(this,{minNativeZoom:Z,maxNativeZoom:Z,maxZoom:23,keepBuffer:1,...o})},
  fill(h){this.P.clear();for(const [x,y,at,n] of h.info.t)this.P.set(x+','+y,h.blob.slice(at,at+n,'image/jpeg'));if(this._map)this.redraw()},
  add(x,y,b){this.P.set(x+','+y,b);if(this._map)this.redraw()},
  has(c){if(c.z>=Z){const d=c.z-Z;return this.P.has((c.x>>d)+','+(c.y>>d))}const k=2**(Z-c.z);if(k>8)return false;for(let i=0;i<k;i++)for(let j=0;j<k;j++)if(!this.P.has((c.x*k+i)+','+(c.y*k+j)))return false;return true},
  createTile(c,done){const b=this.P.get(c.x+','+c.y);if(!b){const e=document.createElement('div');setTimeout(done,0,null,e);return e}
   const e=document.createElement('img'),u=URL.createObjectURL(b);e.alt='';e.onload=()=>{URL.revokeObjectURL(u);done(null,e)};e.onerror=()=>{URL.revokeObjectURL(u);done(null,e)};e.src=u;
   const s=this.options.shift;if(s&&(s.e||s.n)){const m=Math.cosh(Math.PI*(1-2*(c.y+.5)/2**Z))/(2*W/2**Z/256);e.style.marginLeft=-s.e*m+'px';e.style.marginTop=s.n*m+'px'}return e}});
 return {course,free,tiles,Pack,fetchPack,Z}})();
