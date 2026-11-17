import { createFoundryData } from "./data.js";
import { mountFoundry } from "./app.js";
import { createSeed } from "../content/data.js";
import { ContentStore } from "../content/store.js";
import { signMedia } from "./media-access.js";

async function start() {
  // Carry older section bookmarks into the single workshop entry.
  const base = import.meta.env.BASE_URL;
  const incoming = location.pathname.slice(base.length).replace(/^\/+|\/+$/g, "");
  const aliases = { home:"overview", about:"about", skills:"skills", projects:"projects",
    experience:"archive/experience", education:"archive/education", contact:"contact", resume:"resume" };
  const hash = location.hash.slice(2);
  if (incoming === "admin" || hash === "admin") history.replaceState(null,"",base+"?studio");
  else if (Object.hasOwn(aliases,incoming) || incoming === "legacy.html")
    history.replaceState(null,"",base+location.search+"#/"+(aliases[incoming] || "overview"));
  else if (Object.hasOwn(aliases,hash) && aliases[hash] !== hash)
    history.replaceState(null,"",location.pathname+location.search+"#/"+aliases[hash]);
  const host = document.querySelector("#foundry");
  host.textContent = "Loading the published portfolio…";
  const params = new URLSearchParams(location.search);
  const studio = params.has("studio");
  const store = studio ? new (await import("./owner.js")).FoundryStore() : new ContentStore();
  const published = await store.init(createSeed());
  const resolveHosted = url => signMedia(store, url);
  if (studio) {
    const [{ mountStudio }, { renderWorkshopEditor }] = await Promise.all([
      import("../content/studio.js"), import("./layout-editor.js"),
    ]);
    let unmount, draftWorld;
    async function showStudio() {
      draftWorld?.dispose();
      draftWorld = null;
      host.className = "foundry-studio";
      for (const key of ["render","navigation","destination"]) delete host.dataset[key];
      host.replaceChildren();
      document.title = "Content Studio · " + (store.getPublished()?.profile?.name || "Deepak R V");
      unmount = await mountStudio(host, {
        store, snapshot:store.getPublished(), resolveHosted, renderWorkshopEditor,
        onPreview: () => {
          const data = createFoundryData(store.getDraft(), { draft:true });
          unmount?.();
          host.className = "";
          history.replaceState(null,"","#/overview");
          draftWorld = mountFoundry(data, { draftPreview:true, resolveHosted, onExitDraft:showStudio });
        },
        onExit: () => location.assign("./foundry.html#/overview"),
      });
    }
    await showStudio();
    return;
  }
  const draftPreview = import.meta.env.DEV && !store.remoteConfigured && params.get("preview") === "draft";
  const snapshot = draftPreview ? store.getDraft() : published;
  let data;
  try { data = createFoundryData(snapshot, { draft:draftPreview }); }
  catch (error) {
    if (!snapshot.settings?.workshop) throw error;
    // Keep published records readable if a remote layout came from an incompatible editor.
    data = createFoundryData({ ...snapshot, settings:{} }, { draft:draftPreview });
    console.warn("Loaded the standard workshop layout.", error.message);
  }
  mountFoundry(data, {
    draftPreview, resolveHosted,
    editorHref: import.meta.env.DEV || store.remoteConfigured ? "./foundry.html?studio" : null,
  });
}

start().catch(error => {
  document.querySelector("#foundry").textContent = "The portfolio could not be loaded. " + error.message;
});
