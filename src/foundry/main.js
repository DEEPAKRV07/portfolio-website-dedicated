import { createFoundryData } from "./data.js";
import { mountFoundry } from "./app.js";
import { createSeed } from "../v3/data.js";
import { ContentStore } from "../v3/store.js";
import { signMedia } from "./media-access.js";

async function start() {
  const host = document.querySelector("#foundry");
  host.textContent = "Loading the published portfolio…";
  const params = new URLSearchParams(location.search);
  const studio = params.has("studio");
  const store = studio ? new (await import("./owner.js")).FoundryStore() : new ContentStore();
  const published = await store.init(createSeed());
  const resolveHosted = url => signMedia(store, url);
  if (studio) {
    const [{ mountStudio }, { renderWorkshopEditor }] = await Promise.all([
      import("../v3/studio.js"), import("./layout-editor.js"),
    ]);
    let unmount, draftWorld;
    async function showStudio() {
      draftWorld?.dispose();
      draftWorld = null;
      host.className = "foundry-studio";
      for (const key of ["render","navigation","destination"]) delete host.dataset[key];
      host.replaceChildren();
      document.title = "Foundry Studio · Deepak R V";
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
  mountFoundry(createFoundryData(snapshot, { draft:draftPreview }), {
    draftPreview, resolveHosted,
    editorHref: import.meta.env.DEV || store.remoteConfigured ? "./foundry.html?studio" : null,
  });
}

start().catch(error => {
  document.querySelector("#foundry").textContent = "The portfolio could not be loaded. " + error.message;
});
