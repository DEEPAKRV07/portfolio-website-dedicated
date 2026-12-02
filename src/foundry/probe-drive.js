import { element as el } from './dom.js';
import { ROVER_RADIUS, segmentHits } from './navigation.js';

// Direct user movement has its own state. Automatic routes reconnect from the
// actual position through a clear segment and then follow validated walkways.
export function mountProbeDrive(root, nav, { enabled, begin, inspect }) {
  const keys=new Set();
  const abort=new AbortController();
  const panel=el('details',{class:'probe-drive'},el('summary',{},'Pilot probe'));
  const pad=el('div',{class:'probe-pad',role:'group','aria-label':'Move processor probe'});
  const button=el('button',{type:'button',class:'probe-inspect',hidden:true,onclick:()=>inspect(nav.nearby)});
  const directions={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]};
  let velocity={x:0,z:0}, started=false;
  for(const [label,key,symbol] of [['Forward','ArrowUp','↑'],['Left','ArrowLeft','←'],['Backwards','ArrowDown','↓'],['Right','ArrowRight','→']]) {
    const control=el('button',{type:'button','aria-label':label},symbol);
    control.addEventListener('pointerdown',event=>{if(!enabled())return;event.preventDefault();control.setPointerCapture(event.pointerId);keys.add(key);});
    const release=()=>keys.delete(key);
    control.addEventListener('pointerup',release);control.addEventListener('pointercancel',release);control.addEventListener('lostpointercapture',release);
    pad.append(control);
  }
  panel.append(pad,el('small',{},'WASD / arrows to move · E to inspect'));
  const group=el('div',{class:'probe-hud'},panel,button);root.append(group);
  function stop(){keys.clear();velocity={x:0,z:0};started=false;}
  window.addEventListener('keyup',event=>keys.delete(event.key),{signal:abort.signal});
  window.addEventListener('blur',stop,{signal:abort.signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();},{signal:abort.signal});
  return {
    keydown(event) {
      if(!enabled() || event.ctrlKey || event.altKey || event.metaKey)return false;
      const target=event.target;
      if(target.closest?.('a,button,input,textarea,select,[contenteditable=true],.inspector,.world-css3d-layer,dialog'))return false;
      if(event.key.startsWith('Arrow')&&target.closest?.('.scene-stage canvas'))return false;
      if(event.key.toLowerCase()==='e' && nav.nearby){event.preventDefault();inspect(nav.nearby);return true;}
      if(!directions[event.key])return false;
      event.preventDefault();event.stopPropagation();keys.add(event.key);return true;
    },
    update(dt) {
      if(!enabled()){stop();group.hidden=true;return;}
      group.hidden=false;
      const input=[0,0];
      for(const key of keys){input[0]+=directions[key][0];input[1]+=directions[key][1];}
      const length=Math.hypot(...input);
      if(length && !started){begin();started=true;nav.status='exploring';nav.freeStart=true;nav.route=[];nav.journeyId++;nav.events.emit('manual-exploration-started',{journeyId:nav.journeyId});}
      if(!length && nav.status!=='exploring')started=false;
      const ease=1-Math.exp(-dt*12);
      velocity.x+=((length?input[0]/length*3:0)-velocity.x)*ease;
      velocity.z+=((length?input[1]/length*3:0)-velocity.z)*ease;
      if(nav.status==='exploring') {
        const bounds=nav.data.floorBounds??[-11,11,-8,8];
        const obstacles=[...nav.data.places,...nav.data.exclusions];
        for(const axis of ['x','z']) {
          const next={...nav.pose,[axis]:nav.pose[axis]+velocity[axis]*dt};
          if(next.x<bounds[0]+ROVER_RADIUS||next.x>bounds[1]-ROVER_RADIUS||next.z<bounds[2]+ROVER_RADIUS||next.z>bounds[3]-ROVER_RADIUS)continue;
          if(!obstacles.some(o=>segmentHits(nav.pose,next,o.bounds)))Object.assign(nav.pose,next);
        }
        if(length)nav.pose.yaw=Math.atan2(velocity.x,velocity.z);
      }
      let nearest=null,gap=.95;
      for(const place of nav.data.places) {
        const [left,right,rear,front]=place.bounds;
        const distance=Math.hypot(nav.pose.x-Math.max(left,Math.min(right,nav.pose.x)),nav.pose.z-Math.max(rear,Math.min(front,nav.pose.z)));
        if(distance<gap){gap=distance;nearest=place;}
      }
      nav.nearby=nearest?.id??null;button.hidden=!nearest;
      if(nearest)button.textContent='Inspect '+nearest.title+' · E';
    },
    stop,
    dispose(){stop();abort.abort();group.remove();},
  };
}
