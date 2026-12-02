import fs from 'node:fs';
import vm from 'node:vm';
import { unzipSync } from 'fflate';

// Read the owner's supplied source without executing its application or DOM code.
const archive = process.argv[2];
if (!archive) throw new Error('Pass the path to RVD-COREWORLD-v3-complete.zip');
const files = unzipSync(fs.readFileSync(archive));
function read(name) {
  const entry = Object.entries(files).find(([path]) => path.split('/').at(-1) === name);
  if (!entry) throw new Error('Missing source ' + name);
  return new TextDecoder().decode(entry[1]);
}
const source = read('app.js');
const context = vm.createContext({ parts: [], Math });
vm.runInContext(read('resume-data.js'), context);
vm.runInContext(source.slice(source.indexOf('const base='), source.indexOf('const byId='))
  .replace('const modules=', 'let modules='), context);
vm.runInContext(`
  const gold = '#f1c980';
  for (const name of ['box','bevelBox','cyl','ball','beam','ring'])
    globalThis[name] = (...args) => parts.push({shape:name,args});
`, context);
const frames = source.slice(source.indexOf('const mat='), source.indexOf('// Layered PCB'));
const board = source.slice(source.indexOf('// Layered PCB'), source.indexOf('// Each district'));
const stations = source.slice(source.indexOf('// Each district'), source.indexOf('for(let e of eggs)'));
const landmarks = source.slice(source.indexOf('// Tall, recognizable'), source.indexOf('const staticData'));
vm.runInContext(frames, context);
const modules = vm.runInContext('structuredModules = modules.filter(q => q.id !== "lab").map(q => ({id:q.id,x:q.x,z:q.z,color:q.c,title:q.n}))', context);
vm.runInContext(board, context);
const assemblies = { board: context.parts };
for (const module of modules) {
  context.parts = [];
  vm.runInContext(`modules = [{id:${JSON.stringify(module.id)},x:0,z:0,c:${JSON.stringify(module.color)}}]`, context);
  vm.runInContext(stations + landmarks, context);
  assemblies[module.id] = context.parts;
}
const design = { source: 'Owner-supplied RVD-COREWORLD-v3-complete.zip', scale: 0.2, modules, assemblies };
fs.mkdirSync('UnityProject/Assets/CoreWorld/Design', { recursive: true });
fs.writeFileSync('UnityProject/Assets/CoreWorld/Design/coreworld-reference.json', JSON.stringify(design));
console.log('Captured', modules.length, 'modules and', Object.values(assemblies).reduce((n,p)=>n+p.length,0), 'parts.');
