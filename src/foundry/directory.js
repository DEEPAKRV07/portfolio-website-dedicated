import { element as el } from "./dom.js";

export function createDirectory(data, sections, { openRoute, travel }) {
  const dialog = el("dialog", { class:"core-directory", "aria-labelledby":"directory-title" });
  const search = el("input", { type:"search", placeholder:"Search projects, skills or roles", "aria-label":"Search portfolio" });
  const results = el("div", {class:"directory-results"});
  const status = el("p", {class:"directory-count",role:"status"});
  const map = el("details", {class:"core-map"}, el("summary", {}, "Travel by station map"));
  const plan = el("div", {class:"core-map-plan"});
  const canvas = el("canvas", {"aria-hidden":"true",width:600,height:260});
  plan.append(canvas);
  const ctx = canvas.getContext("2d");
  const [left,right,rear,front] = data.floorBounds ?? [-14,14,-11,11];
  const xy = (x,z) => [(x-left)/(right-left),(z-rear)/(front-rear)];
  const waypoints = new Map(data.waypoints.map(p=>[p.id,p]));
  if(ctx) {
    ctx.strokeStyle="#648f91";ctx.lineWidth=3;
    for(const path of data.walkways.filter(p=>p.enabled)) {
      ctx.beginPath();
      [path.from,path.to].forEach((id,i)=>{
        const p=waypoints.get(id), [x,y]=xy(p.x,p.z);
        if(i)ctx.lineTo(x*600,y*260);else ctx.moveTo(x*600,y*260);
      });
      ctx.stroke();
    }
  }
  for(const place of data.places) {
    const [x,y]=xy(place.position[0],place.position[2]);
    const button=el("button",{type:"button",onclick:()=>{dialog.close();travel(place.id);}},
      ({overview:"Home",kaatchi:"Projects",developer:"Workspace",experience:"Experience",education:"Education"})[place.id] ?? place.title);
    button.style.left=(x*100)+"%";button.style.top=(y*100)+"%";
    plan.append(button);
  }
  map.append(plan);
  const entries=[...sections].map(a=>({title:a.textContent, detail:"Section", href:a.getAttribute("href")}));
  for (const r of data.records) {
    const href = r.type==="project" ? "#/projects/"+r.slug+"/screen" :
      r.type==="skill" ? "#/skills/"+r.slug :
      r.type==="experience" || r.type==="education" ? "#/archive/"+r.type :
      r.type==="contact" ? "#/contact" : null;
    if(href) entries.push({title:r.title,detail:r.type,href,keywords:[r.organization,r.subtitle,...(r.tags||[])].filter(Boolean).join(" ")});
  }
  function render() {
    const query=search.value.trim().toLowerCase();
    const matches=entries.filter(e=>(e.title+" "+e.detail+" "+(e.keywords||"")).toLowerCase().includes(query));
    status.textContent=matches.length+" destinations";
    results.replaceChildren(...matches.map(e=>el("a",{href:e.href,onclick:event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();dialog.close();openRoute(e.href);
    }}, el("span",{},e.title),el("small",{},e.detail))));
  }
  search.addEventListener("input",render);
  dialog.append(el("header",{},el("h2",{id:"directory-title"},"Portfolio index"),
    el("button",{type:"button",onclick:()=>dialog.close(),"aria-label":"Close index"},"Close")),search,map,status,results);
  return {dialog,open(){if(dialog.open)return;search.value="";map.open=false;render();dialog.showModal();search.focus();}};
}
