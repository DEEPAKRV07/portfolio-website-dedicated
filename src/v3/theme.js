// One palette for DOM tokens, procedural materials and directed signals.
export const THEME = Object.freeze({
  background: '#030705', panel: '#09110c', ink: '#eff4ed', muted: '#acb9ac',
  line: '#294735', emerald: '#79d993', mint: '#aceda8', cyan: '#9dcebf',
  metal: '#57685b', dark: '#13221b', connection: '#609571',
});
export function applyTheme() {
  for (const [name, value] of Object.entries(THEME)) document.documentElement.style.setProperty(`--${name}`, value);
  document.documentElement.style.setProperty('--green', THEME.mint);
}
