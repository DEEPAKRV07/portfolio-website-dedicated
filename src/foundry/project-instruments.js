import { element as el } from "./dom.js";

function range(label, min, max, value, update) {
  return el("label",{},label,el("input",{type:"range",min,max,value,"aria-label":label,oninput:e=>update(Number(e.target.value))}));
}
function instrument(name, note) {
  const shell=el("details",{class:"project-instrument"},el("summary",{},name));
  const controls=el("div",{class:"instrument-controls"});
  const status=el("output",{"aria-live":"polite"});
  shell.append(el("p",{},note),controls,status);
  return {shell,controls,status};
}
function drawing(shell, label) {
  const canvas=el("canvas",{width:640,height:224,role:"img","aria-label":label});
  shell.insertBefore(canvas,shell.querySelector(".instrument-controls"));
  return canvas.getContext("2d");
}
function path(ctx, points, color, width=2) {
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function vision() {
  const {shell,controls,status}=instrument("Try the guidance simulator","Illustrative camera geometry. Move the obstacle to see which side offers more clearance.");
  const ctx=drawing(shell,"Simulated path with a movable obstacle, detection box and recommended direction.");
  function update(x) {
    const side=x<50?"right":"left", obstacle=188+x*2.65, target=side==="left"?220:425;
    status.textContent="Obstacle at "+x+"% of the field. Guide "+side+".";
    if(!ctx)return;
    ctx.fillStyle="#142632";ctx.fillRect(0,0,640,224);
    ctx.fillStyle="#315258";ctx.beginPath();ctx.moveTo(94,214);ctx.lineTo(260,24);ctx.lineTo(380,24);ctx.lineTo(552,214);ctx.closePath();ctx.fill();
    for(let y=47;y<208;y+=29)path(ctx,[[145,y],[490,y]],"#4b686a",1);
    path(ctx,[[320,210],[target,130],[309,41]],"#a0f0cf",5);
    ctx.fillStyle="#ce9172";ctx.fillRect(obstacle-13,98,26,46);ctx.strokeStyle="#ffe4a4";ctx.lineWidth=2;ctx.strokeRect(obstacle-22,87,44,65);
    ctx.fillStyle="#eaf4ed";ctx.font="13px monospace";ctx.fillText("OBSTACLE",obstacle-25,78);
  }
  controls.append(range("Obstacle position",0,100,40,update));update(40);return shell;
}
function football() {
  const {shell,controls,status}=instrument("Explore the tracking arena","Synthetic player positions illustrate tracking and camera compensation. Scrub the sequence to inspect a frame.");
  const ctx=drawing(shell,"Football pitch with two teams, ball and selectable tracking overlays.");
  let frame=30;const layers={IDs:true,Trails:true,Teams:true};
  function player(i,t){return [85+(i%4)*127+Math.sin(t*.022+i)*32,58+Math.floor(i/4)*83+Math.cos(t*.027+i)*24];}
  function draw(){
    status.textContent="Frame "+frame+" / 120 · 8 simulated tracks.";
    if(!ctx)return;
    ctx.fillStyle="#285349";ctx.fillRect(0,0,640,224);ctx.strokeStyle="#a3c6ac";ctx.lineWidth=2;ctx.strokeRect(20,12,600,200);
    path(ctx,[[320,12],[320,212]],"#a3c6ac");
    ctx.beginPath();ctx.arc(320,112,32,0,2*Math.PI);ctx.stroke();
    for(let i=0;i<8;i++){
      const color=layers.Teams?(i<4?"#94dcec":"#ffc48f"):"#e2e6df";const [x,y]=player(i,frame);
      if(layers.Trails)path(ctx,Array.from({length:14},(_,k)=>player(i,Math.max(0,frame-13+k))),color,2);
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,6,0,2*Math.PI);ctx.fill();
      if(layers.IDs){ctx.font="13px monospace";ctx.fillText("T"+(i+1),x+8,y-3);}
    }
    const [bx,by]=player(Math.floor(frame/31)%4,frame);ctx.fillStyle="#fff";ctx.fillRect(bx+9,by+5,5,5);
  }
  controls.append(range("Match frame",0,120,frame,v=>{frame=v;draw();}));
  for(const key of Object.keys(layers))controls.append(el("label",{},el("input",{type:"checkbox",checked:true,onchange:e=>{layers[key]=e.target.checked;draw();}}),key));
  draw();return shell;
}
function dataExchange() {
  const {shell,controls,status}=instrument("Run a sample data batch","Local demonstration using three synthetic records. Each step updates the batch you see.");
  const samples=[{name:"Sample A",site:true,region:true},{name:"Sample B",site:false,region:true},{name:"Sample C",site:true,region:false}];
  const stages=["Queued","Discovered","Enriched","Validated","Scored","Exported"];
  const output=el("ol",{});shell.append(output);let step=0;
  function draw(){
    output.replaceChildren(...samples.map(row=>el("li",{},row.name+(step>=2?(row.site?" · website field present":" · missing website"):"")+(step>=3?(row.region?" · region verified":" · region missing"):"")+(step>=4?" · score "+(Number(row.site)*60+Number(row.region)*40)+"/100":""))));
    status.textContent=stages[step]+" · "+samples.length+" records";next.disabled=step===5;
  }
  const next=el("button",{type:"button",onclick:()=>{step++;draw();}},"Process next stage");
  controls.append(next,el("button",{type:"button",onclick:()=>{step=0;draw();}},"Reset batch"));draw();return shell;
}
function forge(record) {
  const {shell,controls,status}=instrument("Inspect the compatibility study","Select an engineering stage to read its documented status.");
  for (const section of record.sections) {
    controls.append(el("button",{type:"button",onclick:()=>{status.textContent=section.content || (section.bullets||[]).join(" ");}},section.heading));
  }
  status.textContent=record.projectStatus || record.summary;
  return shell;
}
export function projectInstrument(record) {
  switch(record.id){
    case "sightmate":return vision();
    case "football":return football();
    case "google-maps":return dataExchange();
    case "punch-hero":return forge(record);
    default:return null;
  }
}
