// Mouse, pen and finger in the Map Editor (owner, Dec 22 2026: Chromebook with pen and finger, Fire tablet with a finger).
// Pen: taps add points, drags move dots, shapes and handles. Once a pen has touched the page, fingers only move and zoom the
// map, so a resting palm can't add or drag anything ("Pen mode" button turns that off again). Without a pen, a finger does
// everything the mouse does; a second finger always means pinch to zoom.
// Every drag on the map goes through press() here instead of Leaflet's own marker dragging, which gives up when a palm rests
// on the screen beside the pen.
function okwTouch(map,say){
 const box=map.getContainer(),coarse=matchMedia('(any-pointer:coarse)').matches;  // a touch screen: bigger buttons and grab areas
 document.body.classList.toggle('touch',coarse);
 let pen=false,seen=false,penDown=false,hush=0;
 const finger=e=>pen&&e.pointerType=='touch',stop=e=>{e.preventDefault();e.stopImmediatePropagation()};
 const b=document.createElement('button');b.className='btn';b.id='dpen';b.type='button';b.hidden=true;b.title='On: the pen draws and fingers only move and zoom the map. Off: fingers draw too.';
 const set=on=>{pen=on;b.hidden=false;b.setAttribute('aria-pressed',on);b.textContent=on?'Pen mode on':'Pen mode off'};
 b.onclick=()=>{set(!pen);say(pen?'Pen mode on: fingers only move and zoom the map.':'Pen mode off: fingers draw and drag too.')};
 document.getElementById('dview').append(b);
 addEventListener('pointerdown',e=>{if(e.pointerType!='pen')return;penDown=true;if(!seen){seen=true;set(true)}},true);
 for(const t of ['pointerup','pointercancel'])addEventListener(t,e=>{if(e.pointerType=='pen')penDown=false},true);
 // a palm down together with the pen is not a pinch
 for(const t of ['touchstart','touchmove'])addEventListener(t,e=>{if(pen&&penDown&&e.touches.length>1&&box.contains(e.target))e.stopPropagation()},{capture:true,passive:true});
 // the click that follows a drag isn't a click; nor is a finger's tap in pen mode (the map's own buttons still work)
 box.addEventListener('click',e=>{if(e.target.closest('.leaflet-control'))return;if(performance.now()<hush||finger(e)){hush=0;stop(e)}},true);
 // press and hold: a finger or pen held on a dot must not delete it the way a right-click does
 box.addEventListener('contextmenu',e=>{if(e.pointerType=='mouse'||!e.pointerType)return;e.preventDefault();if(finger(e)||e.target.closest('.leaflet-marker-icon')?.querySelector('.fdot'))stop(e)},true);
 // the toolbar grows and shrinks (message lines, a selected shape's buttons), which used to slide the map 17-50 px under the
 // pointer: the ground now stays where it was on the screen.
 let top=box.getBoundingClientRect().top;
 const settle=()=>{const t=box.getBoundingClientRect().top,d=t-top;if(!d||map._animatingZoom)return;top=t;map.invalidateSize({pan:false});map.panBy([0,d],{animate:false})};
 new MutationObserver(settle).observe(document.querySelector('.dbar'),{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});
 if(window.ResizeObserver)new ResizeObserver(()=>{settle();map.invalidateSize({pan:false})}).observe(box);
 // Hide menu: remembered on this device. Messages show over the map for 5 s when they change; red ones stay.
 {const m=document.getElementById('dmenu'),dst=document.getElementById('dst'),row=document.getElementById('dfeat'),KEY='okw-editor-slim';let t=0,was='',n0=0;
  const slim=()=>document.body.classList.contains('slim'),show=()=>{clearTimeout(t);dst.classList.remove('gone');if(!dst.querySelector('.bad'))t=setTimeout(()=>dst.classList.add('gone'),5000)};
  const set=on=>{document.body.classList.toggle('slim',on);m.textContent=on?'Menu':'Hide menu';m.setAttribute('aria-pressed',on);row.scrollLeft=0;if(on)show();else{clearTimeout(t);dst.classList.remove('gone')}settle()};
  m.onclick=()=>{const on=!slim();set(on);try{on?localStorage.setItem(KEY,'1'):localStorage.removeItem(KEY)}catch{}};
  new MutationObserver(()=>{if(dst.textContent===was)return;was=dst.textContent;if(slim())show()}).observe(dst,{childList:true,characterData:true,subtree:true});
  // a shape was picked or begun: its own buttons come first, so slide back to them
  new MutationObserver(()=>{const n=row.querySelectorAll('.btn:not(.fk):not([hidden])').length;if(n&&!n0&&slim())row.scrollLeft=0;n0=n}).observe(row,{subtree:true,attributes:true,attributeFilter:['hidden']});
  let on=false;try{on=localStorage.getItem(KEY)=='1'}catch{}if(on)set(true)}
 // press an element and drag. begin(event) returns {start, move, end, cancel}, or nothing to leave the press to the map.
 // move(place, event, [lat, lng moved since the press]). pan: the map follows when the drag nears its edge.
 function press(el,begin,{pan=false,menu=false}={}){if(!el)return;
  el.addEventListener('pointerdown',ev=>{if(ev.button||!ev.isPrimary||finger(ev))return;settle();const h=begin(ev);if(!h)return;
   ev.stopPropagation();map.dragging.disable();
   const id=ev.pointerId,far=ev.pointerType=='mouse'?3:ev.pointerType=='pen'?5:8,ll0=map.mouseEventToLatLng(ev);let on=false,last=ev,raf=0;
   const go=()=>{settle();const ll=map.mouseEventToLatLng(last);h.move(ll,last,[ll.lat-ll0.lat,ll.lng-ll0.lng])};
   const edge=()=>{raf=0;if(!on)return;const r=box.getBoundingClientRect(),m=36,s=8,dx=last.clientX<r.left+m?-s:last.clientX>r.right-m?s:0,dy=last.clientY<r.top+m?-s:last.clientY>r.bottom-m?s:0;
    if(dx||dy){map.panBy([dx,dy],{animate:false});go();raf=requestAnimationFrame(edge)}};
   const mv=e=>{if(e.pointerId!=id)return;last=e;if(!on){if(Math.hypot(e.clientX-ev.clientX,e.clientY-ev.clientY)<far)return;on=true;h.start?.(ll0)}go();if(pan&&!raf)raf=requestAnimationFrame(edge)};
   const fin=keep=>{if(on&&keep)go();for(const [t,f] of L_)removeEventListener(t,f,true);cancelAnimationFrame(raf);map.dragging.enable();const was=on;on=false;
    if(was){hush=performance.now()+(ev.pointerType=='mouse'?50:400);if(keep)h.end();else h.cancel()}};
   const L_=[['pointermove',mv],['pointerup',e=>{if(e.pointerId==id)fin(true)}],['pointercancel',e=>{if(e.pointerId==id)fin(false)}],
    ['pointerdown',e=>{if(e.pointerId!=id&&ev.pointerType=='touch'&&e.pointerType=='touch')fin(false)}],  // second finger: a pinch
    ['contextmenu',()=>{if(menu)fin(false)}]];
   for(const [t,f] of L_)addEventListener(t,f,true)})}
 return {press,coarse}}
