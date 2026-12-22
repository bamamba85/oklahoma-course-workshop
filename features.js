// Shape tracing in the hole editor (owner, Nov 24 2026): greens, fairways, tees, bunkers, water, buildings,
// clubhouse (shapes) and cart / walking paths (lines), drawn point by point on the USGS photo like OpenStreetMap's
// iD editor. Saved with the course's holes in 'okw-trace' (mine.f). "Save for TGC" writes one .osm with every hole
// and shape, for TGC Designer Tools' Local OSM File box, while his OpenStreetMap account is blocked. Shapes copied in
// with "Load from OSM" keep their OpenStreetMap id (o) so a later JOSM upload can leave them out.
// Tags are the ones TGC Designer Tools reads (OSMTGC.py).
function okwFeatures(D){
 const {map,c,slug,mine,save,st,T}=D,$b=id=>document.getElementById(id);
 // listed (and so the buttons ordered) like the stacking, bottom to top (owner, Nov 24 2026)
 // power lines (owner, Nov 24 2026): drawn nowhere in the game, but TGC Designer Tools (his copy) keeps LiDAR "trees"
 // off them; the wires show up in the LiDAR as a row of trees
 const K={power:{t:'Power line',line:1,tags:{power:'minor_line'},sty:{color:'#FF4FD8',weight:2,opacity:.95,dashArray:'8 4 2 4'}},
  building:{t:'Building',tags:{building:'yes'},sty:{fillColor:'#8A8A8A',fillOpacity:.6,color:'#EEE',weight:2}},
  clubhouse:{t:'Clubhouse',tags:{building:'yes',golf:'clubhouse'},sty:{fillColor:'#B04A3A',fillOpacity:.6,color:'#FFE0D8',weight:2}},
  creek:{t:'Creek',line:1,tags:{waterway:'stream'},sty:{color:'#3C8DDC',weight:4,opacity:.95}},
  water:{t:'Water',tags:{natural:'water'},sty:{fillColor:'#3C8DDC',fillOpacity:.45,color:'#BFE3FF',weight:2}},
  rough:{t:'Light rough',tags:{golf:'rough'},sty:{fillColor:'rgb(140,180,70)',fillOpacity:.35,color:'rgb(190,215,120)',weight:2}},  // owner, Nov 24 2026
  // roads and parking lots (owner, Dec 1 2026): TGC Designer Tools' Import Automobile Roads / Surface Parking Lots read
  // only OSM (highway road types; amenity=parking with parking=surface), never the LIDAR, so they're drawn here
  parking:{t:'Parking lot',tags:{amenity:'parking',parking:'surface'},sty:{fillColor:'#6E6E6E',fillOpacity:.55,color:'#D8D8D8',weight:2}},
  driving_range:{t:'Driving range',tags:{golf:'driving_range'}},  // owner, Nov 24 2026; TGC makes it fairway
  fairway:{t:'Fairway',tags:{golf:'fairway'}},
  road:{t:'Road',line:1,tags:{highway:'service'},sty:{color:'#4A4A4A',weight:6,opacity:.95}},
  cartpath:{t:'Cart path',line:1,tags:{highway:'path',golf:'cartpath',golf_cart:'designated'},sty:{color:'#F2F2F2',weight:4,opacity:.95}},
  path:{t:'Walking path',line:1,tags:{highway:'footway',golf:'path'},sty:{color:'#E0B070',weight:3,opacity:.95,dashArray:'6 5'}},
  tee:{t:'Tee',tags:{golf:'tee'}},bunker:{t:'Bunker',tags:{golf:'bunker'}},green:{t:'Green',tags:{golf:'green'}}};
 // see-through fills (owner, Nov 24 2026: tees hard to see under a shape while tracing); fainter still while drawing
 const sty=k=>{const s={...(K[k].sty||{...SHAPE_STYLE[k],opacity:1})};if(s.fillOpacity!=null)s.fillOpacity=Math.min(.3,s.fillOpacity*.5)*(mode?.5:1);return s};
 const F=mine.f=mine.f||[];
 // Shapes drawn while the view is on the LIDAR position (LIDAR picture or LIDAR view showing, or the photo moved onto the
 // LIDAR by its photo shift) are marked L: they already sit on the game ground, so Line up with LIDAR leaves them alone
 // (owner, Dec 1 2026: it should move only the OpenStreetMap / unshifted-photo shapes).
 const atLidar=()=>!!(PSHIFT.e||PSHIFT.n)||['dlidpic','dground'].some(i=>$b(i)?.getAttribute('aria-pressed')=='true');
 map.createPane('feat').style.zIndex=380;
 const lay=L.layerGroup().addTo(map),slay=L.layerGroup().addTo(map),hlay=L.layerGroup().addTo(map);let hg=null,drawn=null,tapAt=null;  // every shape; the selected or half-drawn one; its size handles
 let mode=null,pts=[],sel=-1,dsel=-1,joining=false,nudge=null,ghostDraw=null,chg=null;
 // stacking order, bottom to top (owner, Nov 24 2026): buildings, creeks/water, rough, range, fairway, paths, tees, bunkers, greens
 const RANK={power:9,building:0,clubhouse:0,creek:1,water:1,rough:2,parking:2,driving_range:3,fairway:4,road:5,path:5,cartpath:5,tee:6,bunker:7,green:8};
 // Alt+click picks the shape underneath (owner, Nov 25 2026: Oak Tree East has grass islands inside a bunker that the
 // bunker covers): every shape under the pointer, top first; each Alt+click selects the next one down, then wraps.
 function pickUnder(ll){const P=[ll.lat,ll.lng],k=Math.cos(ll.lat*Math.PI/180);
  const inside=g=>{let c=false;for(let i=0,j=g.length-1;i<g.length;j=i++){const a=g[i],b=g[j];if((a[0]>P[0])!=(b[0]>P[0])&&P[1]<(b[1]-a[1])*(P[0]-a[0])/(b[0]-a[0])+a[1])c=!c}return c};
  const near=g=>g.some((a,i)=>{if(!i)return false;const b=g[i-1],ax=(a[1]-P[1])*k*111320,ay=(a[0]-P[0])*110540,bx=(b[1]-P[1])*k*111320,by=(b[0]-P[0])*110540,dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/L2));return Math.hypot(ax+t*dx,ay+t*dy)<3});
  const hit=F.map((f,i)=>i).filter(i=>{const f=F[i],g=sm(f.k,f.g);return K[f.k].line?near(g):inside(g)}).sort((a,b)=>(RANK[F[b].k]??9)-(RANK[F[a].k]??9)||b-a);
  if(!hit.length)return false;const at=hit.indexOf(sel),next=hit[at<0?(hit.length>1?1:0):(at+1)%hit.length];
  sel=next;dsel=-1;joining=false;render();st.textContent=`${K[F[sel].k].t} selected (${hit.indexOf(sel)+1} of ${hit.length} shapes here; ${T.coarse?'Shape under':'Alt+click'} again for the next one down). `+st.textContent.replace(/^[^.]*selected[^.]*\. /,'');return true}
 // how far the selected shape has been moved (drag or arrow keys), in metres, shown on the status line
 // also shown on the map just above the shape (owner, Nov 25 2026: looked for it at the bottom; the message line is
 // at the top), fading 4 s after the last move
 let tip=null,tipT=0;
 const moved=(dla,dlo)=>{const n=dla*110540,e=dlo*111320*Math.cos((F[sel]?.g[0]?.[0]||35)*Math.PI/180);
  const txt=`${Math.abs(e).toFixed(1)} m ${e>=0?'east':'west'}, ${Math.abs(n).toFixed(1)} m ${n>=0?'north':'south'}`;
  st.textContent=`Moved ${txt}. Undo puts it back.`;
  if(sel>=0){const b=L.latLngBounds(F[sel].g),at=L.latLng(b.getNorth(),b.getCenter().lng);
   if(!tip)tip=L.tooltip({permanent:true,direction:'top',offset:[0,-8],className:'movetip',interactive:false});
   tip.setLatLng(at).setContent('Moved '+txt);if(!map.hasLayer(tip))tip.addTo(map);clearTimeout(tipT);tipT=setTimeout(()=>{if(tip)map.removeLayer(tip)},4000)}};
 function delDot(){if(sel<0||dsel<0)return;const f=F[sel];
  if(f.g.length<=(K[f.k].line?2:3)){st.textContent='That is the fewest dots this shape can have. Use Delete shape to remove it.';return}
  f.g.splice(dsel,1);f.ed=1;dsel=-1;save();render()}
 // Undo / Redo while drawing (owner, Nov 24 and Dec 22 2026): the last point off, or back on. Finished changes are kept by
 // undo.js, which notices them at every save; a tool only has to make its change and then save once.
 let off=[];
 const point=side=>{if(side){if(!off.length)return;pts.push(off.pop())}else if(pts.length)off.push(pts.pop());else{cancel();return}draft();render()};
 let relined=null;const after=(s,side)=>{sel=-1;dsel=-1;joining=false;nudge=szb=fr=null;if(s.l)relined(JSON.parse(s.l[1-side]),JSON.parse(s.l[side]));render()};
 // grab (owner, Dec 1 2026: "struggle to select"): a dot can carry a bigger invisible area around it (same look)
 const icon=(cls,sz,grab=0)=>{const S=sz+grab;return L.divIcon({className:'',html:`<div style="width:${S}px;height:${S}px;display:flex;align-items:center;justify-content:center"><div class="${cls}" style="width:${sz}px;height:${sz}px;flex:none"></div></div>`,iconSize:[S,S],iconAnchor:[S/2,S/2]})};
 // an invisible band about 16 px wide along a line or edge, so a click near it counts as on it (looks unchanged)
 const HIT={pane:'feat',weight:16,opacity:0.001,fill:false,color:'#000'};
 // the toolbar row
 const row=$b('dfeat');
 // buttons top-of-stack first (owner, Nov 24 2026): Green, Bunker, Tee ... Building
 row.innerHTML='<span class="flab">Shapes:</span>'+Object.entries(K).reverse().map(([k,v])=>`<button class="btn fk" type="button" data-k="${k}"><i style="background:${v.line?sty(k).color:sty(k).fillColor};border-color:${sty(k).color}"></i>${v.t}</button>`).join('')
  +'<button class="btn" id="fdone" type="button" hidden>Finish shape</button><button class="btn" id="fcorner" type="button" hidden aria-pressed="false" title="Make the picked dot a sharp corner (C); press again to round it">Sharp corner</button><button class="btn" id="fsm" type="button" hidden title="Even out the dots of the selected shape so bumps flatten; no dots added (Undo puts it back)">Smooth</button><button class="btn" id="ffew" type="button" hidden title="Thin out dots that add little to the selected shape (Undo puts them back)">Fewer dots</button><button class="btn" id="fjoin" type="button" hidden title="Then click another line of the same type: the two become one line, joined at their nearest ends">Join</button><button class="btn" id="fjall" type="button" hidden title="Join every piece of this line type whose end touches the end of another piece (within 3 m)">Join all touching</button><button class="btn" id="fsplit" type="button" hidden title="Cut the line in two at the picked (red) dot">Split here</button><button class="btn" id="fcopy" type="button" hidden title="Make a copy of the selected shape beside it, then drag the copy into place (Ctrl+C, then Ctrl+V puts a copy where the pointer is)">Copy shape</button><button class="btn" id="fdotx" type="button" hidden>Remove dot</button><button class="btn" id="funder" type="button" hidden>Shape under</button><button class="btn" id="fdel" type="button" hidden>Delete shape</button>'
  +'<span class="fsp"></span><button class="btn" id="fwire" type="button" title="Pick your TGC build (.course): finds overhead wires from the straight rows of LiDAR trees they leave, and adds them here as power lines">Check wires</button><button class="btn" id="fopen" type="button">Open .osm file</button><button class="btn" id="fload" type="button">Load from OSM</button><button class="btn go" id="ftgc" type="button">Save for TGC</button>';
 // Shapes on/off: his traced shapes (owner, Nov 24 2026); the guide's background shapes have their own Background button
 {const sb=$b('dshp');sb.hidden=false;sb.title='Your traced shapes';
  sb.onclick=()=>{const was=sb.getAttribute('aria-pressed')!='false';
   sb.setAttribute('aria-pressed',!was);sb.textContent=was?'Shapes off':'Shapes on';[lay,slay,hlay].forEach(l=>was?map.removeLayer(l):l.addTo(map));if(!was){drawn=null;render()}}}
 const showShapes=()=>{const sb=$b('dshp');if(sb.getAttribute('aria-pressed')=='false')sb.click()};
 // LIDAR view (owner, Nov 24 2026): swap the photo for USGS's shaded LIDAR ground (3DEP 1 m elevation, "Hillshade
 // Gray"), so bunkers can be placed on their dips and greens on their crowns: the photo and the ground can be a few
 // metres apart, and the game is built from the ground. Shaded per tile like the NAIP photo; enlarged past zoom 19.
 {const DEM='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage',rr=encodeURIComponent('{"rasterFunction":"Hillshade Gray"}');
  // Dec 22 2026: the shaded ground, the photo and the LIDAR picture are kept on this device and in his private okw-lidar
  // repository (lidar.js): vk and pk show the stored pieces and USGS is only asked for what they don't cover. A course nobody
  // has loaded yet is fetched from USGS the first time LIDAR view is on, then sent up for his other devices.
  const vk=new okwLidar.Pack({zIndex:6}),pk=new okwLidar.Pack({zIndex:3,shift:PSHIFT}),busy=new Set(),tkey=t=>{const d=t.z-okwLidar.Z;return d<0?'':(t.x>>d)+','+(t.y>>d)};
  photoKept=t=>pk.has(t);PHOTOS.push(pk);
  const LK=okwLidar.course(slug,k=>{if(k=='view'){vk.fill(LK.have.view);busy.clear()}if(k=='photo'){pk.fill(LK.have.photo);pk.addTo(map);PHOTOS.forEach(l=>l!==pk&&l.redraw())}});
  const where=r=>r.sent?'kept on this device and on GitHub for your others':r.kept?(LK.state=='nokey'&&SYNC.cfg()?"kept on this device only: this device's key isn't allowed into okw-lidar yet":'kept on this device'+(SYNC.cfg()?'; it goes to GitHub the next time you open this course':'')):'shown, but this browser had no room to keep it';
  let getting=false;const getPacks=async()=>{if(getting)return;getting=true;await LK.ready;
   const P=[[c.la,c.lo],...Object.values(D.R||{}).flat()].filter(p=>p&&isFinite(p[0])&&isFinite(p[1])),lat=P.map(p=>p[0]),lng=P.map(p=>p[1]),o=c.ob||[Math.min(...lat)-.004,Math.min(...lng)-.005,Math.max(...lat)+.004,Math.max(...lng)+.005];
   const T=okwLidar.tiles(...o);if(T.length<=150)for(const [k,lay,name] of [['view',vk,'LIDAR view'],['photo',pk,'USGS photo']]){if(LK.have[k])continue;let n=0;const btn=t=>{if(gb.getAttribute('aria-pressed')=='true')gb.textContent='LIDAR view on'+t};
    if(k=='view'){T.forEach(t=>busy.add(t+''));parts[1].redraw()}
    const r=await okwLidar.fetchPack(T,()=>map.getCenter(),(x,y,b)=>{n++;busy.delete(x+','+y);if(b&&k=='view')lay.add(x,y,b);if(!b&&k=='view')parts[1].redraw();btn(` · ${k=='view'?'':'photo '}${n} of ${T.length}`)},k=='photo');btn('');
    if(!r){st.textContent=`USGS didn't send all of the ${name}, so it isn't kept yet. Open the course again later to try again.`;break}
    const w=await LK.put(k,r.blob,r.info,'pack');if(k=='photo'){pk.fill(LK.have.photo);pk.addTo(map);PHOTOS.forEach(l=>l!==pk&&l.redraw())}st.textContent=`${name} ${where(w)}.`}
   getting=false};
  const G=L.TileLayer.extend({getTileUrl(c){if(vk.has(c)||busy.has(tkey(c)))return L.Util.emptyImageUrl;const W=20037508.342789244,s=2*W/2**c.z,x=-W+c.x*s,y=W-c.y*s;
   return `${DEM}?bbox=${x},${y-s},${x+s},${y}&bboxSR=3857&imageSR=3857&size=256,256&format=jpgpng&renderingRule=${rr}&f=image`}});
  // Nov 25 2026 (owner: "really blocky"): the shaded tiles take ~0.5-2 s each, so while they loaded the photo showed
  // through in squares. Now a coarse shaded layer (zoom 15, quick) sits underneath as the fallback, and the photo
  // layers are hidden while LIDAR view is on.
  const ground=L.layerGroup([new G('',{maxNativeZoom:15,maxZoom:23,zIndex:4,keepBuffer:4}),new G('',{maxNativeZoom:19,maxZoom:23,zIndex:5,keepBuffer:4,attribution:'USGS 3DEP LIDAR'}),vk]);
  const parts=ground.getLayers(),photos=()=>{const o=[];map.eachLayer(l=>{if(l instanceof L.GridLayer&&!parts.includes(l))o.push(l)});return o};
  const gb=document.createElement('button');gb.className='btn';gb.id='dground';gb.type='button';gb.setAttribute('aria-pressed','false');
  gb.title='Show the LIDAR ground (shaded) instead of the photo: bunkers show as dips, greens and tees as raised shapes';gb.textContent='LIDAR view off';
  $b('dlines').after(gb);
  gb.onclick=()=>{const on=gb.getAttribute('aria-pressed')!='true';gb.setAttribute('aria-pressed',on);gb.textContent=on?'LIDAR view on':'LIDAR view off';
   on?ground.addTo(map):map.removeLayer(ground);photos().forEach(l=>l.setOpacity(on?0:1));if(on)getPacks()}
  // LIDAR picture (owner, Nov 25 2026): the course's own LIDAR intensity picture made by Build Kit/lidar_picture.py
  // ("<course> lidar picture.png" in the course folder, its bounds stored inside the PNG as text "okw-bounds"). Same
  // survey and position as the game ground. First click picks the file; then the button turns it on and off.
  map.createPane('lidpic').style.zIndex=250;
  let pic=null;const pb=document.createElement('button');pb.className='btn';pb.id='dlidpic';pb.type='button';pb.setAttribute('aria-pressed','false');
  pb.title="Lay the course's LIDAR picture (made from its own .laz tiles by lidar_picture.py) under your shapes";pb.textContent='LIDAR picture';gb.after(pb);
  const pngText=(buf,key)=>{const b=new Uint8Array(buf),dv=new DataView(buf);let i=8;
   while(i+8<=b.length){const n=dv.getUint32(i),t=String.fromCharCode(...b.subarray(i+4,i+8));
    if(t=='tEXt'){const d=b.subarray(i+8,i+8+n),z=d.indexOf(0);if(new TextDecoder('latin1').decode(d.subarray(0,z))==key)return new TextDecoder('latin1').decode(d.subarray(z+1))}
    if(t=='IEND')break;i+=12+n}return null};
  const ppick=document.createElement('input');ppick.type='file';ppick.accept='.png';ppick.hidden=true;$b('dfeat').append(ppick);
  // Photo shift (owner, Dec 1 2026): photo_shift.py stores inside the picture how far the USGS photo sits from this
  // course's LIDAR ("okw-photoshift"); the photo is then fetched that far over (PSHIFT in app.js) so photo, LIDAR picture
  // and game ground line up. Remembered with the course (mine.pshift), so it's on from the start next time.
  const pdir=(v,a,b)=>`${Math.abs(v).toFixed(1)} m ${v>=0?a:b}`;
  const setShift=p=>{PSHIFT.e=+p.e||0;PSHIFT.n=+p.n||0;PHOTOS.forEach(l=>l.redraw())};
  if(mine.pshift)setShift(mine.pshift);
  // smaller copy to keep: WebP at the same size in pixels (about 40% of the PNG); a browser that can't make one keeps the PNG
  const small=async file=>{try{const m=await createImageBitmap(file),k=document.createElement('canvas');k.width=m.width;k.height=m.height;k.getContext('2d').drawImage(m,0,0);const b=await new Promise(ok=>k.toBlob(ok,'image/webp',.8));return b?.type=='image/webp'&&b.size<file.size?b:file}catch{return file}};
  const usePic=async file=>{const buf=await file.arrayBuffer(),txt=pngText(buf,'okw-bounds');
   if(!txt){st.textContent=`${file.name} has no position inside it. Pick the "… lidar picture.png" that lidar_picture.py made.`;return}
   const m=JSON.parse(txt),bb=L.latLngBounds([[m.south,m.west],[m.north,m.east]]);
   // wrong-course guard (owner, Dec 8 2026: the open window starts in the last folder used, e.g. Cherokee Hills' while
   // on Falconhead): judged by the course's own place (its pin or any hole point), not the map view; refused, not loaded
   const here=[[c.la,c.lo],...Object.values(D.R||{}).flat()].filter(p=>p&&isFinite(p[0])&&isFinite(p[1]));
   if(here.length&&!here.some(p=>bb.pad(0.1).contains([p[0],p[1]]))){
    const mi=L.latLng(c.la,c.lo).distanceTo(bb.getCenter())/1609.34;
    st.textContent=`NOT LOADED: ${file.name} is from another place (about ${mi<10?mi.toFixed(1):Math.round(mi)} miles from ${c.n}). Click LIDAR picture and pick ${c.n}'s "… lidar picture.png".`;return}
   let ps=null;try{ps=JSON.parse(pngText(buf,'okw-photoshift')||'null')}catch{}
   const raw=new Blob([buf],{type:'image/png'}),i={b:[m.south,m.west,m.north,m.east],res:m.res_m,made:m.made,name:file.name,ps};const said=showPic(raw,i);
   if(!map.getBounds().intersects(bb))return;await LK.ready;const b=await small(raw),w=await LK.put('pic',b,i,b===raw?'png':'webp');if(st.textContent==said)st.textContent=said+` The picture is ${where(w)}.`};
  const showPic=(blob,i)=>{const file={name:i.name},m={res_m:i.res,made:i.made},ps=i.ps,bb=L.latLngBounds([[i.b[0],i.b[1]],[i.b[2],i.b[3]]]);
   if(pic)map.removeLayer(pic);pic=L.imageOverlay(URL.createObjectURL(blob),bb,{pane:'lidpic',interactive:false}).addTo(map);
   pb.setAttribute('aria-pressed','true');pb.textContent='LIDAR picture on';
   const near=map.getBounds().intersects(bb);let pm='';
   if(ps&&ps.use&&near){setShift(ps);mine.pshift={e:ps.e,n:ps.n,made:ps.made,file:file.name};save();
    pm=` The USGS photo is moved ${pdir(-ps.e,'east','west')} and ${pdir(-ps.n,'north','south')} to sit on this LIDAR (measured ${ps.made}).`}
   else if(ps&&!ps.use)pm=' The photo shift in this picture wasn\'t clear enough, so the photo stays where it is.';
   else if(!ps)pm=' No photo shift in this picture yet (run photo_shift.py on the course folder), so the photo stays where it is.';
   st.textContent=`LIDAR picture ${file.name} (${m.res_m} m a pixel, ${m.made}). Click the button to hide or show it.`+(near?pm:' It is not over this course: is it the right file?');return st.textContent};
  ppick.onchange=()=>{if(ppick.files[0])usePic(ppick.files[0])};
  pb.onclick=async()=>{if(pic){const on=pb.getAttribute('aria-pressed')!='true';pb.setAttribute('aria-pressed',on);pb.textContent=on?'LIDAR picture on':'LIDAR picture off';on?pic.addTo(map):map.removeLayer(pic);return}
   if(!LK.have.pic&&['looking','loading'].includes(LK.state)){st.textContent='Getting the LIDAR picture from GitHub…';await LK.ready;
    if(!LK.have.pic){st.textContent=LK.state=='nokey'?"This device's key isn't allowed into okw-lidar yet. Click LIDAR picture again to pick the file.":LK.state=='net'?"Couldn't reach GitHub for the LIDAR picture. Click LIDAR picture again to pick the file.":'This course has no LIDAR picture on GitHub yet. Click LIDAR picture again to pick the file.';return}}
   if(LK.have.pic){showPic(LK.have.pic.blob,LK.have.pic.info);return}
   if(window.showOpenFilePicker&&!plain){let fh;
    try{[fh]=await showOpenFilePicker({id:'okw-tgc-export',types:[{description:'LIDAR picture',accept:{'image/png':['.png']}}]})}catch(e){if(e.name=='AbortError')return;fh=null}
    if(fh){try{usePic(await fh.getFile())}catch{plain=true;st.textContent="This browser wouldn't open the file that way. Click LIDAR picture again and pick it in the ordinary file window."}return}}
   ppick.value='';ppick.click()}
  // Bunker check (owner, Nov 25 2026): "<course> bunker check.json" from Build Kit/bunker_check.py lists bunkers that
  // sit off their dip in the LIDAR ground. Each gets a dashed ghost outline where it should go, a numbered label and a
  // line from the bunker to it; drag (or arrow-key) the bunker onto its ghost and the ghost goes away (within 0.5 m).
  map.createPane('ghosts').style.zIndex=390;map.getPane('ghosts').style.pointerEvents='none';
  const gl=L.layerGroup().addTo(map);let ghosts=null,gfile='',lastCheck=null;
  const cb=document.createElement('button');cb.className='btn';cb.id='dbcheck';cb.type='button';cb.setAttribute('aria-pressed','false');
  cb.title='Show where bunkers should sit to lie in their dips in the LIDAR ground (file made by bunker_check.py)';cb.textContent='Bunker check';pb.after(cb);
  const mid=g=>{const s=g.reduce((a,p)=>[a[0]+p[0],a[1]+p[1]],[0,0]);return [s[0]/g.length,s[1]/g.length]};
  const mdist=(a,b)=>Math.hypot((a[0]-b[0])*110540,(a[1]-b[1])*111320*Math.cos(a[0]*Math.PI/180));
  ghostDraw=()=>{gl.clearLayers();if(!ghosts||cb.getAttribute('aria-pressed')!='true')return;let left=0;
   for(const gh of ghosts){if(!F.includes(gh.f))gh.f=null;const at=gh.f?mid(sm('bunker',gh.f.g)):gh.center;
    if(gh.f&&mdist(at,gh.to)<0.5){gh.done=true;continue}gh.done=false;left++;
    L.polygon(gh.outline,{pane:'ghosts',interactive:false,color:'#FF2BD6',weight:2,dashArray:'5 4',fill:true,fillColor:'#FF2BD6',fillOpacity:.08}).addTo(gl);
    L.polyline([at,gh.to],{pane:'ghosts',interactive:false,color:'#FF2BD6',weight:1.5,opacity:.9}).addTo(gl);
    L.tooltip({permanent:true,direction:'center',className:'ghosttip',interactive:false}).setLatLng(gh.to).setContent(gh.label).addTo(gl)}
   gh_left=left};
  let gh_left=0;
  const useCheck=async file=>{let d;try{d=JSON.parse(await file.text())}catch{st.textContent=`${file.name} isn't a bunker check file.`;return}
   if(!Array.isArray(d.bunkers)){st.textContent=`${file.name} isn't a bunker check file.`;return}
   const bs=F.filter(f=>f.k=='bunker');
   if(!bs.length&&d.bunkers.length){st.textContent=`Not loaded: there are no bunkers on the map yet. Open the course's .osm (or Load from OSM) first, then click Bunker check.`;return}
   const gs=d.bunkers.map(b=>{let best=null,bd=4;for(const f of bs){const dd=mdist(mid(sm('bunker',f.g)),b.center);if(dd<bd){bd=dd;best=f}}
    const to=mid(b.outline);return {label:b.label,outline:b.outline,center:b.center,to,f:best}});
   // Wrong-course guard (owner, Nov 25 2026: loaded Lincoln East's file on Arrowhead): the file names the tgc.osm it was
   // made from ("<slug> tgc.osm"). Refuse when that's another course and most ghosts match no bunker here, or when none do.
   const hit=gs.filter(g=>g.f).length,other=d.osm&&!String(d.osm).toLowerCase().startsWith(slug.toLowerCase()+' ');
   if(gs.length&&(!hit||(other&&hit<gs.length/2))){const who=d.course?`${d.course}`:'another course';
    st.textContent=`Not loaded: ${file.name} is the bunker check for ${who}, not ${c.n}. Click Bunker check and pick ${c.n}'s file.`;return}
   if(!gs.length&&other&&/tgc/i.test(d.osm)){st.textContent=`Not loaded: ${file.name} was made from ${d.osm}, another course's file. Click Bunker check and pick ${c.n}'s file.`;return}
   lastCheck={e:+d.course_shift_e||0,n:+d.course_shift_n||0,osm:d.osm||'',made:d.made||''};
   // also the course's offset on the Game tab (owner, Dec 1 2026), when it's newer than the one there
   if('course_shift_e' in d&&(!alcur(c).made||(d.made||'')>=alcur(c).made))alrec(c,d,file.name);
   // a check made before Line up with LIDAR: its ghosts sit where the shapes were, so move them along too
   const pre=mine.lined&&d.made&&new Date(d.made.replace(' ','T'))<new Date(mine.lined.at);
   if(pre){const dla=mine.lined.n/110540,dlo=mine.lined.e/(111320*Math.cos(c.la*Math.PI/180)),mv=q=>[q[0]+dla,q[1]+dlo];
    for(const g of gs){g.outline=g.outline.map(mv);g.to=mv(g.to);g.center=mv(g.center);
     let best=null,bd=4;for(const f of bs){const dd=mdist(mid(sm('bunker',f.g)),g.center);if(dd<bd){bd=dd;best=f}}g.f=best}}
   ghosts=gs;
   gfile=file.name;cb.setAttribute('aria-pressed','true');cb.textContent='Bunker check on';render();
   const miss=ghosts.filter(g=>!g.f).length,sh=mine.lined?' This course is lined up with the LIDAR here, so leave the CFS Alignment Viewer at 0.':(d.course_shift_e||d.course_shift_n)?` Set the whole-course shift in the tool's CFS Alignment Viewer: E/W ${(+d.course_shift_e).toFixed(1)}, N/S ${(+d.course_shift_n).toFixed(1)} (the ghosts allow for it).`:'';
   // greens first (Dec 1 2026): the course shift now usually comes from the greens; say so, and point to Line up
   const from=d.shift_from=='greens'?` Course shift measured on ${d.greens_clear} greens: E/W ${(+d.course_shift_e).toFixed(1)}, N/S ${(+d.course_shift_n).toFixed(1)} m${mine.lined?'':' (click Line up with LIDAR to move the OpenStreetMap shapes onto it)'}.`:'';
   if(!d.bunkers.length){st.textContent=`Bunker check: no bunkers to move.`+from+(from?'':sh);return}
   st.textContent=`Bunker check: ${gh_left} bunker${gh_left==1?'':'s'} to move onto their dashed outlines (pink). Drag each bunker onto its outline; it disappears when the bunker is on it.`+(from||sh)+(miss?` ${miss} couldn't be matched to a bunker here (moved already, or a different file?).`:'');
   const b=L.latLngBounds(ghosts.flatMap(g=>g.outline));if(b.isValid()&&!map.getBounds().intersects(b))map.fitBounds(b,{padding:[40,40]})};
  const cpick=document.createElement('input');cpick.type='file';cpick.accept='.json';cpick.hidden=true;$b('dfeat').append(cpick);
  cpick.onchange=()=>{if(cpick.files[0])useCheck(cpick.files[0])};
  // Clicking it while on clears the ghosts and forgets the file, so the next click picks a file again (owner, Nov 25 2026)
  cb.onclick=async()=>{if(ghosts){const left=gh_left;ghosts=null;gfile='';cb.setAttribute('aria-pressed','false');cb.textContent='Bunker check';render();
    st.textContent=`Bunker check cleared${left?` (${left} bunker${left==1?'':'s'} were still off)`:''}. Click Bunker check to load a file again.`;return}
   if(window.showOpenFilePicker&&!plain){let fh;
    try{[fh]=await showOpenFilePicker({id:'okw-tgc-export',types:[{description:'Bunker check',accept:{'application/json':['.json']}}]})}catch(e){if(e.name=='AbortError')return;fh=null}
    if(fh){try{useCheck(await fh.getFile())}catch{plain=true;st.textContent="This browser wouldn't open the file that way. Click Bunker check again and pick it in the ordinary file window."}return}}
   cpick.value='';cpick.click()}
  // Line up with LIDAR (owner, Dec 1 2026): move every shape and hole line once by the course's offset (its latest
  // bunker check: the loaded file, else the guide's saved one, c.al), so photo-traced and OpenStreetMap shapes sit on
  // the LIDAR ground; then he can trace on the LIDAR views too, and the tool's CFS Alignment Viewer stays at 0.
  // Two clicks (no pop-ups); done again it moves everything back (mine.lined remembers it, saved with the course).
  const lb=document.createElement('button');lb.className='btn';lb.id='dlineup';lb.type='button';cb.after(lb);
  let larm=0;const lname=()=>{lb.textContent=mine.lined?'Lined up with LIDAR ✓':'Line up with LIDAR';lb.setAttribute('aria-pressed',!!mine.lined);
   lb.title=mine.lined?`Everything was moved ${alt(mine.lined)} onto the LIDAR ground; click twice to move it back`:'Move every shape and hole line by this course\'s bunker-check offset, so they sit on the LIDAR ground'};lname();
  const shiftAll=(e,n,sign)=>{const dla=sign*n/110540,dlo=sign*e/(111320*Math.cos(c.la*Math.PI/180)),mv=q=>[q[0]+dla,q[1]+dlo,...q.slice(2)];
   for(const f of F)if(!f.L)f.g=f.g.map(mv);for(const k of Object.keys(D.R))D.R[k]=D.R[k].map(mv);
   moveGhosts(mv)};
  const moveGhosts=mv=>{if(ghosts)for(const g of ghosts){g.outline=g.outline.map(mv);g.to=mv(g.to);g.center=mv(g.center)}};
  relined=(from,to)=>{const e=(to?.e||0)-(from?.e||0),n=(to?.n||0)-(from?.n||0),k=111320*Math.cos(c.la*Math.PI/180);moveGhosts(q=>[q[0]+n/110540,q[1]+e/k]);lname()};
  lb.onclick=()=>{const cur=alcur(c),a=mine.lined||lastCheck||(cur.e!==''||cur.n!==''?cur:null);
   if(!a){st.textContent='No offset for this course yet: run the bunker check on it (Prep Course for Editor) first, then click Bunker check and pick its file, or rebuild the guide.';return}
   if(!mine.lined&&!+a.e&&!+a.n){st.textContent='Already lined up: the check found no shift for this course, so there is nothing to move. (Checks made before Dec 1 2026 used bunkers only: run Prep Course for Editor choice 2 again so the greens are measured too, then click Bunker check and pick the new file.)';return}
   if(!larm){larm=setTimeout(()=>{larm=0;lname()},6000);lb.textContent='Click again to confirm';
    st.textContent=mine.lined?`Click again to move everything back to where it was before you lined it up (${alt({e:-mine.lined.e,n:-mine.lined.n})}).`
     :(()=>{const n=F.filter(f=>!f.L).length,k=F.length-n;return `Click again to move ${n} shape${n==1?'':'s'} and the hole lines ${alt(a)}, onto the LIDAR ground (offset from the check of ${a.osm||'this course'}).`+(k?` ${k} shape${k==1?'':'s'} you drew on the LIDAR position stay put.`:'')})();return}
   clearTimeout(larm);larm=0;let msg;
   if(mine.lined){shiftAll(mine.lined.e,mine.lined.n,-1);delete mine.lined;msg='Moved back to where they were. Set the offset in the CFS Alignment Viewer again when you build.'}
   else{shiftAll(+a.e,+a.n,1);mine.lined={e:+a.e,n:+a.n,at:new Date().toISOString(),osm:a.osm||''};
    msg=`Lined up: everything moved ${alt(a)}. Click Save for TGC for the new file and leave the CFS Alignment Viewer at 0. Tracing on LIDAR view / LIDAR picture now matches.`}
   save();D.redraw();render();lname();st.textContent=msg}}
 const pad=document.createElement('div');pad.className='npad';pad.hidden=true;pad.innerHTML=[['n','▲','north'],['w','◀','west'],['e','▶','east'],['s','▼','south']].map(([d,a,t])=>`<button type="button" data-d="${d}" aria-label="Nudge ${t}">${a}</button>`).join('');
 {const C=L.control({position:'bottomright'});C.onAdd=()=>{const d=L.DomUtil.create('div');d.append(pad);L.DomEvent.disableClickPropagation(d);return d};if(T.coarse)C.addTo(map)}
 const count=()=>{const n={};F.forEach(f=>n[f.k]=(n[f.k]||0)+1);return Object.entries(n).map(([k,v])=>`${v} ${K[k].t.toLowerCase()}${v>1&&k!='water'?'s':''}`).join(', ')};
 function touchHint(){if(mode){const v=K[mode],n=v.t;return `${n}: tap points around it. `+(pts.length>=(v.line?2:3)?(v.line?'Tap Finish shape at the end. ':'Tap the first point (or Finish shape) to close it. '):'')+`The left round arrow takes back a point; tap ${n} again to cancel.`}
  const f=F[sel],v=K[f.k];return `${v.t} selected${f.o?' (from OpenStreetMap)':''}. `+(joining?`Now tap the ${v.t.toLowerCase()} to join onto this one, or tap the map to stop.`:extending()?'End picked: tap the map to carry the line on from here. Tap the red dot to stop.':dsel>=0?'Dot picked: drag it, or use the buttons above. Tap it again to let it go.'
   :`Drag inside it or use the arrows to move it; drag its dots; tap its edge to add a dot; tap a dot to pick it.${v.line?'':` Size ${sizeTxt(f)} (width × length): square handles resize, the round one turns.`} Tap the map to let go.`)}
 function hint(){if(T.coarse&&(mode||sel>=0)){st.textContent=touchHint();return}if(mode){const v=K[mode],need=v.line?2:3;st.textContent=`${v.t}: click points around it`+(pts.length>=need?(v.line?'. Click Finish (or Enter) at the end.':'. Click the first point (or Enter) to close it.'):'.')+' Backspace removes the last point, Esc cancels.';return}
  if(sel>=0){const f=F[sel];st.textContent=`${K[f.k].t} selected${f.o?' (from OpenStreetMap)':''}. `+(joining?`Now click the ${K[f.k].t.toLowerCase()} to join onto this one. Esc or click the map to stop.`:extending()?'End picked: click the map to carry the line on from here. Esc or click the red dot to stop; Delete removes it.':dsel>=0?'Dot picked: press Delete to remove it, drag it'+(K[f.k].line?', or Split here to cut the line in two there.':'.'):K[f.k].line?`Drag inside it to move it whole (arrow keys nudge 0.25 m, Shift 1 m). Drag its dots to adjust, click an END dot to carry the line on, click a dot then Delete to remove it or Split here to cut the line there (click the line to add a dot). ${f.g.length} dots.`:`Drag inside it to move it whole (arrow keys nudge 0.25 m, Shift 1 m). Drag its dots to adjust, click its edge to add a dot, click a dot then Delete (or right-click it) to remove it. ${f.g.length} dots. Size ${sizeTxt(f)} (width × length): drag the square handles to resize, the round one to turn; keys [ ] width, , . length, + − both.`);return}
  st.textContent=F.length?`Shapes drawn: ${count()}. Pick a shape type to draw another, or click a shape to edit it.`:'Pick a shape type (Green, Fairway ...) and click points around it on the photo.'}
 // the type being drawn, or the selected shape's type, is highlighted (owner, Nov 24 2026)
 function buttons(){D.arrows();if(typeof disarm=='function')disarm();const on=mode||(sel>=0?F[sel]?.k:null);row.querySelectorAll('.fk').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==on));
  const cd=cdot();$b('fcorner').hidden=!cd;$b('fcorner').setAttribute('aria-pressed',!!cd&&cd[2]===1);
  $b('fdone').hidden=!mode;$b('fdel').hidden=mode||sel<0;$b('fcopy').hidden=mode||sel<0;$b('ffew').hidden=mode||sel<0;$b('fsm').hidden=mode||sel<0||sharp(F[sel]?.k);
  const ln=!mode&&sel>=0&&!!K[F[sel]?.k]?.line;$b('fjoin').hidden=!ln;$b('fjall').hidden=!ln;$b('fsplit').hidden=!ln||dsel<=0||dsel>=F[sel].g.length-1;
  $b('fjoin').setAttribute('aria-pressed',joining);$b('fdotx').hidden=!T.coarse||mode||sel<0||dsel<0;$b('funder').hidden=!T.coarse||mode||sel<0;pad.hidden=!T.coarse||mode||sel<0;
  $b('dmap').classList.toggle('placing',!!mode||D.placing()||extending()||joining)}
 // Dec 22 2026 (tablets): every shape used to be drawn afresh at each tap or nudge (0.3 s on the PC for Oak Tree West's 1,615).
 // Now they stay on the map: only ones whose outline changed are redrawn, the selected one is hidden under its yellow copy,
 // and all are drawn afresh only when shapes come, go, change type, or the fills fade while drawing.
 function base(){const m=!!mode;
  if(!drawn||drawn.m!=m||drawn.list.length!=F.length||F.some((f,i)=>drawn.list[i]!==f||drawn.d.get(f).k!=f.k)){lay.clearLayers();drawn={m,list:F.slice(),d:new Map()};
   // stacked by type, not drawing order (owner, Nov 24 2026: couldn't click hole 9's green under its fairway):
   // big shapes at the bottom so greens, tees and bunkers inside them can always be clicked
   // owner's order, bottom to top (Nov 24 2026): buildings/clubhouse, creeks/water, fairway, paths, tees, bunkers, greens
   // a shape keeps only his clicked dots (g); the smooth curve through them is drawn here and saved by Save for TGC
   // (owner, Nov 24 2026: "too many points")
   F.map((f,i)=>i).sort((a,b)=>(RANK[F[a].k]??9)-(RANK[F[b].k]??9)||a-b).forEach(i=>{const f=F[i],v=K[f.k],s={...sty(f.k),pane:'feat'},o=sm(f.k,f.g);
    const pick=e=>{L.DomEvent.stopPropagation(e);tapAt=e.latlng;if(e.originalEvent.altKey&&!mode&&!D.placing()&&!joining&&pickUnder(e.latlng))return;const i=F.indexOf(f);if(joining){join(i);return}if(mode||D.placing()||extending()){if(D.placing()&&!mode&&!extending())return;click(e.latlng);return}sel=i;dsel=-1;render()};
    const p=[v.line?L.polyline(o,s):L.polygon(o,s)];if(v.line)p.push(L.polyline(o,HIT));p.forEach(l=>l.on('click',pick).addTo(lay));drawn.d.set(f,{k:f.k,g:f.g,p,on:true})})}
  F.forEach((f,i)=>{const d=drawn.d.get(f),on=i!=sel;
   if(!on)d.g=null;else if(d.g!==f.g){d.g=f.g;const o=sm(f.k,f.g);d.p.forEach(l=>l.setLatLngs(o))}
   if(d.on!=on){d.on=on;d.p.forEach(l=>{const e=l.getElement();if(e)e.style.display=on?'':'none'})}})}
 function render(){slay.clearLayers();hlay.clearLayers();hg=null;
  // Shift+drag is Leaflet's zoom box; with a shape selected Shift belongs to the size handles (owner, Dec 2 2026:
  // "all it does is a weird zoom box thing")
  if(sel>=0)map.boxZoom.disable();else map.boxZoom.enable();
  base();
  if(sel>=0){const f=F[sel],v=K[f.k],s={...sty(f.k),pane:'feat',weight:(sty(f.k).weight||2)+2,color:'#FFD84A'};
   const g=v.line?L.polyline(sm(f.k,f.g),s):L.polygon(sm(f.k,f.g),s);
   // move the whole shape (owner, Nov 25 2026): press inside the selected shape (or on its line) and drag; the map
   // stays still. A click without dragging still adds a dot on the edge.
   // the grab band along the selected shape's line or edge gets the same press-to-move and click-to-add-a-dot
   const band=L.polyline(v.line?sm(f.k,f.g):[...sm(f.k,f.g),sm(f.k,f.g)[0]],HIT);
   [g,band].forEach(h=>h.on('click',e=>{L.DomEvent.stopPropagation(e);tapAt=e.latlng;if(e.originalEvent.altKey&&!mode&&!joining&&pickUnder(e.latlng))return;if(joining){joining=false;render();return}if(mode||extending()){click(e.latlng);return}
    // add a dot on the nearest edge
    const pt=map.latLngToLayerPoint(e.latlng),n=f.g.length,ring=!v.line;let best=1,bd=1e18;
    for(let j=1;j<=(ring?n:n-1);j++){const a=f.g[j-1],b=f.g[j%n];const d=L.LineUtil.pointToSegmentDistance(pt,map.latLngToLayerPoint(a),map.latLngToLayerPoint(b));if(d<bd){bd=d;best=j}}
    f.g.splice(best,0,[e.latlng.lat,e.latlng.lng]);f.ed=1;dsel=best;save();render()}));g.addTo(slay);band.addTo(slay);
   [g,band].forEach(h=>T.press(h.getElement(),ev=>{if(mode||joining||extending()||ev.altKey)return null;const orig=f.g;
    return {start:()=>hideDots(),move(ll,e,[dla,dlo]){f.g=orig.map(q=>[q[0]+dla,q[1]+dlo,...q.slice(2)]);g.setLatLngs(sm(f.k,f.g));moved(dla,dlo)},
     end(){f.ed=1;save();const t=st.textContent;render();st.textContent=t},cancel(){f.g=orig;render()}}}));
   // the selected shape's dots: same look, ~22 px to grab (34 on a touch screen; not while drawing, where a near click must
   // place a new dot). Where those areas overlap, the dot nearest the pointer is the one meant.
   const near=e=>{const p=map.mouseEventToLayerPoint(e);let b=0,bd=1e9;f.g.forEach((q,j)=>{const d=p.distanceTo(map.latLngToLayerPoint(q));if(d<bd){bd=d;b=j}});return b};
   const ms=f.g.map((q,j)=>L.marker(q,{icon:icon((j==dsel?'fdot on':'fdot')+(q[2]===1?' corner':''),j==dsel?16:12,T.coarse?22:10),zIndexOffset:j==dsel?2100:2000}).addTo(slay));
   ms.forEach(m=>{T.press(m.getElement(),ev=>{const j=near(ev),o=f.g[j];
     return {start(){dsel=j},move(ll,e,d){f.g[j]=[o[0]+d[0],o[1]+d[1],...o.slice(2)];ms[j].setLatLng(f.g[j]);g.setLatLngs(sm(f.k,f.g))},end(){f.ed=1;save();render()},cancel(){f.g[j]=o;render()}}},{pan:true});
    // click a dot to pick it (then Delete removes it)
    m.on('click',e=>{L.DomEvent.stopPropagation(e);const j=near(e.originalEvent);dsel=dsel==j?-1:j;render()});
    m.on('contextmenu',e=>{dsel=near(e.originalEvent);delDot()})});
   if(!v.line&&!joining)handles(f,g)}
  // while drawing, show the shape already rounded the way Finish will save it (owner: smooth as I go), with the
  // clicked points as faint straight lines underneath
  if(mode&&pts.length){const s={...sty(mode),pane:'feat'},ln=K[mode].line,ring=!ln&&pts.length>=3;
   L.polyline(ring?[...pts,pts[0]]:pts,{pane:'feat',color:'#fff',weight:1,opacity:.6,dashArray:'3 4',interactive:false}).addTo(slay);
   if(pts.length>=2)(ring?L.polygon(sm(mode,pts),s):L.polyline(sm(mode,pts),s)).addTo(slay);
   pts.forEach((q,j)=>{const m=L.marker(q,{icon:icon((j==0&&!K[mode].line&&pts.length>=3?'fdot first':'fdot')+(q[2]===1?' corner':''),j==0?16:12,T.coarse&&(ln?j==pts.length-1:j==0&&ring)?14:0),zIndexOffset:2000}).addTo(slay);
    m.on('click',e=>{L.DomEvent.stopPropagation(e);if(j==0&&!K[mode].line&&pts.length>=3)finish();else if(j==pts.length-1&&K[mode].line&&pts.length>=2)finish()})})}
  ghostDraw?.();buttons();hint()}
 // Size handles (owner, Dec 2 2026: after copying a tee box "the next thing i needed to do was resize it"; he picked
 // handles plus keys). A selected area gets a dashed frame along its own length (long axis) and width: square handles
 // on the sides stretch one way (the opposite side stays put), corners both ways (Shift keeps its proportions), the
 // round handle past the front turns it (Shift: 5-degree steps). Size shows in yards (width x length), like the game.
 // Keys: [ ] narrower/wider, , . shorter/longer (0.5 yd a press, Shift 2 yd), + - bigger/smaller (5%). Corners kept.
 // Dec 22 2026 (owner: "cannot grab shape points when size point are anywhere close"): the frame stands PAD pixels off the
 // shape, so no handle can cover a dot, and dots lie on top of handles. It is laid out again after every zoom.
 const PAD=T.coarse?32:24,hideDots=m=>[slay,hlay].forEach(y=>y.eachLayer(l=>{if(l instanceof L.Marker&&l!==m)l.setOpacity(0)}));
 map.on('zoomend',()=>{if(hg&&sel>=0&&F[sel]){hlay.clearLayers();handles(F[sel],hg)}});
 const YD=1.0936133;let fr=null,shiftDown=false,szb=null;
 addEventListener('keydown',e=>{if(e.key=='Shift')shiftDown=true});addEventListener('keyup',e=>{if(e.key=='Shift')shiftDown=false});
 addEventListener('blur',()=>{shiftDown=false});
 const mean=g=>g.reduce((s,q)=>[s[0]+q[0]/g.length,s[1]+q[1]/g.length],[0,0]);
 function frameOf(f){if(fr&&fr.f===f)return fr;const c=mean(f.g),k=Math.cos(c[0]*Math.PI/180);let xx=0,yy=0,xy=0;
  for(const q of f.g){const x=(q[1]-c[1])*111320*k,y=(q[0]-c[0])*110540;xx+=x*x;yy+=y*y;xy+=x*y}
  return fr={f,th:0.5*Math.atan2(2*xy,xx-yy)}}
 // the shape in its own frame: a along the length, b across, in metres about its middle (o)
 function loc(f){const t=frameOf(f).th,o=mean(f.g),k=Math.cos(o[0]*Math.PI/180),u=[Math.cos(t),Math.sin(t)],v=[-Math.sin(t),Math.cos(t)];
  const to=q=>{const x=(q[1]-o[1])*111320*k,y=(q[0]-o[0])*110540;return [x*u[0]+y*u[1],x*v[0]+y*v[1]]};
  const back=(a,b,q)=>{const x=a*u[0]+b*v[0],y=a*u[1]+b*v[1];return [o[0]+y/110540,o[1]+x/(111320*k),...(q||[]).slice(2)]};
  const P=f.g.map(to),A=P.map(p=>p[0]),B=P.map(p=>p[1]);
  return {to,back,P,a0:Math.min(...A),a1:Math.max(...A),b0:Math.min(...B),b1:Math.max(...B)}}
 const sizeTxt=f=>{const z=loc(f);return `${((z.b1-z.b0)*YD).toFixed(1)} × ${((z.a1-z.a0)*YD).toFixed(1)} yd`};
 function sizeTip(f,txt){const b=L.latLngBounds(f.g),at=L.latLng(b.getNorth(),b.getCenter().lng);
  if(!tip)tip=L.tooltip({permanent:true,direction:'top',offset:[0,-8],className:'movetip',interactive:false});
  tip.setLatLng(at).setContent(txt);if(!map.hasLayer(tip))tip.addTo(map);clearTimeout(tipT);tipT=setTimeout(()=>{if(tip)map.removeLayer(tip)},4000)}
 // stretch the shape about its middle by da / db metres of length / width (keys)
 function stretch(f,da,db,mul){const z=loc(f),la=z.a1-z.a0,lb=z.b1-z.b0,ca=(z.a0+z.a1)/2,cb=(z.b0+z.b1)/2;
  const sa=mul||Math.max(.05,(la+da)/la),sb=mul||Math.max(.05,(lb+db)/lb);
  f.g=f.g.map((q,i)=>z.back(ca+(z.P[i][0]-ca)*sa,cb+(z.P[i][1]-cb)*sb,q))}
 function handles(f,g){hg=g;const mpp=()=>156543.03*Math.cos(mean(f.g)[0]*Math.PI/180)/2**map.getZoom();      // metres per screen pixel
  const out=Z=>{const p=PAD*mpp();return {...Z,a0:Z.a0-p,a1:Z.a1+p,b0:Z.b0-p,b1:Z.b1+p}},z=out(loc(f)),at=(ra,rb,Z)=>[ra<0?Z.a0:ra>0?Z.a1:(Z.a0+Z.a1)/2,rb<0?Z.b0:rb>0?Z.b1:(Z.b0+Z.b1)/2];
  const box=Z=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([ra,rb])=>{const p=at(ra,rb,Z);return Z.back(p[0],p[1])});
  const frame=L.polygon(box(z),{pane:'feat',fill:false,color:'#FFD84A',weight:1,dashArray:'4 4',interactive:false}).addTo(hlay);
  const rotAt=Z=>Z.back(Z.a1+22*mpp(),(Z.b0+Z.b1)/2);
  const arm=L.polyline([z.back(z.a1,(z.b0+z.b1)/2),rotAt(z)],{pane:'feat',color:'#FFD84A',weight:1,interactive:false}).addTo(hlay);
  const live=(txt)=>{g.setLatLngs(sm(f.k,f.g));const Z=out(loc(f));frame.setLatLngs(box(Z));arm.setLatLngs([Z.back(Z.a1,(Z.b0+Z.b1)/2),rotAt(Z)]);sizeTip(f,txt);st.textContent=txt+'. Undo puts it back.'};
  const done=()=>{f.ed=1;save();const t=st.textContent;render();st.textContent=t};
  // own drag (Leaflet's marker drag ignores a press made with Shift held, and the map took it as a zoom box): press a
  // handle, move, let go; Shift is read live on every move
  const grab=(m,start,move)=>T.press(m.getElement(),()=>{const orig=f.g;return {start,move:(ll,e)=>move(ll,e.shiftKey),end:done,cancel(){f.g=orig;fr=null;render()}}});
  for(const ra of [-1,0,1])for(const rb of [-1,0,1]){if(!ra&&!rb)continue;const p=at(ra,rb,z);
   const m=L.marker(z.back(p[0],p[1]),{icon:icon('fsz',T.coarse?14:10,T.coarse?20:12),zIndexOffset:1500,
    title:ra&&rb?'Drag to resize (Shift keeps the proportions)':ra?'Drag to make it longer or shorter':'Drag to make it wider or narrower'}).addTo(hlay);
   let s0=null;
   grab(m,ll=>{const Z=loc(f);s0={Z,from:Z.to([ll.lat,ll.lng]),orig:f.g.map(q=>q.slice())};hideDots(m)},(ll,shift)=>{const Z=s0.Z,q=Z.to([ll.lat,ll.lng]),la=Z.a1-Z.a0||1e-6,lb=Z.b1-Z.b0||1e-6;
    const anA=ra>0?Z.a0:Z.a1,anB=rb>0?Z.b0:Z.b1;let sa=1,sb=1;
    if(ra)sa=Math.max(.05,1+ra*(q[0]-s0.from[0])/la);if(rb)sb=Math.max(.05,1+rb*(q[1]-s0.from[1])/lb);
    if(ra&&rb&&shift)sa=sb=(sa+sb)/2;
    f.g=s0.orig.map((o,i)=>{const P=Z.P[i];return Z.back(ra?anA+(P[0]-anA)*sa:P[0],rb?anB+(P[1]-anB)*sb:P[1],o)});
    m.setLatLng(ll);live('Size '+sizeTxt(f)+' (width × length)')})}
  const r=L.marker(rotAt(z),{icon:icon('frot',T.coarse?16:12,T.coarse?18:12),zIndexOffset:1500,title:'Drag to turn it (Shift: 5-degree steps)'}).addTo(hlay);
  let r0=null;
  grab(r,()=>{r0={Z:loc(f),orig:f.g.map(q=>q.slice()),th:frameOf(f).th};hideDots(r)},(ll,shift)=>{const Z=r0.Z,q=Z.to([ll.lat,ll.lng]),ca=(Z.a0+Z.a1)/2,cb=(Z.b0+Z.b1)/2;
   let d=Math.atan2(q[1]-cb,q[0]-ca);if(shift)d=Math.round(d/(Math.PI/36))*Math.PI/36;const c=Math.cos(d),s=Math.sin(d);
   f.g=r0.orig.map((o,i)=>{const a=Z.P[i][0]-ca,b=Z.P[i][1]-cb;return Z.back(ca+a*c-b*s,cb+a*s+b*c,o)});
   fr={f,th:r0.th+d};r.setLatLng(ll);live(`Turned ${Math.abs(d*180/Math.PI).toFixed(0)}° ${d>=0?'left':'right'}`)})}
 // smooth as he draws and on Finish (owner, Nov 24 2026): a rounded curve that passes through every clicked point
 // (Catmull-Rom, 2 extra points between clicks), so the edge still lands where he clicked
 // Centripetal Catmull-Rom (Nov 24 2026): unlike the plain kind it doesn't overshoot or loop where dots are unevenly
 // spaced (e.g. after Fewer dots); a curve point about every 2 m between dots (1 to 8 per gap)
 function smooth(g,ln){const n=g.length;if(n<3)return g.slice();const out=[],P=i=>ln?g[Math.max(0,Math.min(n-1,i))]:g[(i+n)%n];
  const xy=p=>[p[1]*Math.cos(p[0]*Math.PI/180)*111320,p[0]*110540],d=(a,b)=>Math.max(1e-3,Math.sqrt(Math.hypot(xy(a)[0]-xy(b)[0],xy(a)[1]-xy(b)[1])));
  for(let i=0;i<(ln?n-1:n);i++){let p0=P(i-1),p1=P(i),p2=P(i+1),p3=P(i+2);out.push(p1);
   // a sharp-corner dot ([lat, lng, 1], owner Dec 1 2026) is treated like a line's end: the edge runs straight into it
   // from both sides, so it keeps a crisp angle (e.g. 90 degrees) while the rest of the shape stays smooth
   if((ln&&i==0)||p1[2]===1)p0=[2*p1[0]-p2[0],2*p1[1]-p2[1]];if((ln&&i==n-2)||p2[2]===1)p3=[2*p2[0]-p1[0],2*p2[1]-p1[1]];
   const t0=0,t1=d(p0,p1),t2=t1+d(p1,p2),t3=t2+d(p2,p3),seg=d(p1,p2)**2,k=Math.max(1,Math.min(8,Math.round(seg/2)));
   for(let s=1;s<=k;s++){const t=t1+(t2-t1)*s/(k+1),L=(a,b,ta,tb)=>[0,1].map(j=>(tb-t)/(tb-ta)*a[j]+(t-ta)/(tb-ta)*b[j]);
    const A1=L(p0,p1,t0,t1),A2=L(p1,p2,t1,t2),A3=L(p2,p3,t2,t3),B1=L(A1,A2,t0,t2),B2=L(A2,A3,t1,t3);out.push(L(B1,B2,t1,t2))}}
  if(ln)out.push(g[n-1]);return out}
 // buildings and the clubhouse keep straight walls (owner, Nov 24 2026): no smoothing for them
 const sharp=k=>k=='building'||k=='clubhouse'||k=='power',sm=(k,g)=>sharp(k)?g.slice():smooth(g,K[k].line);
 // Sharp corner (owner, Dec 1 2026: 90-degree turns came out rounded): the picked dot of the selected shape, or the
 // last dot while drawing, becomes a corner ([lat, lng, 1]; square dot) or goes back to round. Button or C key.
 function cdot(){if(mode&&pts.length&&!sharp(mode))return pts.at(-1);if(!mode&&sel>=0&&dsel>=0&&!sharp(F[sel]?.k))return F[sel].g[dsel];return null}
 function corner(){const p=cdot();if(!p)return;const on=p[2]!==1;
  if(mode){if(on)p[2]=1;else p.length=2;draft();render()}else{const f=F[sel];f.g[dsel]=on?[p[0],p[1],1]:[p[0],p[1]];f.ed=1;save();render()}
  st.textContent=on?'Sharp corner: the edge now comes straight into this dot from both sides. Press C (or Sharp corner) again to round it.':'Corner rounded again.'}
 // dots that must stay put when the outline is evened out or thinned: corners (and a line's two ends)
 const keepAt=(g,ln)=>g.map((p,i)=>p[2]===1||(ln&&(i==0||i==g.length-1))?i:-1).filter(i=>i>=0);
 // extend a line (owner, Nov 24 2026): select a path or creek, click one of its END dots (it turns red), then each map
 // click adds a dot beyond that end; Esc or clicking the red dot again stops
 function extending(){return !mode&&sel>=0&&!!K[F[sel]?.k]?.line&&(dsel==0||dsel==F[sel].g.length-1)}
 function click(ll){const p=[ll.lat,ll.lng];
  if(extending()){const f=F[sel];if(dsel==0&&f.g.length>1){f.g.unshift(p);dsel=0}else{f.g.push(p);dsel=f.g.length-1}f.ed=1;save();render();return}
  if(!mode)return;off=[];pts.push(p);draft();render()}
 // a shape being drawn is saved after every click (owner, Dec 1 2026), so leaving the page never loses it: it comes
 // back half-drawn next time (mine.draft = {k: type, g: dots})
 function draft(){if(mode&&pts.length)mine.draft={k:mode,g:pts.slice()};else delete mine.draft;save()}
 // Join / Split lines (owner, Nov 24 2026: OpenStreetMap cart paths come in cut-up pieces; he keeps his continuous,
 // and splits a line where it crosses a street). A joined line keeps the first line's type and tags; the OpenStreetMap
 // ids of pieces folded into it (m) keep Load from OSM from copying them in again.
 const mxy=p=>[p[1]*Math.cos(p[0]*Math.PI/180)*111320,p[0]*110540],dist=(a,b)=>Math.hypot(mxy(a)[0]-mxy(b)[0],mxy(a)[1]-mxy(b)[1]);
 const ids=f=>[f.o,...(f.m||[])].filter(Boolean);
 // a and b (lines) become one: nearest ends meet; ends within 3 m become one dot halfway, farther ends get a straight link
 function merge(a,b){const A=a.g,B=b.g,c=[[dist(A.at(-1),B[0]),0,0],[dist(A.at(-1),B.at(-1)),0,1],[dist(A[0],B[0]),1,0],[dist(A[0],B.at(-1)),1,1]].sort((x,y)=>x[0]-y[0])[0];
  const g1=c[1]?A.slice().reverse():A.slice(),g2=c[2]?B.slice().reverse():B.slice();
  if(c[0]<3){const p=g1.pop(),q=g2.shift();g1.push([(p[0]+q[0])/2,(p[1]+q[1])/2])}
  a.g=g1.concat(g2);a.m=[...new Set([...(a.m||[]),...ids(b)])];a.ed=1;return c[0]}
 function join(i){joining=false;if(i==sel){render();return}const a=F[sel],b=F[i];
  if(!b||b.k!=a.k){st.textContent=`That's ${b?'a '+K[b.k].t.toLowerCase():'not a line'}; only another ${K[a.k].t.toLowerCase()} can be joined to this one. Click Join to try again.`;buttons();return}
  const d=merge(a,b);F.splice(i,1);if(i<sel)sel--;dsel=-1;save();render();
  st.textContent=`Joined into one ${K[a.k].t.toLowerCase()} (${a.g.length} dots)`+(d>=3?`, with a straight link across the ${Math.round(d)} m gap; click it to add a dot and bend it.`:'.')+' Undo splits them again.'}
 function joinAll(){const k=F[sel].k,keep=F[sel];let n=0;
  for(;;){let best=null;const L_=F.map((f,i)=>[f,i]).filter(([f])=>f.k==k);
   for(let x=0;x<L_.length;x++)for(let y=x+1;y<L_.length;y++){const A=L_[x][0].g,B=L_[y][0].g;
    const d=Math.min(dist(A.at(-1),B[0]),dist(A.at(-1),B.at(-1)),dist(A[0],B[0]),dist(A[0],B.at(-1)));if(d<3&&(!best||d<best[0]))best=[d,L_[x][1],L_[y][1]]}
   if(!best)break;let [,i,j]=best;if(F[j]==keep)[i,j]=[j,i];merge(F[i],F[j]);F.splice(j,1);n++}
  sel=F.indexOf(keep);dsel=-1;save();render();
  st.textContent=n?`Joined ${n} touching piece${n>1?'s':''}: ${F.filter(f=>f.k==k).length} ${K[k].t.toLowerCase()} line${F.filter(f=>f.k==k).length>1?'s':''} now. Undo puts them back.`:`No ${K[k].t.toLowerCase()} ends touch (within 3 m); use Join to link two with a gap.`}
 function split(){if(sel<0)return;const f=F[sel],j=dsel;if(!K[f.k].line||j<=0||j>=f.g.length-1)return;
  const b={...f,g:f.g.slice(j),m:ids(f)};delete b.o;f.g=f.g.slice(0,j+1);f.ed=1;b.ed=1;F.splice(sel+1,0,b);dsel=-1;save();render();
  st.textContent=`Split in two at that dot. Click either piece to edit it, change its type or delete it (e.g. the bit across a street). Undo puts it back.`}
 function start(k){if(D.placing())D.stopPlacing();joining=false;if(mode==k){cancel();return}showShapes();pts=[];off=[];if(mine.draft){delete mine.draft;save()}sel=-1;mode=k;render()}
 function cancel(){mode=null;pts=[];off=[];if(mine.draft)draft();render()}
 function finish(){const v=K[mode];if(pts.length<(v.line?2:3)){st.textContent=v.line?'A path needs at least 2 points.':'A shape needs at least 3 points.';return}
  F.push({k:mode,g:pts.slice(),s:3,...(atLidar()?{L:1}:{})});delete mine.draft;save();const k=mode;mode=null;pts=[];off=[];sel=-1;render();st.textContent=`${K[k].t} added. `+st.textContent}
 // with a shape selected, another type of the same sort (line <-> line, area <-> area) changes it (owner, Nov 24 2026:
 // walking path -> cart path); otherwise the button starts drawing a new shape of that type.
 // Double-check (owner, Nov 28 2026: a green still selected after moving away kept turning into a bunker): the first
 // click only asks ("Click again to change Green to Bunker", ~4 s); the second click on the same button changes it.
 // A selected shape that's mostly off the screen is let go and the button starts a new shape, no question.
 const fkHtml=new Map([...row.querySelectorAll('.fk')].map(b=>[b,b.innerHTML]));
 function disarm(){if(!chg)return;clearTimeout(chg.t);const b=chg.b;chg=null;b.innerHTML=fkHtml.get(b);b.style.background=b.style.color='';}
 function inView(f){const v=map.getBounds(),b=L.latLngBounds(f.g),s=Math.max(b.getSouth(),v.getSouth()),n=Math.min(b.getNorth(),v.getNorth()),
  w=Math.max(b.getWest(),v.getWest()),e=Math.min(b.getEast(),v.getEast());if(n<=s||e<=w)return 0;
  const a=(b.getNorth()-b.getSouth())*(b.getEast()-b.getWest());return a>0?(n-s)*(e-w)/a:1}
 row.querySelectorAll('.fk').forEach(b=>b.onclick=()=>{const k=b.dataset.k;
  if(!mode&&sel>=0&&F[sel].k!=k&&!!K[F[sel].k].line==!!K[k].line&&k!='power'&&F[sel].k!='power'){const f=F[sel],was=K[f.k].t;
   if(inView(f)<0.5){disarm();sel=-1;dsel=-1;start(k);st.textContent=`The selected ${was.toLowerCase()} is off the screen, so it was let go: drawing a new ${K[k].t.toLowerCase()}. `+st.textContent;return}
   if(!chg||chg.k!=k||chg.i!=sel){disarm();chg={k,i:sel,b,t:setTimeout(disarm,4000)};
    b.innerHTML=`Click again to change ${was} to ${K[k].t}`;b.style.background='#FFD84A';b.style.color='#1d2b22';
    st.textContent=`${was} is selected. Click ${K[k].t} again to change it to ${K[k].t}, or click the map (or Esc) first to draw a new ${K[k].t.toLowerCase()}.`;return}
   disarm();f.k=k;delete f.t;f.ed=1;dsel=-1;save();render();
   st.textContent=`Changed ${was} to ${K[k].t}. Undo changes it back.`;return}
  disarm();start(k)});
 $b('fdone').onclick=()=>finish();
 let armed=0;const del=()=>{if(sel<0)return;if(!armed){armed=setTimeout(()=>{armed=0;$b('fdel').textContent='Delete shape'},4000);$b('fdel').textContent='Click again to delete';return}
  clearTimeout(armed);armed=0;$b('fdel').textContent='Delete shape';F.splice(sel,1);sel=-1;save();render()};
 // Copy shape (owner, Dec 2 2026: "i need a copy shape in the guide editor", e.g. a tee box for another tee set):
 // the copy is the owner's own drawing (no OpenStreetMap id or tags), same type and dots (corners kept), placed just
 // east of the original (or, with Ctrl+V, centred where the pointer is) and selected, ready to drag. Undo removes it.
 let clip=null,ptr=null;map.on('mousemove',e=>{ptr=e.latlng});
 function copyShape(f,at){if(!f)return;const b=L.latLngBounds(f.g),c=b.getCenter(),k=Math.cos(c.lat*Math.PI/180);
  const w=(b.getEast()-b.getWest())*k*111320,dla=at?at.lat-c.lat:0,dlo=at?at.lng-c.lng:(w+3)/(111320*k);
  const n={k:f.k,g:f.g.map(q=>[q[0]+dla,q[1]+dlo,...q.slice(2)]),s:3,ed:1,...(f.L?{L:1}:{})};
  F.push(n);sel=F.length-1;dsel=-1;joining=false;save();render();
  st.textContent=`${K[n.k].t} copied${at?' to the pointer':` ${Math.round(w+3)} m east of the original`}. Drag inside it to move it into place (arrow keys nudge). Undo removes it.`}
 $b('fcopy').onclick=()=>{if(sel>=0)copyShape(F[sel])};
 // move the selected shape by metres east / north; a burst of these is one Undo
 function nudgeBy(e,n){const f=F[sel],dla=n/110540,dlo=e/(111320*Math.cos(f.g[0][0]*Math.PI/180));
  const now=Date.now();if(!nudge||nudge.sel!=sel||now-nudge.t>1500){nudge={sel,la:0,lo:0}}nudge.t=now;nudge.la+=dla;nudge.lo+=dlo;
  f.g=f.g.map(q=>[q[0]+dla,q[1]+dlo,...q.slice(2)]);f.ed=1;save(nudge);render();moved(nudge.la,nudge.lo)}
 // touch screens (owner, Dec 22 2026): Remove dot for the Delete key, Shape under for Alt+click, and an arrow pad to nudge
 $b('fdotx').onclick=delDot;
 $b('funder').onclick=()=>{if(sel<0)return;const m=mean(F[sel].g),c=L.latLng(m[0],m[1]),b=L.latLngBounds(F[sel].g);if(!pickUnder(tapAt&&b.contains(tapAt)?tapAt:c))st.textContent='No other shape under this one.'};
 {let t=0;const D_={n:[0,1],s:[0,-1],w:[-1,0],e:[1,0]},stop=()=>{clearTimeout(t);t=0};
  pad.querySelectorAll('button').forEach(b=>{const [e,n]=D_[b.dataset.d],go=w=>{if(sel<0||mode){stop();return}nudgeBy(e*.25,n*.25);t=setTimeout(()=>go(90),w)};
   b.onpointerdown=ev=>{ev.preventDefault();stop();go(450)};b.oncontextmenu=ev=>ev.preventDefault()});
  for(const x of ['pointerup','pointercancel','blur'])addEventListener(x,stop,true)}
 $b('fdel').onclick=del;
 $b('fjoin').onclick=()=>{if(sel<0)return;joining=!joining;dsel=-1;render()};$b('fjall').onclick=()=>{if(sel>=0){joining=false;joinAll()}};$b('fsplit').onclick=split;
 // Smooth (owner, Nov 24 2026: Fewer dots left it bumpy): Taubin smoothing of the dots themselves, each dot pulled
 // toward its neighbours' midpoint then pushed back slightly, two rounds per press, so bumps flatten without the
 // shape shrinking; same number of dots; a path's two ends stay put. Undo puts it back.
 $b('fcorner').onclick=corner;
 $b('fsm').onclick=()=>{if(sel<0)return;const f=F[sel],ln=K[f.k].line,n=f.g.length;if(n<4)return;
  const step=(g,lam)=>g.map((p,i)=>{if((ln&&(i==0||i==n-1))||p[2]===1)return p;const a=g[(i-1+n)%n],b=g[(i+1)%n];return [0,1].map(k=>p[k]+lam*((a[k]+b[k])/2-p[k]))});  // corners stay put
  let g=f.g;for(let r=0;r<2;r++)g=step(step(g,.5),-.53);
  f.g=g;f.ed=1;save();render();st.textContent='Smoothed. Press again for smoother, or Undo.'};
 // Fewer dots (owner, Nov 24 2026): drop dots the outline barely bends at (within 0.4 m, then 0.8 m on a second
 // press ...), keeping its shape; for drafts and OpenStreetMap copies with dense outlines. Undo puts them back.
 let fewTol=0.4,fewFor=-1;
 $b('ffew').onclick=()=>{if(sel<0)return;const f=F[sel],ln=K[f.k].line,min=ln?2:3;if(fewFor!=sel){fewTol=0.4;fewFor=sel}
  const xy=p=>[p[1]*Math.cos(p[0]*Math.PI/180)*111320,p[0]*110540];
  const dp=(g,tol)=>{if(g.length<3)return g;const A=xy(g[0]),B=xy(g.at(-1));let bi=0,bd=-1;
   for(let i=1;i<g.length-1;i++){const P=xy(g[i]),dx=B[0]-A[0],dy=B[1]-A[1],L2=dx*dx+dy*dy;let t=L2?((P[0]-A[0])*dx+(P[1]-A[1])*dy)/L2:0;t=Math.max(0,Math.min(1,t));
    const d=Math.hypot(P[0]-A[0]-t*dx,P[1]-A[1]-t*dy);if(d>bd){bd=d;bi=i}}
   return bd>tol?[...dp(g.slice(0,bi+1),tol).slice(0,-1),...dp(g.slice(bi),tol)]:[g[0],g.at(-1)]};
  const n=f.g.length;let g;const kc=keepAt(f.g,ln);
  // corners are never dropped: thin each stretch between them on its own (owner, Dec 1 2026)
  if(kc.length>=(ln?3:1)){const seg=[];for(let q=0;q<(ln?kc.length-1:kc.length);q++){const a=kc[q],b=ln?kc[q+1]:kc[(q+1)%kc.length];
    const part=b>a?f.g.slice(a,b+1):[...f.g.slice(a),...f.g.slice(0,b+1)];seg.push(...dp(part,fewTol).slice(0,-1))}
   g=ln?[...seg,f.g.at(-1)]:seg}
  else if(ln)g=dp(f.g,fewTol);else{const far=f.g.reduce((b,p,i)=>{const d=Math.hypot(xy(p)[0]-xy(f.g[0])[0],xy(p)[1]-xy(f.g[0])[1]);return d>b[0]?[d,i]:b},[0,0])[1];
   g=[...dp(f.g.slice(0,far+1),fewTol).slice(0,-1),...dp([...f.g.slice(far),f.g[0]],fewTol).slice(0,-1)]}
  if(g.length<min||g.length==n){st.textContent=g.length==n?`No dots to spare at ${fewTol} m; press again to allow more.`:'Too few dots would be left.';fewTol*=2;return}
  f.g=g;f.ed=1;dsel=-1;save();render();st.textContent=`Fewer dots: ${n} → ${g.length} (within ${fewTol} m). Press again for fewer, or Undo.`;fewTol*=2};
 map.on('click',e=>{if(joining){joining=false;render();return}if(mode||extending()){click(e.latlng);return}if(sel>=0){sel=-1;dsel=-1;render()}});
 addEventListener('keydown',e=>{if(/INPUT|TEXTAREA/.test(e.target.tagName)||$b('dkeys').open)return;const zy=(e.ctrlKey||e.metaKey)&&!e.altKey?e.key.toLowerCase():'';
  if(zy=='z'||zy=='y'){D.undo(zy=='y'||e.shiftKey?1:0);e.preventDefault();e.stopImmediatePropagation();return}
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key.toLowerCase()=='c'&&cdot()){corner();e.preventDefault();return}
  if((e.ctrlKey||e.metaKey)&&!mode&&!getSelection().toString()){const kk=e.key.toLowerCase();
   if(kk=='c'&&sel>=0){clip=JSON.parse(JSON.stringify(F[sel]));st.textContent=`${K[clip.k].t} copied: point where it should go and press Ctrl+V.`;e.preventDefault();return}
   if(kk=='v'&&clip){copyShape(clip,ptr&&map.getBounds().contains(ptr)?ptr:map.getCenter());e.preventDefault();return}}
  if(mode){if(e.key=='Escape'){cancel();e.stopImmediatePropagation()}else if(e.key=='Enter'){finish();e.preventDefault()}else if(e.key=='Backspace'){if(pts.length)point(0);e.preventDefault()}return}
  // arrow keys nudge the selected shape (owner, Nov 25 2026): 0.25 m a press, Shift 1 m; a burst of presses is one Undo
  if(sel>=0&&/^Arrow(Up|Down|Left|Right)$/.test(e.key)){e.preventDefault();e.stopImmediatePropagation();const m=e.shiftKey?1:.25;
   nudgeBy(e.key=='ArrowRight'?m:e.key=='ArrowLeft'?-m:0,e.key=='ArrowUp'?m:e.key=='ArrowDown'?-m:0);return}
  // size keys (owner, Dec 2 2026): [ ] width, , . length (0.5 yd, Shift 2 yd), + - both 5%; a burst is one Undo
  if(sel>=0&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!K[F[sel].k].line){const f=F[sel],st_=(e.shiftKey?2:.5)/YD,
   act={'[':[0,-st_],']':[0,st_],'{':[0,-st_],'}':[0,st_],',':[-st_,0],'.':[st_,0],'<':[-st_,0],'>':[st_,0],'+':'up','=':'up','-':'dn','_':'dn'}[e.key];
   if(act){e.preventDefault();e.stopImmediatePropagation();const now=Date.now();if(!szb||szb.sel!=sel||now-szb.t>1500){szb={sel}}szb.t=now;
    if(act=='up'||act=='dn')stretch(f,0,0,act=='up'?1.05:1/1.05);else stretch(f,act[0],act[1]);
    f.ed=1;save(szb);render();const t='Size '+sizeTxt(f)+' (width × length)';sizeTip(f,t);st.textContent=t+'. Undo puts it back.';return}}
  if(sel>=0){if(e.key=='Escape'){if(joining)joining=false;else if(dsel>=0)dsel=-1;else sel=-1;render()}
   else if(e.key=='Delete'||e.key=='Backspace'){e.preventDefault();if(dsel>=0)delDot();else if(e.key=='Delete'){del();if(armed)del()}}}},true);
 // which shape type an OpenStreetMap feature is (null = not one we draw)
 const kind=tg=>{const g=tg.golf;if(tg.power=='line'||tg.power=='minor_line')return 'power';
  if(g=='clubhouse')return 'clubhouse';if(['green','fairway','tee','bunker','driving_range','rough'].includes(g))return g;if(g=='water_hazard'||g=='lateral_water_hazard'||tg.natural=='water')return 'water';
  if(g=='cartpath')return 'cartpath';if(g=='path')return 'path';if(tg.building)return 'building';
  // creeks and plain paths (owner, Nov 24 2026), read the way TGC Designer Tools does: a waterway line is water;
  // a path-type highway is a cart path when golf_cart allows it, else a walking path (unless foot=no). Streets stay out.
  if(/^(stream|ditch|drain|river|canal|brook)$/.test(tg.waterway||''))return 'creek';
  const h=tg.highway||'',cart=tg.golf_cart&&tg.golf_cart!='no';
  if(/^(footway|path|track|pedestrian|cycleway|bridleway|steps)$/.test(h))return cart?'cartpath':tg.foot=='no'?null:'path';
  if(h=='service'&&cart)return 'cartpath';
  // roads and surface parking lots the way the tool reads them (OSMTGC.py _VEHICLE_ROAD_HIGHWAY_TYPES, _surface_parking_area)
  if(/^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(unclassified|residential|living_street|service|road)$/.test(h)&&tg.motor_vehicle!='no'&&tg.access!='no')return 'road';
  if(tg.amenity=='parking'&&tg.area!='no'&&tg.service!='parking_aisle'&&['','surface'].includes(tg.parking||'')&&!tg.building&&['','1'].includes(tg['parking:levels']||''))return 'parking';
  return null};
 // a copied feature keeps its own OpenStreetMap tags for Save for TGC (t), minus a relation's type
 const own=tg=>{const t={...tg};delete t.type;delete t['okw:dots'];delete t['okw:corners'];return t};
 // Open .osm file (owner, Nov 24 2026): load a saved file's holes and shapes, e.g. his own hole export in
 // HD Courses\...\00Partial\<course>\, or a downloaded OpenStreetMap file. Holes replace drawn lines for the same
 // numbers; shapes are added (ones with a real OpenStreetMap id only once, so Load from OSM won't double them).
 const pick=document.createElement('input');pick.type='file';pick.accept='.osm,.xml';pick.hidden=true;row.append(pick);
 // Edge/Chrome: the same remembered folder as Save for TGC (id okw-tgc-export); a page can't name a folder itself
 // The Claude app's browser pane won't read a file picked that way (NotAllowedError, Nov 24 2026): then it
 // switches to the ordinary file window for the rest of the visit.
 let plain=false;
 $b('fopen').onclick=async()=>{if(window.showOpenFilePicker&&!plain){let fh;
   try{[fh]=await showOpenFilePicker({id:'okw-tgc-export',types:[{description:'OpenStreetMap file',accept:{'application/xml':['.osm']}}]})}catch(e){if(e.name=='AbortError')return;fh=null}
   if(fh){let file;try{file=await fh.getFile()}catch{plain=true;st.textContent="This browser wouldn't open the file that way. Click Open .osm file again and pick it in the ordinary file window.";return}
    openFile(file);return}}
  pick.value='';pick.click()};
 pick.onchange=()=>{if(pick.files[0])openFile(pick.files[0])};
 const openFile=async file=>{let d;
  try{d=new DOMParser().parseFromString(await file.text(),'application/xml');if(d.querySelector('parsererror'))throw 0}catch{st.textContent=`${file.name} isn't an OpenStreetMap file the editor can read.`;return}
  const nd=new Map([...d.querySelectorAll('node')].map(x=>[x.getAttribute('id'),[+x.getAttribute('lat'),+x.getAttribute('lon')]]));
  const tags=x=>Object.fromEntries([...x.querySelectorAll(':scope>tag')].map(t=>[t.getAttribute('k'),t.getAttribute('v')]));
  const geo=w=>[...w.querySelectorAll('nd')].map(x=>nd.get(x.getAttribute('ref'))).filter(Boolean);
  const wy=new Map([...d.querySelectorAll('way')].map(w=>[w.getAttribute('id'),w]));
  const nums=D.card.map(h=>h.n),gotH=[],gotS=[],skip=[];
  const addShape=(k,g,id,tg)=>{
   // a file saved by Save for TGC lists which points were his clicked dots (okw:dots); bring back just those
   if(tg['okw:dots']){const ix=tg['okw:dots'].split(',').map(Number).filter(i=>i>=0&&i<g.length);if(ix.length>=2)g=ix.map(i=>g[i])}
   if(tg['okw:corners'])for(const i of tg['okw:corners'].split(',').map(Number))if(g[i])g[i]=[g[i][0],g[i][1],1];
   if(!K[k].line){if(g.length>3&&g[0][0]==g.at(-1)[0]&&g[0][1]==g.at(-1)[1])g=g.slice(0,-1);if(g.length<3)return}else if(g.length<2)return;
   const o=id&&!id.includes('-')?id:null;gotS.push({k,g,o:o||undefined,s:3,t:own(tg)})};
  for(const [id,w] of wy){const tg=tags(w);
   if(tg.golf=='hole'){const m=String(tg.ref||'').match(/^\s*(\d+)\s*$/),h=m?+m[1]:null,g=geo(w);
    if(h!=null&&nums.includes(h)&&g.length>=2)gotH.push([h,g]);else skip.push(tg.ref||'?');continue}
   const k=kind(tg);if(k)addShape(k,geo(w),'w'+id,tg)}
  for(const r of d.querySelectorAll('relation')){const rt=tags(r),k=kind(rt);if(!k||K[k].line)continue;
   [...r.querySelectorAll('member[type="way"][role="outer"]')].forEach((m,i)=>{const w=wy.get(m.getAttribute('ref'));if(w)addShape(k,geo(w),'r'+r.getAttribute('id')+'.'+i,rt)})}
  // shapes already here (owner, Nov 24 2026): ask Replace / Add / Cancel so reopening a save never doubles them
  if(F.length&&gotS.length){askRow(`${file.name} has ${gotS.length} shape${gotS.length>1?'s':''}`+(gotH.length?` and ${gotH.length} hole${gotH.length>1?'s':''}`:'')+`. You already have ${F.length} shape${F.length>1?'s':''} here. Replace them with the file's, or add the file's to them?`,['Replace them',()=>applyOpen(file,gotH,gotS,skip,true)],['Add to them',()=>applyOpen(file,gotH,gotS,skip,false)],'Nothing opened; your shapes are as they were.');return}
  applyOpen(file,gotH,gotS,skip,false)};
 let asked=null;const unask=()=>{$b('fask').hidden=true;asked=null};
 const askRow=(q,a,b,no)=>{st.textContent='Answer the question in the yellow row above the map.';asked=[a[1],b[1],()=>{st.textContent=no}];$b('faskq').textContent=q;$b('frep').textContent=a[0];$b('fadd').textContent=b[0];$b('fask').hidden=false;$b('frep').focus()};
 ['frep','fadd','fcan'].forEach((id,i)=>$b(id).onclick=()=>{const f=asked?.[i];unask();f?.()});
 const applyOpen=(file,gotH,gotS,skip,replace)=>{if(D.placing())D.stopPlacing();if(replace){F.length=0;sel=-1;dsel=-1}
  const have=new Set(F.flatMap(ids)),holes=[];let n=0;
  for(const [h,g] of gotH){D.R[h]=g;D.mine.osm=D.mine.osm.filter(x=>x!=h);holes.push(h)}
  for(const s of gotS){if(s.o&&have.has(s.o))continue;F.push(s);if(s.o)have.add(s.o);n++}
  D.save();D.redraw();render();const all=[...Object.values(D.R).flat(),...F.flatMap(f=>f.g)];if(all.length)map.fitBounds(L.latLngBounds(all),{padding:[40,40]});
  holes.sort((a,b)=>a-b);
  st.textContent=`Opened ${file.name}: `+(holes.length?`hole${holes.length>1?'s':''} ${holes.join(', ')}`:'no holes')+(n?`, ${n} shape${n>1?'s':''}`:'')+(replace?' (replaced the shapes that were here; Undo brings them back)':'')+'.'+(skip.length?` Left out hole line${skip.length>1?'s':''} numbered ${skip.join(', ')} (not a plain hole number on this course's card).`:'')};
 // Check wires (owner, Nov 24 2026; same method as Build Kit/check_wires.py): read his TGC build (.course), line it up
 // with the hole lines here (game tee/pin vs drawn tee/green), and find dead-straight rows of LiDAR trees about 2-3 m
 // apart: overhead wires the tool turned into trees. Each new row is added as a Power line (his tool then keeps trees
 // off it on the next import). Undo takes them off again.
 const wpick=document.createElement('input');wpick.type='file';wpick.accept='.course';wpick.hidden=true;row.append(wpick);
 $b('fwire').onclick=async()=>{if(window.showOpenFilePicker&&!plain){let fh;
   try{[fh]=await showOpenFilePicker({id:'okw-tgc-export',types:[{description:'TGC course',accept:{'application/octet-stream':['.course']}}]})}catch(e){if(e.name=='AbortError')return;fh=null}
   if(fh){let file;try{file=await fh.getFile()}catch{plain=true;st.textContent="This browser wouldn't open the file that way. Click Check wires again and pick it in the ordinary file window.";return}
    checkWires(file);return}}
  wpick.value='';wpick.click()};
 wpick.onchange=()=>{if(wpick.files[0])checkWires(wpick.files[0])};
 async function checkWires(file){const b=$b('fwire');b.disabled=true;st.textContent=`Reading ${file.name}…`;
  try{
   const j=await courseOpen(file);  // app.js: unzips the .course and its CourseDescription
   // line up: local metres around the course
   const pts=Object.values(D.R).flat();if(!pts.length)throw 'This course has no hole lines here to line the build up with.';
   const lat0=pts.reduce((s,p)=>s+p[0],0)/pts.length,lon0=pts.reduce((s,p)=>s+p[1],0)/pts.length,kx=111320*Math.cos(lat0*Math.PI/180),ky=110540;
   const loc=p=>[(p[1]-lon0)*kx,(p[0]-lat0)*ky],unloc=q=>[lat0+q[1]/ky,lon0+q[0]/kx];
   const G=[],U=[];(j.holes3||[]).forEach((h,i)=>{const w=h.waypoints||[],r=D.R[i+1];if(w.length>=2&&r&&r.length>=2){G.push([w[0].x,w[0].z],[w.at(-1).x,w.at(-1).z]);U.push(loc(r[0]),loc(r.at(-1)))}});
   if(G.length<4)throw 'Not enough holes in both the build and this map to line them up.';
   let best=null;for(const fl of [1,-1]){const g=G.map(p=>[p[0],p[1]*fl]),gm=[0,1].map(k=>g.reduce((s,p)=>s+p[k],0)/g.length),um=[0,1].map(k=>U.reduce((s,p)=>s+p[k],0)/U.length);
    let sxx=0,sxy=0,aa=0;g.forEach((p,i)=>{const ax=p[0]-gm[0],ay=p[1]-gm[1],bx=U[i][0]-um[0],by=U[i][1]-um[1];sxx+=ax*bx+ay*by;sxy+=ax*by-ay*bx;aa+=ax*ax+ay*ay});
    const th=Math.atan2(sxy,sxx),sc=Math.hypot(sxx,sxy)/aa,c=Math.cos(th),s=Math.sin(th);
    const f=p=>{const ax=p[0]-gm[0],ay=p[1]*fl-gm[1];return [sc*(c*ax-s*ay)+um[0],sc*(s*ax+c*ay)+um[1]]};
    const err=G.reduce((e,p,i)=>{const q=f(p);return e+Math.hypot(q[0]-U[i][0],q[1]-U[i][1])},0)/G.length;if(!best||err<best.err)best={f,err}}
   if(best.err>8)throw `The build doesn't line up with the holes here (off by ${best.err.toFixed(0)} m on average). Is it this course's build?`;
   const T=[];for(const o of j.placedObjects4||[])for(const it of o.Value.items||[])T.push(best.f([it.position.x,it.position.z]));
   // rows: seeded random lines through pairs of trees; the line with most trees within 1.5 m, then checked for wire spacing
   let seed=1;const rnd=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};  // mulberry32
   let left=T.map((_,i)=>i);const rows=[];
   for(let pass=0;pass<8&&left.length>=20;pass++){let bestN=0,bestOn=null;
    for(let it=0;it<15000;it++){const a=T[left[Math.floor(rnd()*left.length)]],c2=T[left[Math.floor(rnd()*left.length)]],dx=c2[0]-a[0],dy=c2[1]-a[1],L=Math.hypot(dx,dy);if(L<20||L>400)continue;
     const nx=-dy/L,ny=dx/L;let n=0;for(const i of left)if(Math.abs((T[i][0]-a[0])*nx+(T[i][1]-a[1])*ny)<1.5)n++;
     if(n>bestN){bestN=n;bestOn=[a,nx,ny]}}
    if(bestN<20)break;const [a,nx,ny]=bestOn,on=left.filter(i=>Math.abs((T[i][0]-a[0])*nx+(T[i][1]-a[1])*ny)<1.5);
    // refit the direction to the row (principal axis), order along it, keep the longest run without a 200 m gap
    const m=[0,1].map(k=>on.reduce((s,i)=>s+T[i][k],0)/on.length);let sxx=0,syy=0,sxy=0;on.forEach(i=>{const x=T[i][0]-m[0],y=T[i][1]-m[1];sxx+=x*x;syy+=y*y;sxy+=x*y});
    const ang=0.5*Math.atan2(2*sxy,sxx-syy),u=[Math.cos(ang),Math.sin(ang)],v=[-u[1],u[0]];
    const tl=on.map(i=>[(T[i][0]-m[0])*u[0]+(T[i][1]-m[1])*u[1],i]).sort((p,q)=>p[0]-q[0]);
    let runs=[[tl[0]]];for(let k=1;k<tl.length;k++){if(tl[k][0]-tl[k-1][0]>200)runs.push([]);runs.at(-1).push(tl[k])}const run=runs.reduce((p,q)=>q.length>p.length?q:p);
    const gaps=run.slice(1).map((p,k)=>p[0]-run[k][0]).sort((p,q)=>p-q),spacing=gaps.length?gaps[Math.floor(gaps.length/2)]:99;
    const offs=run.map(([,i])=>(T[i][0]-m[0])*v[0]+(T[i][1]-m[1])*v[1]),mo=offs.reduce((s,x)=>s+x,0)/offs.length,spread=Math.sqrt(offs.reduce((s,x)=>s+(x-mo)**2,0)/offs.length);
    const t0=run[0][0]-5,t1=run.at(-1)[0]+5;
    rows.push({n:run.length,len:t1-t0-10,spacing,spread,wire:run.length>=20&&spacing<4&&spread<0.5,ends:[[m[0]+u[0]*t0,m[1]+u[1]*t0],[m[0]+u[0]*t1,m[1]+u[1]*t1]]});
    const used=new Set(on);left=left.filter(i=>!used.has(i))}
   // skip rows already under a power line here
   const have=F.filter(f=>f.k=='power').map(f=>f.g.map(loc));
   const near=(p,line)=>{let d=1e9;for(let k=1;k<line.length;k++){const a=line[k-1],c2=line[k],dx=c2[0]-a[0],dy=c2[1]-a[1],L2=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L2));d=Math.min(d,Math.hypot(a[0]+t*dx-p[0],a[1]+t*dy-p[1]))}return d};
   const wires=rows.filter(r=>r.wire),fresh=wires.filter(r=>{const mid=[(r.ends[0][0]+r.ends[1][0])/2,(r.ends[0][1]+r.ends[1][1])/2];return !have.some(l=>near(mid,l)<6)});
   if(fresh.length){fresh.forEach(r=>F.push({k:'power',g:r.ends.map(unloc),s:3,t:{power:'minor_line',note:`found by Check wires in ${file.name}`}}));save();showShapes();render();
    map.fitBounds(L.latLngBounds(fresh.flatMap(r=>r.ends.map(unloc))),{padding:[80,80],maxZoom:17})}
   st.textContent=`${file.name}: ${T.length} trees, lined up within ${best.err.toFixed(1)} m. `+(wires.length?`Found ${wires.length} wire row${wires.length>1?'s':''} (`+wires.map(r=>`${r.n} trees over ${Math.round(r.len)} m`).join('; ')+`). `+(fresh.length?`Added ${fresh.length} as power line${fresh.length>1?'s':''} (pink dashed, shown now). Save for TGC, then reimport in the tool. Undo takes them off.`:'They already have power lines here.'):'No wire rows: no straight rows of trees 2-3 m apart.')}
  catch(e){st.textContent=typeof e=='string'?e:`Couldn't read ${file.name} as a TGC course (${e.message||e}).`}
  finally{b.disabled=false}}
 // Load from OSM (owner, Dec 22 2026: one button for the old Load OSM shapes and Import from OSM): this course's current hole
 // lines, and the area's greens, fairways, paths and so on (each once, by id) to edit and save with the rest.
 // Fairways drawn as multipolygons (outer/inner rings) come in as their outer rings only. Holes not on the map yet just come
 // in; one that differs from the line here is asked about first. One Undo takes the whole load back.
 const osmShapes=async()=>{const bb=c.ob.join(','),q=`[out:json][timeout:50];(way["golf"~"^(green|fairway|tee|bunker|driving_range|rough|water_hazard|lateral_water_hazard|cartpath|path|clubhouse)$"](${bb});way["natural"="water"](${bb});way["building"](${bb});way["waterway"~"^(stream|ditch|drain|river|canal|brook)$"](${bb});way["highway"~"^(footway|path|track|pedestrian|cycleway|bridleway|steps)$"](${bb});way["highway"="service"]["golf_cart"](${bb});way["power"~"^(line|minor_line)$"](${bb});relation["golf"="fairway"](${bb});relation["natural"="water"](${bb});way["highway"~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(unclassified|residential|living_street|service|road)$"](${bb});way["amenity"="parking"](${bb});relation["amenity"="parking"](${bb}););out meta geom;`;
  const stop=new AbortController(),t=setTimeout(()=>stop.abort(),60000);
  try{const j=await Promise.any(OVERPASS.map(async u=>{const r=await fetch(u+'?data='+encodeURIComponent(q),{signal:stop.signal});if(!r.ok)throw 0;const x=await r.json();if(!x.elements)throw 0;return x}));return j.elements}
  finally{clearTimeout(t);stop.abort()}};
 $b('fload').onclick=async()=>{const b=$b('fload');b.disabled=true;unask();st.textContent='Asking OpenStreetMap for this course\'s holes and shapes… (up to a minute when its servers are busy)';
  const [ws,els]=(await Promise.allSettled([osmHoles(c),osmShapes()])).map(r=>r.status=='fulfilled'?r.value:null);b.disabled=false;
  if(!ws&&!els){st.textContent="Couldn't get an answer from OpenStreetMap. Its servers may be busy; try again in a few minutes.";return}
  // course already lined up with the LIDAR (Dec 1 2026): what is copied in later gets the same move
  const mv=g=>{if(!mine.lined)return g;const dla=mine.lined.n/110540,dlo=mine.lined.e/(111320*Math.cos(c.la*Math.PI/180));return g.map(q=>[q[0]+dla,q[1]+dlo])};
  const R=D.R,on=n=>R[n]?.length>=2,got=osmPick(c,ws||[],D.card.map(h=>h.n),n=>R[n]?.[0]),ns=Object.keys(got).map(Number).sort((a,b)=>a-b);for(const n of ns)got[n]=mv(got[n]);
  // the same line drawn the other way round (green to tee in OpenStreetMap, turned for the guide) is the same hole
  const like=(a,b)=>a.length==b.length&&a.every((p,i)=>dist(p,b[i])<0.5),same=(a,b)=>like(a,b)||like(a,b.slice().reverse());
  const add=ns.filter(n=>!on(n)),dif=ns.filter(n=>on(n)&&!same(R[n],got[n])),hs=l=>`hole${l.length>1?'s':''} ${l.join(', ')}`;
  const apply=holes=>{if(D.placing())D.stopPlacing();const have=new Set(F.flatMap(ids));let n=0;
   for(const h of holes){R[h]=got[h];if(!mine.osm.includes(h))mine.osm.push(h)}
   for(const e of els||[]){const k=kind(e.tags||{});if(!k)continue;
    const rings=e.type=='way'?[e.geometry]:(e.members||[]).filter(m=>m.role=='outer'&&m.geometry).map(m=>m.geometry);
    rings.forEach((r,ri)=>{const id=`${e.type[0]}${e.id}${rings.length>1?'.'+ri:''}`;if(have.has(id)||!r||r.length<2)return;
     let g=r.map(p=>[p.lat,p.lon]);if(!K[k].line){if(g.length>3&&g[0][0]==g.at(-1)[0]&&g[0][1]==g.at(-1)[1])g.pop();if(g.length<3)return}
     F.push({k,g:mv(g),o:id,s:3,t:own(e.tags||{})});have.add(id);n++})}
   save();D.redraw();render();if(holes.length)map.fitBounds(L.latLngBounds(holes.flatMap(h=>R[h])),{padding:[40,40]});
   const miss=!ws?' The hole lines didn\'t come through (busy servers): try again in a few minutes.':!els?' The shapes didn\'t come through (busy servers): try again in a few minutes.':!ns.length?` OpenStreetMap has no numbered holes for ${c.n} yet.`:'';
   st.textContent=(holes.length||n?`Loaded from OpenStreetMap: ${[holes.length?hs(holes):'',n?`${n} shape${n>1?'s':''}`:''].filter(Boolean).join(' and ')}. They're yours to edit now; one Undo takes them off.`:`Nothing new ${ws&&els?'in OpenStreetMap':'loaded'}.`)+miss};
  if(dif.length)askRow(`OpenStreetMap's line for ${hs(dif)} is different from the one here. Replace ${dif.length>1?'yours':'it'} with OpenStreetMap's, or keep yours? Everything else is loaded either way.`,['Replace',()=>apply([...add,...dif].sort((a,b)=>a-b))],['Keep mine',()=>apply(add)],'Nothing loaded; your map is as it was.');
  else apply(add)};
 // Save for TGC: every hole (drawn or from OpenStreetMap) and every shape in one file, new ids throughout.
 // For TGC Designer Tools' Local OSM File box only; it is not an upload file (shapes copied from OSM would be doubled).
 const xml=()=>{const q=s=>String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));let id=0;const nodes=[],ways=[];
  const add=(g,closed,tags)=>{const refs=g.map(p=>{id--;nodes.push(`  <node id="${id}" visible="true" lat="${p[0].toFixed(7)}" lon="${p[1].toFixed(7)}"/>`);return id});if(closed)refs.push(refs[0]);ways.push([refs,tags])};
  for(const h of D.card){const p=D.R[h.n];if(!p||p.length<2)continue;add(p,false,{golf:'hole',ref:String(h.n),...(h.par?{par:String(h.par)}:{}),...(D.pre?{name:`${D.pre} ${h.n}`}:{}),'golf:course:name':c.n})}
  // okw:dots: which saved points are his clicked dots, so Open .osm file brings back just those (TGC ignores the tag)
  // okw:corners: which of those dots are sharp corners (Dec 1 2026), so they come back sharp too
  for(const f of F){const cv=sm(f.k,f.g),ix=cv.map((p,i)=>f.g.includes(p)?i:-1).filter(i=>i>=0),cr=f.g.map((p,i)=>p[2]===1?i:-1).filter(i=>i>=0);
   add(cv,!K[f.k].line,{...(f.t&&kind(f.t)==f.k?f.t:{...K[f.k].tags,...(f.k=='clubhouse'?{name:`${c.n} Clubhouse`}:{})}),...(ix.length<cv.length?{'okw:dots':ix.join(',')}:{}),...(cr.length?{'okw:corners':cr.join(',')}:{})})}
  // <bounds> (the tool's flat-course and local-OSM boundary steps read it): every point plus ~100 m.
  // upload="never": JOSM refuses to upload this copy (shapes copied from OSM would be doubled).
  const all=[...D.card.flatMap(h=>D.R[h.n]?.length>=2?D.R[h.n]:[]),...F.flatMap(f=>f.g)],la=all.map(p=>p[0]),lo=all.map(p=>p[1]),m=.001;
  const bnd=all.length?`  <bounds minlat="${(Math.min(...la)-m).toFixed(7)}" minlon="${(Math.min(...lo)-m).toFixed(7)}" maxlat="${(Math.max(...la)+m).toFixed(7)}" maxlon="${(Math.max(...lo)+m).toFixed(7)}"/>`:'';
  const out=['<?xml version="1.0" encoding="UTF-8"?>','<osm version="0.6" upload="never" generator="Oklahoma Course Workshop (for TGC)">',...(bnd?[bnd]:[]),...nodes];
  for(const [refs,tags] of ways){id--;out.push(`  <way id="${id}" visible="true">`,...refs.map(r=>`    <nd ref="${r}"/>`),...Object.entries(tags).map(([k,v])=>`    <tag k="${q(k)}" v="${q(v)}"/>`),'  </way>')}
  return {text:out.concat('</osm>').join('\n')+'\n',holes:D.card.filter(h=>D.R[h.n]?.length>=2).length}};
 // wrong-name guard (owner, Dec 8 2026): the Save window opens in the last folder used, and Eagle Crest's shapes were
 // saved over Cherokee Hills' "tgc.osm" unnoticed (its prep then read 0%). A picked name that isn't this course's is
 // held, not written; Save for TGC again within 20 s saves over it anyway (two clicks, no pop-up).
 let tgcHold=null;
 $b('ftgc').onclick=async()=>{const {text,holes}=xml(),what=`${holes} hole${holes==1?'':'s'}`+(F.length?`, ${count()}`:'');
  if(!holes&&!F.length){st.textContent='Nothing to save yet.';return}
  const tail='In TGC Designer Tools, pick it in Local OSM File (Load OSM tab).';
  // own Save as id so the browser remembers his HD Courses course folder apart from the OSM-upload folder
  if(window.showSaveFilePicker){let fh;
   if(tgcHold&&Date.now()-tgcHold.t<20000){fh=tgcHold.fh;tgcHold=null}
   else{tgcHold=null;
    try{fh=await showSaveFilePicker({id:'okw-tgc-export',suggestedName:`${slug} tgc.osm`,types:[{description:'OpenStreetMap file',accept:{'application/xml':['.osm']}}]})}
    catch(e){if(e.name=='AbortError'){st.textContent='Save cancelled; nothing was saved.';return}fh=null}
    if(fh&&!fh.name.toLowerCase().startsWith(slug.toLowerCase())){tgcHold={fh,t:Date.now()};
     st.textContent=`NOT SAVED: you picked "${fh.name}", but this is ${c.n} (its file is "${slug} tgc.osm"). Check you are in ${c.n}'s folder. To save over "${fh.name}" anyway, click Save for TGC again within 20 seconds.`;return}}
   if(fh){try{const w=await fh.createWritable();await w.write(text);await w.close();st.textContent=`Saved ${fh.name} (${what}). ${tail}`;return}catch{st.textContent="Couldn't save there; saving to your Downloads instead."}}}
  fileout(`${slug} tgc.osm`,text,'application/xml');st.textContent=`Saved ${slug} tgc.osm (${what}) to your Downloads. ${tail}`};
 // once (owner, Nov 24 2026, "too many points"): shapes now keep only his clicked dots (s 3). Ones saved already
 // smoothed (s 1/2: two extra points after each click) go back to every third point, but only where that really
 // rebuilds the same outline (an edited shape may not follow the pattern; it is left as it is).
 {let n=0;const xy=p=>[p[1]*Math.cos(p[0]*Math.PI/180)*111320,p[0]*110540];
  for(const f of F){if(f.s==3)continue;
   if((f.s==1||f.s==2)&&!f.o&&!f.t){const ln=K[f.k].line,L_=f.g.length;
    if(ln?(L_+2)%3==0&&L_>=7:L_%3==0&&L_>=9){const c=f.g.filter((_,i)=>i%3==0),back=sharp(f.k)?smooth(c,ln):sm(f.k,c);
     const ok=back.length==L_&&back.every((p,i)=>Math.hypot(xy(p)[0]-xy(f.g[i])[0],xy(p)[1]-xy(f.g[i])[1])<0.3);
     if(ok||(sharp(f.k)&&f.s==1)){f.g=c;n++}}}
   f.s=3}
  save();if(n)setTimeout(()=>{st.textContent=`Thinned ${n} shape${n>1?'s':''} back to the dots you clicked; the smooth edge is drawn through them.`},50)}
 // tidy toolbar (owner, Dec 1 2026: "getting crowded"): one job per row. File buttons go up beside the Undo / Redo arrows,
 // the view and LIDAR buttons get their own "View:" row, and the Shapes row keeps only shape buttons (plus the
 // selected-shape tools that appear when needed).
 {const vw=$b('dview');if(vw)['dshp','dbg','dlines','dground','dlidpic','dbcheck','dlineup'].forEach(i=>{const e=$b(i);if(e)vw.append(e)});
  ['fopen','fload','fwire','ftgc'].forEach(i=>$b('dfiles').append($b(i)));
  row.querySelector('.fsp')?.remove()}
 render();
 // a shape left half-drawn last time (page closed or left mid-shape): back on the map, ready to finish
 if(mine.draft&&K[mine.draft.k]&&mine.draft.g?.length){const d=mine.draft;mode=d.k;pts=d.g.slice();render();
  setTimeout(()=>{st.textContent=`Your unfinished ${K[d.k].t.toLowerCase()} from last time is back (${d.g.length} dot${d.g.length>1?'s':''}): keep clicking to finish it, or Cancel to drop it.`},60)}
 return window.okwFeaturesApi={points:()=>mode?{redo:off.length>0}:null,point,after,name:k=>K[k]?.t||'Shape',busy:()=>!!mode||extending()||joining,drawing:()=>!!mode&&pts.length>0,click,cancel,checkWires,openFile};
}
