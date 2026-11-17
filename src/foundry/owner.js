import { saveLocalMedia } from "../content/localMedia.js";
import { ContentStore } from "../content/store.js";
import { migrateSnapshot, publishedSnapshot, MAX_MEDIA_BYTES, MEDIA_MIMES } from "../content/schema.js";
import { createFoundryData } from "./data.js";
import { element as el } from "./dom.js";

function authenticatorCode(enrollment) {
  return new Promise((resolve, reject) => {
    const input = el("input", { type:"text", inputmode:"numeric", autocomplete:"one-time-code", required:true, pattern:"[0-9]{6}", maxlength:6 });
    const cancel = el("button", { type:"button", class:"studio-button" }, "Cancel");
    const form = el("form", {}, el("h2", {}, enrollment ? "Set up your authenticator" : "Verify your authenticator"),
      enrollment ? el("p", {}, "Enter this setup key in your authenticator app: ", el("code", {}, enrollment.secret)) : null,
      el("label", {}, "Six-digit verification code", input), el("button", { type:"submit", class:"studio-button studio-primary" }, "Verify"), cancel);
    const dialog = el("dialog", { class:"studio-dialog", "aria-label":"Owner verification" },form);
    const stop = () => { dialog.remove(); reject(Error("Verification cancelled.")); };
    form.addEventListener("submit", event => { event.preventDefault(); const code=input.value; dialog.remove(); resolve(code); });
    cancel.addEventListener("click", stop);
    dialog.addEventListener("cancel", event => { event.preventDefault(); stop(); });
    document.body.append(dialog); dialog.showModal(); input.focus();
  });
}

export class FoundryStore extends ContentStore {
  async signIn(email, password) {
    const version = await this.request("/rest/v1/rpc/foundry_policy_version", { method:"POST", body:{}, anonymous:true });
    if (version !== 1) throw Error("Apply the portfolio database migration before signing in.");
    return super.signIn(email, password);
  }

  async prepareOwnerSession(user) {
    let factor = user.factors?.find(f => f.factor_type === "totp" && f.status === "verified");
    if (!factor) factor = await this.request("/auth/v1/factors", { method:"POST", body:{ factor_type:"totp", friendly_name:"RVD Portfolio " + new Date().toISOString() } });
    if (!factor?.id) throw Error("The authenticator factor is unavailable.");
    const path = "/auth/v1/factors/" + encodeURIComponent(factor.id);
    const code = await authenticatorCode(factor.totp);
    const challenge = await this.request(path + "/challenge", { method:"POST", body:{} });
    const next = await this.request(path + "/verify", { method:"POST", body:{ code, challenge_id:challenge.id } });
    if (!next?.access_token) throw Error("Authenticator verification failed.");
    this.session = { ...next, expires_at:next.expires_at ?? Math.floor(Date.now()/1000) + next.expires_in };
  }

  async loadOwnerDraft() {
    const rows = await this.request("/rest/v1/portfolio_drafts?id=eq.portfolio&select=snapshot,revision", { owner:true });
    this.baseRevision = rows[0]?.revision ?? 0;
    if (rows[0]?.snapshot) this.draft = migrateSnapshot(rows[0].snapshot);
  }

  validate(snapshot) {
    const document = super.validate(snapshot);
    if (document.settings?.workshop) createFoundryData(document, { draft:true });
    return document;
  }

  async writeCloud(snapshot, publish) {
    await this.requireOwner();
    const document = this.validate(snapshot);
    const revision = await this.request("/rest/v1/rpc/write_foundry", { method:"POST", owner:true,
      body:{ document, expected_revision:this.baseRevision, publish } });
    if (!Number.isSafeInteger(revision)) throw Error("The content service returned an invalid revision.");
    this.baseRevision = revision;
    this.draft = document;
    if (publish) this.published = publishedSnapshot(document);
    return structuredClone(publish ? this.published : this.draft);
  }
  saveDraft(snapshot) { return this.remoteConfigured ? this.writeCloud(snapshot,false) : super.saveDraft(snapshot); }
  publish(snapshot) { return this.remoteConfigured ? this.writeCloud(snapshot,true) : super.publish(snapshot); }

  async uploadExhibit(file) {
    const { inspectGlb } = await import("./glb.js");
    if (!(file.size > 0 && file.size <= MAX_MEDIA_BYTES)) throw Error("Choose a GLB under 20 MB.");
    if (!this.getCapabilities().canUpload) throw Error("An owner session is required.");
    inspectGlb(await file.arrayBuffer());
    const id = crypto.randomUUID();
    if (!this.remoteConfigured) return saveLocalMedia(id,file);
    await this.requireOwner();
    const path = "foundry-assets/" + this.user.id + "/" + id + ".glb";
    await this.request("/storage/v1/object/" + path, { method:"POST",owner:true,raw:true,body:file,headers:{ "Content-Type":"model/gltf-binary","x-upsert":"false" } });
    return this.url + "/storage/v1/object/authenticated/" + path;
  }

  async uploadMedia(file) {
    if (!this.remoteConfigured) return super.uploadMedia(file);
    await this.requireOwner();
    if (!MEDIA_MIMES.includes(file?.type) || !(file.size > 0 && file.size <= MAX_MEDIA_BYTES)) throw Error("Choose a supported image, video or PDF under 20 MB.");
    const id = crypto.randomUUID();
    const name = file.name.replace(/[^a-zA-Z0-9._-]/g,"-").slice(-100);
    const path = "foundry-assets/" + this.user.id + "/" + id + "-" + name;
    await this.request("/storage/v1/object/" + path, { method:"POST", owner:true, raw:true, body:file, headers:{ "Content-Type":file.type, "x-upsert":"false" } });
    const type = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "document";
    return { id, type, url:this.url+"/storage/v1/object/authenticated/"+path, name, alt:"", caption:"", order:0 };
  }
}
