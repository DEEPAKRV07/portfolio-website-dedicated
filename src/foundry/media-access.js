export async function signMedia(store, url) {
  const prefix = store.url + "/storage/v1/object/authenticated/foundry-assets/";
  if (!store.remoteConfigured || !url.startsWith(prefix)) return url;
  const path = url.slice(prefix.length);
  if (!/^[\w-]+\/[\w.-]+$/.test(path)) throw Error("Invalid stored media path.");
  if (store.authenticated) await store.requireOwner();
  const response = await store.request("/storage/v1/object/sign/foundry-assets/" + path, { method:"POST", body:{ expiresIn:3600 } });
  if (!response?.signedURL?.startsWith("/object/sign/foundry-assets/")) throw Error("The media is unavailable.");
  return store.url + "/storage/v1" + response.signedURL;
}

