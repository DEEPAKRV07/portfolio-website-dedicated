import { createFoundryData } from "./data.js";
import { archiveEditor } from "./archive-editor.js";
import { element as el } from "./dom.js";

function planCanvas(world, selected) {
  const canvas = el("canvas", { width: 800, height: 600, role: "img", "aria-label": "Workshop floor plan with highlighted station and rover paths" });
  const ctx = canvas.getContext("2d");
  const [left,right,rear,front] = world.floorBounds ?? [-12,12,-9,9];
  const scale = Math.min(760/(right-left),560/(front-rear));
  ctx.translate(20,20);ctx.scale(scale,scale);ctx.translate(-left,-rear);
  ctx.fillStyle = "#e6dfd1";
  ctx.fillRect(left,rear,right-left,front-rear);
  const byId = new Map(world.waypoints.map(p => [p.id, p]));
  for (const path of world.walkways) {
    const a = byId.get(path.from), b = byId.get(path.to);
    ctx.lineWidth = path.enabled ? 0.10 : 0.04;
    ctx.strokeStyle = path.enabled ? "#a1562f" : "#a5a29c";
    ctx.beginPath(); ctx.moveTo(a.x, a.z); ctx.lineTo(b.x, b.z); ctx.stroke();
  }
  for (const place of world.places) {
    const [left,right,rear,front] = place.bounds;
    ctx.fillStyle = place.id === selected ? "#3457ac" : "#304551";
    ctx.fillRect(left, rear, right-left, front-rear);
    ctx.fillStyle = "#faf9f6";
    ctx.font = ".43px sans-serif";
    ctx.fillText(place.title, left + .12, (rear+front)/2 + .15, right-left-.24);
  }
  for (const point of world.waypoints) {
    ctx.beginPath(); ctx.arc(point.x, point.z, .15, 0, Math.PI*2); ctx.fillStyle = "#583723"; ctx.fill();
  }
  return canvas;
}
function numberField(label, name, value) {
  return el("label", {}, label, el("input", { type:"number", step:"0.05", name, required:true, value }));
}

export function renderWorkshopEditor(host, snapshot, onChange, store) {
  let layout = structuredClone(snapshot.settings?.workshop ?? {});
  let selected = "overview", selectedPath;
  function render() {
    const world = createFoundryData({ ...snapshot, settings: { ...snapshot.settings, workshop: layout } }, { draft: true });
    const place = world.places.find(p => p.id === selected) ?? world.places[0];
    const dock = world.docks.find(d => d.placeId === place.id);
    const point = world.waypoints.find(p => p.id === dock.waypointId);
    selectedPath ??= world.walkways[0].id;
    const station = el("select", { "aria-label":"Station to edit" }, ...world.places.map(p => el("option", { value:p.id, selected:p.id === place.id }, p.title)));
    station.addEventListener("change", () => { selected = station.value; render(); });
    const path = el("select", { "aria-label":"Walkway to edit" }, ...world.walkways.map(p => el("option", { value:p.id, selected:p.id === selectedPath }, p.from + " → " + p.to)));
    const enabled = el("input", { type:"checkbox", name:"enabled" });
    enabled.checked = world.walkways.find(p => p.id === selectedPath).enabled;
    path.addEventListener("change", () => { selectedPath = path.value; enabled.checked = world.walkways.find(p => p.id === selectedPath).enabled; });
    const feedback = el("p", { role:"status" });
    const form = el("form", { class:"workshop-layout-form" },
      el("label", {}, "Destination", station),
      el("label", {}, "Station name", el("input", { name:"title", required:true, maxlength:55, value:place.title })),
      numberField("Station X", "x", place.position[0]), numberField("Station Z", "z", place.position[2]),
      numberField("Dock X", "dx", point.x), numberField("Dock Z", "dz", point.z),
      el("label", {}, "Walkway", path), el("label", {}, enabled, " Open for travel"),
      el("button", { type:"submit", class:"studio-button studio-primary" }, "Apply layout"), feedback);
    form.addEventListener("submit", event => {
      event.preventDefault();
      const values = new FormData(form);
      const next = structuredClone(layout);
      (next.stations ??= {})[place.id] = { title: values.get("title"), x:Number(values.get("x")), z:Number(values.get("z")) };
      (next.waypoints ??= {})[point.id] = { x:Number(values.get("dx")), z:Number(values.get("dz")) };
      (next.paths ??= {})[selectedPath] = enabled.checked;
      try {
        createFoundryData({ ...snapshot, settings:{ ...snapshot.settings, workshop:next } }, { draft:true });
        layout = next;
        onChange(next);
        render();
        host.querySelector('[role="status"]').textContent = "Layout applied to the draft.";
      } catch (error) { feedback.textContent = error.message; }
    });
    if (["workstation","archive"].includes(place.kind)) {
      const existing = layout.exhibits?.[place.id];
      const file = el("input", { type:"file", accept:".glb,model/gltf-binary", "aria-label":"Station exhibit GLB" });
      const size = numberField("Exhibit size in metres","size", existing?.size ?? .5);
      size.querySelector("input").min = ".12"; size.querySelector("input").max = ".8"; size.querySelector("input").step = ".01";
      const yaw = numberField("Rotation in degrees","yaw",Math.round((existing?.yaw??0)*180/Math.PI));
      const message = el("p",{ role:"status" }, existing ? existing.name : "This station uses its built-in furnishings.");
      const clips = el("select",{ "aria-label":"Exhibit animation" },el("option",{ value:"" },"Still"));
      let candidate = existing, revision = 0;
      function showClips() {
        clips.replaceChildren(el("option",{ value:"" },"Still"));
        for(const name of candidate?.clips??[]) clips.append(el("option",{ value:name,selected:name===candidate.clip },name));
      }
      showClips();
      const apply=el("button",{ type:"button",class:"studio-button",disabled:!candidate },"Save exhibit");
      file.addEventListener("change", async () => {
        const token = ++revision, source=file.files[0];
        if(!source) return;
        apply.disabled=true;
        try {
          if(source.size>20971520 || !/\.glb$/i.test(source.name)) throw Error("Choose a GLB under 20 MB.");
          const { parseExhibit, releaseModel }=await import("./glb.js");
          const { info, model, bounds, clips:animations }=await parseExhibit(await source.arrayBuffer());
          const clipNames=animations.map(c=>c.name).filter(Boolean);
          const dimensions = bounds.max.clone().sub(bounds.min).toArray().map(v=>Number(v.toPrecision(4)));
          releaseModel(model);
          if(!file.isConnected || revision!==token) return;
          candidate={ file:source, name:source.name, phone:info.phone, clips:clipNames, dimensions };
          showClips(); message.textContent = dimensions.join(" × ")+" model units · "+info.triangles+(info.triangles===1?" triangle · ":" triangles · ")+(info.phone?"desktop and phone":"desktop exhibit, built-in phone display");
          apply.disabled=false;
        } catch(error) { if(token===revision) { candidate=existing; showClips(); message.textContent=error.message; apply.disabled=!candidate; } }
      });
      apply.addEventListener("click", async () => {
        if(!candidate) return;
        apply.disabled=true;
        try {
          const scale=Number(size.querySelector("input").value), degrees=Number(yaw.querySelector("input").value);
          if(!Number.isFinite(scale)||scale<.12||scale>.8||!Number.isFinite(degrees)||Math.abs(degrees)>180) throw Error("Use a size of 0.12–0.80 m and a rotation between −180 and 180 degrees.");
          const { file:source,...entry }=candidate;
          const url=source ? await store.uploadExhibit(source) : entry.url;
          if(!apply.isConnected) return;
          const next=structuredClone(layout);
          (next.exhibits??={})[place.id]={ ...entry,url,size:scale,yaw:degrees*Math.PI/180,clip:clips.value };
          createFoundryData({ ...snapshot, settings:{ ...snapshot.settings, workshop:next } },{draft:true});
          layout=next; onChange(next); render();
        } catch(error) { message.textContent=error.message; apply.disabled=false; }
      });
      const remove = el("button",{ type:"button",class:"studio-button",disabled:!existing },"Remove exhibit");
      remove.addEventListener("click",() => { delete layout.exhibits[place.id]; onChange(structuredClone(layout)); render(); });
      form.append(el("fieldset",{ class:"exhibit-settings" },el("legend",{},"Station exhibit"),file,size,yaw,clips,apply,remove,message));
    }
    const archives = archiveEditor(layout, world, next => {
      createFoundryData({ ...snapshot, settings:{ ...snapshot.settings, workshop:next } }, { draft:true });
      layout = next;
      if (!next.archives?.some(item => item.id === selected) && selected.startsWith("archive-")) selected = "overview";
      selectedPath = null;
      onChange(next); render();
      host.querySelector(".archive-editor").open = true;
    });
    host.replaceChildren(el("div", { class:"studio-page-heading" }, el("h1", {}, "Workshop layout")),
      el("div", { class:"workshop-layout-grid" }, planCanvas(world,place.id), form), archives);
  }
  render();
}
