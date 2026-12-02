import layout from './coreworld-layout.json' with { type: 'json' };

// The supplied CoreWorld grid is the single default for runtime and native authoring.
const definitions = {
  about: {id:'overview',title:'Profile',kind:'arrival',route:'#/overview',action:'overview',recordIds:['profile']},
  secret: {id:'kaatchi',title:'Web projects',recordIds:['kaatchi','forcrux']},
  experience: {id:'experience',title:'Experience',kind:'archive',collection:'experience',route:'#/archive/experience',action:'openSection'},
  education: {id:'education',title:'Education',kind:'archive',collection:'education',route:'#/archive/education',action:'openSection'},
  skills: {id:'skills',title:'Skills',kind:'developer',collection:'skill',route:'#/skills',action:'openDeveloper'},
  workspace: {id:'developer',title:'Workspace',kind:'developer',route:'#/developer',action:'openDeveloper'},
  contact: {id:'contact',title:'Contact',kind:'arrival',collection:'contact',route:'#/contact',action:'overview'},
};
export function createSpatialLayout(records) {
  const byId=new Map(records.map(record=>[record.id,record]));
  // Keep one shared portfolio station per section. Individual project records
  // are selected on that station's monitor; they do not each consume a bay.
  const places=layout.modules.filter(module=>definitions[module.id]).map(module=>{
    const definition=definitions[module.id];
    const recordIds=(definition.collection ? records.filter(r=>r.type===definition.collection).map(r=>r.id) : definition.recordIds ?? []).filter(id=>byId.has(id));
    const x=module.x*layout.scale,z=module.z*layout.scale;
    return {kind:'workstation',action:'openProject',style:'ceramic',...definition,
      coreModule:module.id,color:module.color,yaw:0,position:[x,0,z],bounds:[x-1.9,x+1.9,z-1.6,z+1.6],
      route:definition.route ?? '#/projects/'+(byId.get(recordIds[0])?.slug ?? ''),
      recordIds,recordId:recordIds[0],dockId:definition.id,eyebrow:definition.title.toUpperCase()};
  });
  // New records automatically enter the reusable Web projects station.
  const assigned=new Set(places.flatMap(p=>p.recordIds));
  places.find(p=>p.id==='kaatchi').recordIds.push(...records.filter(r=>r.type==='project'&&!assigned.has(r.id)).map(r=>r.id));
  places.sort((a,b)=>(a.id==='overview'?-1:b.id==='overview'?1:0));
  const waypoints=[],walkways=[],docks=[];
  const columns=[-8.2,-5.4,-2.8,0,2.8,5.4,8.2],rows=[-8,-3.5,1.1,5.7,10.3];
  for(let row=0;row<rows.length;row++) {
    for(let column=0;column<columns.length;column++) {
      const id=`junction-${row}-${column}`;
      waypoints.push({id,x:columns[column],z:rows[row]});
      if(column) walkways.push({id:`cross-${row}-${column}`,from:`junction-${row}-${column-1}`,to:id,width:1.2,enabled:true});
      if(row && [0,2,4,6].includes(column)) walkways.push({id:`bus-${row}-${column}`,from:`junction-${row-1}-${column}`,to:id,width:1.2,enabled:true});
    }
  }
  for(const place of places) {
    const row=Math.round((place.position[2]/layout.scale+28)/23)+1;
    const column=columns.indexOf(place.position[0]);
    docks.push({id:place.id,placeId:place.id,waypointId:`junction-${row}-${column}`,yaw:Math.PI});
  }
  return {places,waypoints,walkways,docks,floorBounds:[-9.7,9.7,-9.7,11.7],
    projectStations:places.filter(p=>p.kind==='workstation'),coreworld:true};
}
