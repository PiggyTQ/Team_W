const projectId=value=>typeof value==='string'&&/^[a-z][a-z0-9-]{0,79}$/.test(value);
const validVersion=value=>Number.isSafeInteger(value)&&value>0;
const projectViews=['overview','reading','practice','outcome'];

export function projectTutorRef(id,version,view,position){
  if(!projectId(id)||!validVersion(version)||!projectViews.includes(view))throw new TypeError('Invalid project position');
  if(view==='reading'&&!validVersion(position)
    ||view==='practice'&&position!==undefined&&!['scope','evidence','decision','delivery'].includes(position)&&!/^handoff-[1-9]\d*$/.test(position)
    ||!['reading','practice'].includes(view)&&position!==undefined)throw new TypeError('Invalid project position');
  return {kind:'project',id,part:['v'+version,view,position].filter(v=>v!==undefined).join(':')};
}

export function projectPosition(ref){
  if(ref?.kind!=='project'||!projectId(ref.id)||typeof ref.part!=='string')return null;
  const [,number,view,position]=/^v([1-9]\d*):(overview|reading|practice|outcome)(?::([a-z0-9-]+))?$/.exec(ref.part)||[];
  if(!number)return null;
  const version=Number(number),pagePosition=view==='reading'?Number(position):position;
  try{
    if(projectTutorRef(ref.id,version,view,pagePosition).part!==ref.part)return null;
    return {version,view,position:pagePosition};
  }catch{return null;}
}

export function learningResourceRef(resource){
  if(!projectId(resource?.id)||!validVersion(resource.version))throw new TypeError('Invalid learning resource');
  return {kind:'resource',id:resource.id,part:'v'+resource.version};
}

// Each ref fits the existing 160-character id limit; the whole displayed set
// stays representable in the workspace's twelve-source discussion contract.
export function projectCatalogRefs(courses){
  const seen=new Set(),groups=[];
  for(const course of courses){
    if(!course||course.withdrawn||(course.status!=='published'&&!(course.status==='local_trial'&&course.deliveryReady))
      ||!projectId(course.id)||!validVersion(course.content_version)||seen.has(course.id))continue;
    seen.add(course.id);
    const member=course.id+'_'+course.content_version;
    const last=groups.length-1;
    if(last<0||groups[last].length+member.length+1>160)groups.push(member);
    else groups[last]+=':'+member;
  }
  if(groups.length>12)throw new TypeError('Project set exceeds the source limit');
  return groups.map(id=>({kind:'project-list',id,part:'catalog'}));
}

export function projectCatalogMembers(ref){
  if(ref?.kind!=='project-list'||ref.part!=='catalog'||typeof ref.id!=='string'||ref.id.length>160)return null;
  const entries=[];
  for(const member of ref.id.split(':')){
    const [,id,number]=/^([a-z][a-z0-9-]{0,79})_([1-9]\d*)$/.exec(member)||[];
    if(!id||!validVersion(Number(number))||entries.some(row=>row.id===id))return null;
    entries.push({id,version:Number(number)});
  }
  return entries;
}
