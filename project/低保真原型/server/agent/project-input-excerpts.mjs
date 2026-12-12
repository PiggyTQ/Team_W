import {createHash} from 'node:crypto';

// Source fields and input groups used by the published teaching packs. Ignore
// new/unknown fields until their use in public prompts has been reviewed.
const fields=new Set(`id row_id record_id case_id event_id timestamp time date source service level request_id code host account
  species island bill_length_mm bill_depth_mm flipper_length_mm body_mass_g sex year collision_index police_force speed_limit
  number_of_vehicles number_of_casualties collision_severity key speed vehicles casualties severity instruction context input kind
  window_start window_seconds requests errors p95_ms health_http_status release schema group cpu version origin synthetic
  customer channel cents order amount amount_cents role action classification device minute user document fact value
  quantity owner network query path reload apiVersion partition critical status member api command email field required
  contractVersion submittedField registrationCount revision grain metric maxError ordered paid page pageSize capacity
  currentFilter supportedVersion business newRecords timezone`.split(/\s+/));
const groups=new Set(`orders payments customers versions documents questions rules observations events windows probes actions rows
  responses routes requests records batch previous history increment cases tests calls commands source target newRecords checks delta
  training train test values`.split(/\s+/));
const scalar=value=>typeof value==='string'?value.slice(0,120):
  typeof value==='number'||typeof value==='boolean'?value:undefined;

function record(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return scalar(value);
  const entries=Object.entries(value).filter(([key,val])=>fields.has(key)&&scalar(val)!==undefined);
  return entries.length?Object.fromEntries(entries.map(([key,val])=>[key,scalar(val)])):undefined;
}

function fixture(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return;
  const result={};
  for(const [key,val] of Object.entries(value)){
    if(groups.has(key)&&Array.isArray(val)){
      const rows=val.slice(0,2).map(record).filter(row=>row!==undefined);
      if(rows.length)result[key]=rows;
    }else if(fields.has(key)&&scalar(val)!==undefined)result[key]=scalar(val);
  }
  if(Object.keys(result).length)return result;
}

// Teaching CSV rows use single-line fields; skip a sample if its quoted row
// spans physical lines. Never turn an unparsed line into model context.
function csvRow(line){
  const cell=/(?:"((?:[^"]|"")*)"|([^",]*))(,|$)/y,values=[];
  for(;;){
    const match=cell.exec(line);
    if(!match)return null;
    values.push(match[1]===undefined?match[2]:match[1].replaceAll('""','"'));
    if(!match[3])return values;
  }
}

function decodeInput(course,asset,library){
  if(!library?.asset||asset.bytes>256*1024||!/^(?:application\/json|text\/(?:plain|csv))(?:;|$)/i.test(asset.mime))return;
  const row=library.asset(course.id,course.content_version,asset.id);
  if(!row||row.course_id!==course.id||row.version!==course.content_version||row.id!==asset.id||
    row.relative_path!==asset.relative_path||row.role!==asset.role||row.mime!==asset.mime||row.sha256!==asset.sha256||
    row.body?.byteLength!==asset.bytes)return;
  if(createHash('sha256').update(row.body).digest('hex')!==asset.sha256)return;
  return new TextDecoder('utf-8',{fatal:true}).decode(row.body);
}

function sample(file,text,handoff){
  if(file==='input/fixture.json'||handoff)return fixture(handoff?JSON.parse(text).payload:JSON.parse(text));
  if(file.endsWith('data_dictionary.md')){
    const introduction=text.trim().split(/\r?\n\s*\r?\n/).find(paragraph=>paragraph&&!paragraph.startsWith('#'));
    return introduction?.slice(0,340);
  }
  const lines=text.trim().split(/\r?\n/);
  if(file.endsWith('.jsonl'))return lines.slice(0,2).map(line=>record(JSON.parse(line))).filter(Boolean);
  const header=csvRow(lines[0]);
  if(!header)return;
  const rows=[];
  for(const line of lines.slice(1,3)){
    const cells=csvRow(line);
    if(cells?.length!==header.length)return;
    const row=record(Object.fromEntries(header.map((key,index)=>[key,cells[index]])));
    if(row)rows.push(row);
  }
  return rows;
}

export function projectInputExcerpts(course,library,position,maxBytes){
  const handoff=course.growth&&/^handoff-[1-9]\d*$/.test(position||'');
  const selected=course.assets?.filter(asset=>{
    const file=asset.relative_path;
    if(handoff)return asset.role==='input'&&file==='input/'+position+'.json';
    if(asset.role==='dictionary')return file==='practice/data_dictionary.md';
    return asset.role==='input'&&(file==='input/fixture.json'||/^practice\/input\/[\w-]+\.(?:csv|jsonl)$/.test(file));
  })||[];
  const excerpts=[],included=new Set();
  for(const asset of selected){
    const stem=asset.relative_path.replace(/\.(?:csv|jsonl)$/,'');
    if(included.has(stem))continue;
    try{
      const text=decodeInput(course,asset,library);
      if(!text)continue;
      const preview=sample(asset.relative_path,text,handoff);
      if(!preview||!Object.keys(preview).length)continue;
      const item={file:asset.relative_path,excerpt:preview};
      if(Buffer.byteLength(JSON.stringify([...excerpts,item]))<=maxBytes){
        excerpts.push(item);included.add(stem);
      }
      if(excerpts.length===3)break;
    }catch{/* A missing, malformed or incompatible optional input supplies no excerpt. */}
  }
  return excerpts.length?{sampleScope:handoff?'published_handoff_input_excerpt':'published_base_input_excerpt',inputExcerpts:excerpts}:{};
}
