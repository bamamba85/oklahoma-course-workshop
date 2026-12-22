// Hole editor (draw.html?c=<slug>): the owner marks tees, bends and greens on the USGS satellite map
// for a course with no hole map. Routes save in this browser (TRACE in app.js, never 'okw')
// and Export to OSM saves them as a JOSM file. He uploads it to OpenStreetMap himself, then tells Claude
// "update <course name>" and Claude pulls the map from OpenStreetMap (owner, Nov 13 2026; Copy for Claude
// and /holes were retired then).
// Saving: each course's tracing is its own record in the browser's bigger storage (TRACE in app.js, Dec 22 2026; before, all
// of it shared the ~5 million characters of localStorage and saves failed when that was full). A save that fails is
// reported in red, never silently (owner, Dec 1 2026: finished cart paths and tidy work on Cedar Ridge were lost).
(async function draw(){
 const slug=new URLSearchParams(location.search).get('c'),st=$('dst');
 // computer only (owner, Nov 8 2026): on a phone or tablet (no mouse pointer) show a note, load no map or tools
 if(matchMedia('(hover:none)').matches){const ok=slug&&/^[a-z0-9-]+$/.test(slug);
  document.body.innerHTML=`<main class="sec" style="padding:24px 16px;max-width:560px"><a class="back" href="${ok?'course.html?c='+slug:'index.html'}">← Back to ${ok?'course':'courses'}</a><h1>Draw hole map</h1><p>The hole editor works on a computer only. Open this page on your PC.</p></main>`;
  document.body.classList.remove('draw');return}
 if(!slug||!/^[a-z0-9-]+$/.test(slug)){st.textContent='No course chosen. Open this from a course page.';return}
 let c;try{c=await fetch(`data/c/${slug}.json`).then(r=>{if(!r.ok)throw 0;return r.json()})}catch{st.textContent='That course was not found.';return}
 document.title=`Draw ${c.n}`;$('dname').textContent=c.n;$('dback').href=`course.html?c=${slug}`;
 // came here from this course's page: go back to it instead of stacking another visit in the history
 // (the editor adds one history step of its own to catch the browser's Back, so go back two)
 $('dback').onclick=e=>{leaving=true;try{const r=new URL(document.referrer);if(r.origin===location.origin&&r.pathname.endsWith('course.html')&&r.searchParams.get('c')===slug&&history.length>2){e.preventDefault();history.go(-2)}}catch{}};
 if(!c.la){st.textContent='This course has no location yet, so there is nothing to draw on.';return}
 if(!window.L){st.textContent='The map could not load. Check the internet connection and reload.';return}
 // holes from the scorecard: number, par, back-tee yards
 const card=c.holes.length?c.holes.map(h=>({n:+h[0],par:h[1],yd:h[3]?.[0]??null})):Array.from({length:c.h||18},(_,i)=>({n:i+1,par:null,yd:null}));
 let had;try{had=await TRACE.get(slug)}catch(e){st.innerHTML=`<b class="bad">${typeof e=='string'?e:'This browser couldn\'t open its saved tracing. Reload the page; nothing was changed.'}</b>`;return}
 const mine=had||{at:'',h:{}},R=mine.h;let sel=card.find(h=>!(R[h.n]?.length>=2))?.n??card[0].n;
 // every change saves at once; the gauge by the course name says it worked and how big this course's tracing is. The
 // browser's bigger storage holds hundreds of MB or more; amber only when it says it is nearly full
 let unsaved=false,turn=0,tight=false;const gauge=$('dsave');
 const showSaved=()=>{const mb=JSON.stringify(mine).length/1e6;gauge.className='dsave'+(unsaved?' bad':tight?' warn':'');
  gauge.textContent=unsaved?'NOT SAVED':`Saved ✓ · this course ${mb<.1?'under 0.1':mb.toFixed(1)} MB`;
  gauge.title=unsaved?'Your latest changes are only on screen. Click Save for TGC now to keep them in a file, then tell Claude.':`Your work saves in this browser after every change.${tight?' This browser is nearly out of room, so tell Claude.':''}`};
 const room=()=>navigator.storage?.estimate?.().then(e=>{tight=e.quota>0&&e.usage/e.quota>.8;showSaved()}).catch(()=>{});
 // opening a course without changing anything isn't an edit (Dec 22 2026): it must not look newer than another device's work
 mine.osm=mine.osm||[];const body=()=>JSON.stringify({...mine,at:0});let stored='',live=false,touched=false;  // live: set once the page is fully open (end of this function)
 const save=async()=>{if(!live)return;const b=body();if(b===stored&&!unsaved)return;touched=true;mine.at=new Date().toISOString();stored=b;const n=++turn,ok=await TRACE.set(slug,Object.keys(R).length||mine.f?.length||mine.draft?mine:null);
  if(!ok)stored='';if(n!==turn)return;const was=unsaved;unsaved=!ok;showSaved();  // only the latest save speaks
  if(!ok)st.innerHTML='<b class="bad">Not saved: this browser couldn\'t store it.</b> Your work is still on screen. Click <b>Save for TGC</b> now to keep it in a file, and tell Claude.';
  else if(was)st.textContent='Saved again. Everything on screen is safe now.'};
 room();
 showSaved();
 // Back turned off in the editor (owner, Dec 1 2026: his mouse's Back button left the page mid-tracing): the mouse's
 // Back/Forward buttons do nothing here, and the browser's Back (arrow, Alt+Left) stays on the page. "← Back to course"
 // is the way out. A half-drawn shape or a failed save also gets the browser's "Leave site?" question.
 let leaving=false;const nob=()=>{st.textContent='Back is turned off in the editor so your work can\'t be lost by accident. Use "← Back to course" at the top left.'};
 history.pushState({okwDraw:1},'');addEventListener('popstate',()=>{if(leaving)return;history.pushState({okwDraw:1},'');nob()});
 for(const t of ['mousedown','mouseup','auxclick','pointerdown','pointerup'])addEventListener(t,e=>{if(e.button===3||e.button===4){e.preventDefault();e.stopPropagation();if(t==='mouseup')nob()}},true);
 addEventListener('beforeunload',e=>{const r=unsaved||TRACE.risky();if(leaving&&!r)return;if(r||window.okwFeaturesApi?.drawing?.()){e.preventDefault();e.returnValue=''}});
 // zoom to 20 in half steps for fine placement; sharper NAIP photos from zoom 17 (imagery() in app.js)
 const map=L.map('dmap',{zoomControl:true,doubleClickZoom:false,maxZoom:23,zoomSnap:.5,zoomDelta:.5,wheelPxPerZoomLevel:120}).setView([c.la,c.lo],16);
 imagery(map,23);  // 23 for fine shape tracing (owner, Nov 24 2026); the photo is just enlarged past 18
 // a partly mapped course: show its OpenStreetMap shapes, and start from its numbered OSM holes the first time
 mine.osm=mine.osm||[];
 if(c.gj)try{const g=await fetch(`files/geojson/${slug}.geojson`).then(r=>r.json());
  // fairways, greens, tees and bunkers in the same colors as the hole-map pictures (no water), under the hole lines
  map.createPane('shapes').style.zIndex=350;const shp=shapeLayer(g,'shapes');
  // Background on/off (owner, Nov 24 2026): the guide's shapes behind his own, switched apart from Shapes on (his traced shapes)
  if(shp.getLayers().length){shp.addTo(map);shapeKey(g).addTo(map);const bb=$('dbg');bb.hidden=false;
   bb.onclick=()=>{const on=map.hasLayer(shp);on?map.removeLayer(shp):shp.addTo(map);bb.setAttribute('aria-pressed',!on);bb.textContent=on?'Background off':'Background on'}}
  if(!mine.at)for(const f of g.features){const n=parseInt(f.properties.ref);if(f.properties.kind=='hole'&&card.some(h=>h.n==n)&&!R[n]&&f.geometry.type=='LineString'){R[n]=f.geometry.coordinates.map(q=>[q[1],q[0]]);if(f.properties.osm||c.osm?.h.some(h=>h[2]==n))mine.osm.push(n)}}
  // (a hole counts as already in OpenStreetMap only if it carries its OSM record; a traced draft, e.g.
  // Generations Nov 13 2026, starts as his own drawing so Export to OSM includes it)
  if(mine.osm.length)sel=card.find(h=>!(R[h.n]?.length>=2))?.n??sel}catch{}
 const done=Object.values(R).flat();if(done.length>1)map.fitBounds(L.latLngBounds(done),{padding:[40,40]});
 const layer=L.layerGroup().addTo(map);
 // Hole lines on/off (owner, Nov 24 2026): hides the hole lines and tee/green dots while tracing shapes under them
 const lines=on=>{on?layer.addTo(map):map.removeLayer(layer);const b=$('dlines');b.setAttribute('aria-pressed',on);b.textContent=on?'Hole lines on':'Hole lines off'};
 $('dlines').onclick=()=>lines(!map.hasLayer(layer));
 const yards=p=>Math.round(p.slice(1).reduce((s,q,i)=>s+L.latLng(p[i]).distanceTo(L.latLng(q)),0)*1.0936);
 const icon=(cls,html,sz)=>L.divIcon({className:'',html:`<div class="${cls}" style="width:${sz}px;height:${sz}px">${html}</div>`,iconSize:[sz,sz],iconAnchor:[sz/2,sz/2]});
 function chips(){const box=$('dholes');box.textContent='';
  card.forEach(h=>{const p=R[h.n],b=document.createElement('button');b.type='button';const ok=p&&p.length>=2;b.className='hc'+(h.n==sel?' on':'')+(ok?'':' todo');
   let txt='not placed';if(ok){const y=yards(p),d=h.yd?y-h.yd:null;txt=`${y} yd`+(d==null?'':` <span class="${Math.abs(d)<=25?'ok':Math.abs(d)<=60?'mid':'bad'}">${d>0?'+':''}${d}</span>`)}
   b.innerHTML=`<b>${h.n}</b><span>${txt}</span>${h.par?`<small>par ${h.par}${h.yd?' · '+h.yd:''}</small>`:''}${mine.osm.includes(h.n)?'<small title="Already in OpenStreetMap">OSM</small>':''}`;b.onclick=()=>{if(placing){if(R[sel]?.length==1){delete R[sel];save()}setPlacing(false)}sel=h.n;render();const q=R[h.n];if(q&&q.length)map.fitBounds(L.latLngBounds(q),{padding:[80,80],maxZoom:18})};box.append(b)});
  $('dosm').disabled=!fresh().length}
 const fresh=()=>card.filter(h=>R[h.n]?.length>=2&&!mine.osm.includes(h.n));
 let placing=false,FT=null;
 function hint(){const p=R[sel]||[];st.textContent=placing?(p.length==0?`Hole ${sel}: click its tee.`:`Hole ${sel}: now click its green.`)+' (Esc or Cancel to stop)'
  :p.length<2?`Hole ${sel} isn't placed yet. Click Add hole, then click its tee and its green.`:`Hole ${sel} placed. Drag the dots to adjust; click its line to add a bend; right-click or long-press a white bend to remove it.`}
 function render(){layer.clearLayers();
  const order=[...card.filter(h=>h.n!=sel),...card.filter(h=>h.n==sel)];
  for(const h of order){const p=R[h.n];if(!p||!p.length)continue;const on=h.n==sel;
   if(p.length>1){L.polyline(p,{color:'#000',opacity:.45,weight:on?8:6,interactive:false}).addTo(layer);
    const ln=L.polyline(p,{color:on?'#FFD84A':'#fff',weight:on?4:3}).addTo(layer);
    ln.on('click',e=>{L.DomEvent.stopPropagation(e);if(FT?.busy()){FT.click(e.latlng);return}if(placing){place(e.latlng);return}sel=h.n;let best=1,bd=1e18;const pt=map.latLngToLayerPoint(e.latlng);
     for(let i=1;i<p.length;i++){const d=L.LineUtil.pointToSegmentDistance(pt,map.latLngToLayerPoint(p[i-1]),map.latLngToLayerPoint(p[i]));if(d<bd){bd=d;best=i}}
     p.splice(best,0,[e.latlng.lat,e.latlng.lng]);save();render()})}
   p.forEach((q,i)=>{const first=i==0,last=i==p.length-1&&p.length>1;
    const m=L.marker(q,{draggable:true,autoPan:true,zIndexOffset:on?1000:0,icon:first?icon('tee'+(on?' on':''),h.n,28):last?icon('grn','',22):icon('bend','',14)}).addTo(layer);
    m.on('dragstart',()=>{sel=h.n});m.on('drag',e=>{const ll=e.target.getLatLng();p[i]=[ll.lat,ll.lng];layer.eachLayer(x=>{if(x instanceof L.Polyline&&x.getLatLngs().length==p.length)x.setLatLngs(p)})});
    m.on('dragend',()=>{save();render()});m.on('click',e=>{if(FT?.busy()){FT.click(e.latlng);return}if(placing){place(e.latlng);return}if(sel!=h.n){sel=h.n;render()}});
    if(!first&&!last)m.on('contextmenu',()=>{p.splice(i,1);save();render()})})}
  chips();hint()}
 // Add hole: the map switches to crosshairs; the next two clicks are the tee and the green.
 function setPlacing(on){placing=on;$('dmap').classList.toggle('placing',on);$('dadd').setAttribute('aria-pressed',on);$('dadd').textContent=on?'Cancel':'Add hole';hint()}
 function place(ll){const p=R[sel]||(R[sel]=[]);p.push([ll.lat,ll.lng]);save();
  if(p.length<2){render();return}
  const was=sel,nx=card.find(h=>!(R[h.n]?.length>=2));setPlacing(false);if(nx)sel=nx.n;render();
  st.textContent=`Hole ${was} placed.`+(nx?` Click Add hole to place hole ${nx.n}.`:' Every hole is placed. Click Export to OSM when they look right.')}
 $('dadd').onclick=()=>{
  if(placing){if(R[sel]?.length==1){delete R[sel];save()}setPlacing(false);render();return}
  const h=R[sel]?.length>=2?card.find(x=>!(R[x.n]?.length>=2)):card.find(x=>x.n==sel);
  if(!h){st.textContent='Every hole is placed. To redo one, pick it and click Clear hole.';return}
  FT?.cancel();lines(true);sel=h.n;delete R[sel];render();setPlacing(true)};
 addEventListener('keydown',e=>{if(e.key=='Escape'&&placing)$('dadd').click()});
 map.on('click',e=>{if(FT?.busy())return;if(placing){place(e.latlng);return}if(!(R[sel]?.length>=2))st.textContent=`Click Add hole to place hole ${sel}.`});
 const cur=()=>R[sel]||[];
 $('dbend').onclick=()=>{const p=cur();if(p.length<2){hint();return}let bi=1,bl=0;for(let i=1;i<p.length;i++){const l=L.latLng(p[i-1]).distanceTo(L.latLng(p[i]));if(l>bl){bl=l;bi=i}}
  p.splice(bi,0,[(p[bi-1][0]+p[bi][0])/2,(p[bi-1][1]+p[bi][1])/2]);save();render()};
 $('dunb').onclick=()=>{const p=cur();if(p.length>2){p.splice(p.length-2,1);save();render()}else st.textContent=`Hole ${sel} has no bends.`};
 let armed=0;$('dclr').onclick=()=>{if(!cur().length)return;if(!armed){armed=setTimeout(()=>{armed=0;$('dclr').textContent='Clear hole'},4000);$('dclr').textContent=`Click again to clear hole ${sel}`;return}
  clearTimeout(armed);armed=0;$('dclr').textContent='Clear hole';delete R[sel];save();render()};
 // Export to OSM: a JOSM file with only the holes drawn here (not ones that came from OpenStreetMap).
 // He checks and uploads it in JOSM himself. At a club with several courses ("Club – Course") or next to
 // another course's holes (c.tgc), each hole also gets a name ("Course 1", the TGC hole name filter text) and
 // golf:course:name, so TGC Designer Tools and update_hole_map.py pick the right holes.
 // golf:course:name (the course's name) is asked about at every export (owner, Nov 14 2026), not only at multi-course clubs.
 const sub=c.n.includes(' – ')?c.n.split(' – ').slice(1).join(' – '):'',pre=c.tgc?.f||sub;
 const osmXml=(hs,tag)=>{const q=s=>String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));let id=0;const nodes=[],ways=[];
  for(const h of hs){const refs=R[h.n].map(p=>{id--;nodes.push(`  <node id="${id}" action="modify" visible="true" lat="${p[0].toFixed(7)}" lon="${p[1].toFixed(7)}"/>`);return id});
   ways.push([refs,{golf:'hole',ref:String(h.n),...(h.par?{par:String(h.par)}:{}),...(pre?{name:`${pre} ${h.n}`}:{}),...(tag?{'golf:course:name':c.n}:{})}])}
  const out=['<?xml version="1.0" encoding="UTF-8"?>','<osm version="0.6" generator="Oklahoma Course Workshop">',...nodes];
  for(const [refs,tags] of ways){id--;out.push(`  <way id="${id}" action="modify" visible="true">`,...refs.map(r=>`    <nd ref="${r}"/>`),...Object.entries(tags).map(([k,v])=>`    <tag k="${q(k)}" v="${q(v)}"/>`),'  </way>')}
  return out.concat('</osm>').join('\n')+'\n'};
 // No pop-up confirm (the Claude app's browser pane blocks them, Nov 13 2026): Export to OSM opens a question
 // row instead (owner, Nov 14 2026): add golf:course:name or not, every time; either answer saves the file.
 const ask=$('dask'),askq=$('daskq');let xhs=null;
 const unask=()=>{ask.hidden=true;xhs=null};
 $('dosm').onclick=()=>{const hs=fresh();if(!hs.length){unask();st.textContent='Nothing new to export: every placed hole already came from OpenStreetMap.';return}
  xhs=hs;const ns=hs.map(h=>h.n).join(', ');
  askq.textContent=`Export hole${hs.length>1?'s':''} ${ns}. Add golf:course:name = "${c.n}" to ${hs.length>1?'each hole':'the hole'}?`+(sub?' This club has several courses, so the tag helps pick its holes.':'');
  st.textContent='Only upload holes whose order you know first-hand; you check and upload the file yourself in JOSM.';ask.hidden=false;$('dyes').focus()};
 $('dcan').onclick=()=>{unask();st.textContent='Export cancelled; nothing was saved.'};
 $('dyes').onclick=()=>xport(true);$('dno').onclick=()=>xport(false);
 const xport=async tag=>{const hs=xhs;unask();if(!hs)return;const ns=hs.map(h=>h.n).join(', '),osmXml_=()=>osmXml(hs,tag);
  const tail=`Open it in JOSM, check it against the imagery and upload it, then tell Claude "update ${c.n}".`;
  // Save as window (Edge/Chrome): the browser remembers the last folder under this id, so after he picks his
  // folder once (owner, Nov 13 2026: OneDrive\Golf Courses\Web Course Files\Course hole maps; he moves files to
  // its Done subfolder himself after JOSM) every export opens there. A page can't name a folder itself. Other browsers: the usual download to Downloads.
  if(window.showSaveFilePicker){let fh;
   try{fh=await showSaveFilePicker({id:'okw-osm-export',suggestedName:`${slug}.osm`,types:[{description:'OpenStreetMap file',accept:{'application/xml':['.osm']}}]})}
   catch(e){if(e.name=='AbortError'){st.textContent='Export cancelled; nothing was saved.';return}fh=null}
   if(fh){try{const w=await fh.createWritable();await w.write(osmXml_());await w.close();st.textContent=`Saved ${fh.name} (hole${hs.length>1?'s':''} ${ns}). ${tail}`;return}
    catch{st.textContent="Couldn't save there; saving to your Downloads instead."}}}
  fileout(`${slug}.osm`,osmXml_(),'application/xml');st.textContent=`Saved ${slug}.osm (hole${hs.length>1?'s':''} ${ns}) to your Downloads. ${tail}`};
 // Import from OSM: load this course's current OpenStreetMap holes onto the map, replacing drawn lines for those numbers.
 // two steps, no pop-up: the first click asks OpenStreetMap and says what it found; "Load them" (within 20 s) loads them
 let pend=null,ptm=0;
 $('dimp').onclick=async()=>{const b=$('dimp');
  if(pend){const {got,ns}=pend;pend=null;clearTimeout(ptm);b.textContent='Import from OSM';
   for(const n of ns){R[n]=got[n];if(!mine.osm.includes(n))mine.osm.push(n)}save();render();
   map.fitBounds(L.latLngBounds(Object.values(R).flat()),{padding:[40,40]});st.textContent=`Loaded hole${ns.length>1?'s':''} ${ns.join(', ')} from OpenStreetMap.`;return}
  b.disabled=true;st.textContent='Checking OpenStreetMap…';let ws;
  try{ws=await osmHoles(c)}catch{st.textContent="Couldn't get an answer from OpenStreetMap. Its servers may be busy; try again in a few minutes.";b.disabled=false;return}
  b.disabled=false;const got=osmPick(c,ws,card.map(h=>h.n),n=>R[n]?.[0]),ns=Object.keys(got).map(Number).sort((a,b)=>a-b);
  if(!ns.length){st.textContent=`OpenStreetMap has no numbered holes for ${c.n} yet.`;return}
  const over=ns.filter(n=>R[n]?.length&&!mine.osm.includes(n));
  pend={got,ns};b.textContent='Load them';ptm=setTimeout(()=>{pend=null;b.textContent='Import from OSM';hint()},20000);
  st.textContent=`OpenStreetMap has hole${ns.length>1?'s':''} ${ns.join(', ')} for ${c.n}.`+(over.length?` This replaces your drawn line${over.length>1?'s':''} for hole${over.length>1?'s':''} ${over.join(', ')}.`:'')+' Click Load them to put them on the map.'};
 // shape tracing (features.js, Nov 24 2026): greens, fairways, bunkers, water, buildings, paths; Save for TGC
 if(window.okwFeatures)FT=okwFeatures({map,c,slug,mine,save,st,card,R,pre,redraw:()=>render(),placing:()=>placing,stopPlacing:()=>{if(R[sel]?.length==1){delete R[sel];save()}setPlacing(false);render()}});
 render();
 // from here on, changes save. Holes put on the map by opening the page aren't an edit
 stored=body();live=true;
 // the sync brought this course's tracing after the page had opened (a new or emptied browser): show it, unless he has begun
 const first=JSON.stringify(had);
 addEventListener('okw-synced',async()=>{try{const r=await TRACE.get(slug);if(!r||touched||window.okwFeaturesApi?.drawing?.()||JSON.stringify(r)===first)return;leaving=true;location.reload()}catch{}});
})();
