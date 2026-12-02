import { element as el } from "./dom.js";

export function portfolioConsole(data, { route, diagnostics }, history) {
  const commands=["help","whoami","projects","inspect sightmate","skills","experience","education","architecture","repositories","diagnostics","performance","reset","contact","resume","clear"];
  const output=el("pre",{role:"log","aria-live":"polite"},"Type help for commands.");
  const field=el("input",{type:"text",autocomplete:"off",spellcheck:"false","aria-label":"Portfolio command",list:"command-options",placeholder:"help"});
  const list=el("datalist",{id:"command-options"},...commands.map(value=>el("option",{value})));
  let cursor=history.length;
  function say(text){output.textContent=(output.textContent+"\n"+text).split("\n").slice(-45).join("\n");output.scrollTop=output.scrollHeight;}
  function submit(raw) {
    const entry=raw.trim(), command=entry.toLowerCase();
    if(!entry)return;
    history.push(entry);if(history.length>60)history.shift();cursor=history.length;field.value="";
    if(command==="clear"||command==="reset"){output.textContent=command==="reset"?"Console reset.":"";
      if(command==="reset"){history.length=0;cursor=0;}return;}
    say("› "+entry);
    if(command==="help") return say(commands.join("  ·  "));
    if(command==="whoami")return say(data.profile.title+" — "+data.profile.subtitle);
    if(command==="projects")return say(data.records.filter(r=>r.type==="project").map(r=>r.slug+"   "+r.title).join("\n"));
    if(command==="repositories")return say(data.records.filter(r=>r.type==="project").flatMap(r=>(r.links||[]).filter(l=>/^https:\/\/github\.com\/[^/]+\/[^/]+\/?$/i.test(l.url)).map(l=>r.title+"   "+l.url)).join("\n")||"No public repositories listed.");
    if(command==="diagnostics"||command==="performance")return say(diagnostics());
    if(command==="architecture"||command.startsWith("architecture ")){
      const query=command.slice(12).trim();
      const titles=new Map(data.records.map(r=>[r.id,r.title]));
      const items=data.relationships.map(e=>titles.get(e.source)+" → "+titles.get(e.target));
      return say(items.filter(item=>item.toLowerCase().includes(query)).slice(0,30).join("\n")||"No matching relationships.");
    }
    if(command.startsWith("inspect ")){
      const key=command.slice(8).trim(),r=data.records.find(r=>r.type==="project"&&[r.id,r.slug,r.title.toLowerCase()].includes(key));
      if(r)route("#/projects/"+r.slug+"/screen");else say("Unknown project. Use projects to see the published names.");return;
    }
    const routes={skills:"skills",experience:"archive/experience",education:"archive/education",contact:"contact",resume:"resume"};
    if(Object.hasOwn(routes,command)){route("#/"+routes[command]);return;}
    if(command==="ping"){say("pong · local loopback");return;}
    say("Unknown command. Type help.");
  }
  field.addEventListener("keydown",e=>{
    if(e.key==="Tab"&&field.value){const matches=commands.filter(c=>c.startsWith(field.value.toLowerCase()));if(matches.length===1&&matches[0]!==field.value){e.preventDefault();field.value=matches[0];}}
    if(["ArrowUp","ArrowDown"].includes(e.key)){e.preventDefault();cursor=Math.max(0,Math.min(history.length,cursor+(e.key==="ArrowUp"?-1:1)));field.value=history[cursor]??"";}
  });
  return el("section",{class:"developer-console","aria-label":"Portfolio console"},el("h3",{},"Portfolio console"),output,
    el("form",{onsubmit:e=>{e.preventDefault();submit(field.value);}},field,list,el("button",{type:"submit"},"Run command")));
}
