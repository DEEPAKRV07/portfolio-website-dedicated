import { element as el } from "./dom.js";
import { archiveBays, archiveCollections } from "./layout.js";

export function archiveEditor(layout, world, commit) {
  const panel = el("details", { class:"archive-editor" }, el("summary", {}, "Manage terrace archives"));
  const entries = layout.archives ?? [];
  const status = el("p", { role:"status" });
  const free = archiveBays.findIndex((_, index) => !entries.some(e => e.bay === index));
  function save(change) {
    const next = structuredClone(layout);
    next.archives ??= [];
    try { change(next); commit(next); }
    catch (error) { status.textContent = error.message; }
  }
  function button(text, handler, disabled = false) {
    const b = el("button", { type:"button", class:"studio-button", disabled }, text);
    b.addEventListener("click", handler);
    return b;
  }
  function add(copy) {
    save(next => {
      const bay = archiveBays[free];
      next.archives.push({ id:"archive-"+crypto.randomUUID(), title:copy ? (copy.title.slice(0,49)+" copy") : "Terrace archive",
        collection:copy?.collection ?? "experience", bay:free, approach:bay.approach, visible:true });
    });
  }
  panel.append(el("p", {}, "Each terrace bay supports a desk, a dock and an aisle connection. Choose which portfolio collection appears on its monitor."),
    button("Add archive station", () => add(null), free < 0));
  entries.forEach((entry, i) => {
    const name = el("input", { value:entry.title, maxlength:55, required:true });
    const collection = el("select", {}, ...archiveCollections.map(type => el("option", {value:type,selected:type===entry.collection},type)));
    const aisle = el("select", {}, ...world.waypoints.filter(p => !p.id.startsWith("archive-")).map(p => el("option", {value:p.id,selected:p.id===entry.approach},p.id)));
    const visible = el("input",{type:"checkbox"}); visible.checked=entry.visible;
    const apply = () => save(next => {
      Object.assign(next.archives[i], { title:name.value.trim(), collection:collection.value, visible:visible.checked, approach:aisle.value });
      if (next.stations?.[entry.id]) next.stations[entry.id].title = name.value.trim();
    });
    const remove = () => save(next => {
      next.archives.splice(i,1);
      for (const key of ["stations","waypoints","exhibits"]) if (next[key]) delete next[key][entry.id];
      if (next.paths) delete next.paths["aisle-"+entry.id];
    });
    const move = offset => save(next => {
      next.archives.splice(i+offset,0,next.archives.splice(i,1)[0]);
    });
    const deletion = el("details", {}, el("summary", {}, "Remove station"), el("p", {},
      "Remove this desk, dock, walkway and its exhibit assignment from the draft. The portfolio records stay in their collection."),
      button("Confirm removal", remove));
    panel.append(el("fieldset", {}, el("legend", {}, archiveBays[entry.bay].name),
      el("label", {}, "Archive title", name), el("label", {}, "Content collection", collection),
      el("label", {}, "Connect dock to junction", aisle), el("label", {}, visible, " Show in workshop"),
      button("Save archive", apply), button("Duplicate archive", () => add(entry), free<0),
      button("Move earlier", () => move(-1), i===0), button("Move later", () => move(1), i===entries.length-1), deletion));
  });
  panel.append(status);
  return panel;
}
