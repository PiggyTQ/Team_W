import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {reviewedLibrary} from '../server/agent/library.mjs';

const flags = new Map();
for (let i=2; i<process.argv.length; i+=2) {
  const option=process.argv[i], value=process.argv[i+1];
  if (!['--model-dir','--python'].includes(option)||!value) throw new Error('Use --model-dir <local ONNX snapshot> and optionally --python <interpreter>');
  flags.set(option,value);
}
const suite=JSON.parse(await readFile(new URL('../knowledge/evaluation-public-retrieval-v1.json',import.meta.url),'utf8'));
const cases=suite.cases.map(([career,language,query,skill])=>({
  career,language,market:'CN',query,expected:skill?'public-lesson-'+career+'-'+skill+'-'+language:null
}));
const knowledge=reviewedLibrary(), snapshot=knowledge.snapshot();
const documents=snapshot.chunks.map(chunk=>({
  id:chunk.sourceId,career:chunk.career,market:chunk.market,language:chunk.language,
  text:[chunk.sourceTitle,...(chunk.aliases||[]),chunk.text].filter(Boolean).join(' · ')
}));
for(const item of cases)if(item.expected)assert.ok(documents.some(row=>row.id===item.expected),item.expected);
const timings=[], rows=cases.map(item=>{
  const start=performance.now();
  const lexical=knowledge.searchPublic(snapshot,{...item,limit:5}).map(chunk=>chunk.sourceId);
  timings.push(performance.now()-start);
  return {...item,lexical};
});

const measure=(key)=>({
  hitAt1:rows.filter(row=>row.expected&&row[key][0]===row.expected).length,
  hitAt3:rows.filter(row=>row.expected&&row[key].slice(0,3).includes(row.expected)).length,
  positive:rows.filter(row=>row.expected).length,
  falseMatches:rows.filter(row=>!row.expected&&row[key].length).length,
  negatives:rows.filter(row=>!row.expected).length,
  languages:Object.fromEntries(['zh','en'].map(language=>{
    const positives=rows.filter(row=>row.language===language&&row.expected);
    return [language,{hitAt3:positives.filter(row=>row[key].slice(0,3).includes(row.expected)).length,positive:positives.length}];
  }))
});
const p95=values=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1];
const report={version:suite.version,knowledgeVersion:snapshot.version,chunks:documents.length,
  lexical:{...measure('lexical'),p95Ms:p95(timings.slice(1)),coldMs:timings[0]}};

if(flags.has('--model-dir')){
  const dir=flags.get('--model-dir');
  const files=[join(dir,'tokenizer.json'),join(dir,'onnx','model_quantized.onnx')];
  report.embeddingFiles=Object.fromEntries(await Promise.all(files.map(async file=>[
    file.endsWith('.onnx')?'onnxSha256':'tokenizerSha256',createHash('sha256').update(await readFile(file)).digest('hex')
  ])));
  const embed=spawnSync(flags.get('--python')||'python',['-c',`
import json, sys, time
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer
data=json.load(sys.stdin.buffer)
tokenizer=Tokenizer.from_file(sys.argv[1])
tokenizer.enable_truncation(max_length=256)
tokenizer.enable_padding(pad_id=tokenizer.token_to_id('<pad>'),pad_token='<pad>')
options=ort.SessionOptions()
options.intra_op_num_threads=2
session=ort.InferenceSession(sys.argv[2],sess_options=options,providers=['CPUExecutionProvider'])
input_names={item.name for item in session.get_inputs()}

def embed(texts):
    tokens=tokenizer.encode_batch(texts)
    mask=np.asarray([token.attention_mask for token in tokens],dtype=np.int64)
    values={'input_ids':np.asarray([token.ids for token in tokens],dtype=np.int64),
            'attention_mask':mask,
            'token_type_ids':np.asarray([token.type_ids for token in tokens],dtype=np.int64)}
    hidden=session.run(None,{key:value for key,value in values.items() if key in input_names})[0]
    mean=(hidden*mask[:,:,None]).sum(axis=1)/mask.sum(axis=1)[:,None]
    return mean/np.linalg.norm(mean,axis=1,keepdims=True)

docs=data['documents']
matrix=np.concatenate([embed(['passage: '+row['text'] for row in docs[i:i+8]]) for i in range(0,len(docs),8)])
embed(['query: warm up'])
out=[]
for query in data['cases']:
    start=time.perf_counter()
    vector=embed(['query: '+query['query']])[0]
    scores=matrix@vector
    matches=[(doc['id'],float(scores[i])) for i,doc in enumerate(docs)
             if all(doc[key]==query[key] for key in ('career','language','market'))]
    matches.sort(key=lambda row:(-row[1],row[0]))
    out.append({'top':matches[:5],'p95SampleMs':(time.perf_counter()-start)*1000})
print(json.dumps(out))
`,...files],{
    input:JSON.stringify({documents,cases}),encoding:'utf8',timeout:180000,maxBuffer:3*1024*1024,windowsHide:true
  });
  if(embed.status!==0)throw new Error(embed.error?.message||embed.stderr||'Offline embedding process failed');
  const results=JSON.parse(embed.stdout);
  const scoreFloor=.80,vectorMargin=.025;
  for(const [i,{top}] of results.entries()){
    const row=rows[i];
    // Rank fusion for corroboration; allow a new answer only when the exact
    // dense candidate has a minimum confidence and gap over the runner-up.
    const dense=top.filter(([,score])=>score>=scoreFloor).map(([id])=>id);
    row.dense=dense;
    const credible=dense.length&&(row.lexical.length||top[0][1]-(top[1]?.[1]??0)>=vectorMargin);
    const merged=new Map();
    for(const list of [row.lexical,credible?dense:[]])for(const [rank,id] of list.entries()){
      merged.set(id,(merged.get(id)||0)+1/(20+rank+1));
    }
    row.hybrid=[...merged].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([id])=>id);
  }
  report.dense=measure('dense');
  report.hybrid={...measure('hybrid'),embeddingP95Ms:p95(results.map(row=>row.p95SampleMs)),scoreFloor,vectorMargin};
}
console.log(JSON.stringify({...report,cases:rows},null,2));
