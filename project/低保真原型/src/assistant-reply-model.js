const inlineSyntax=/\*\*([^*\n]+)\*\*|==([^=\n]+)==|`([^`\n]+)`/g;
const listSyntax=/^[ \t]*(?:[-+*•][ \t]+|(\d{1,4})(?:[.)][ \t]+|、[ \t]*))(?=\S)/u;

function inlineParts(text,start,end) {
  const parts=[];
  let cursor=start;
  for(const match of text.slice(start,end).matchAll(inlineSyntax)){
    const index=start+match.index;
    if(index>cursor)parts.push({start:cursor,end:index});
    const tag=match[1]?'strong':match[2]?'mark':'code',delimiter=tag==='code'?1:2;
    parts.push({tag,start:index+delimiter,end:index+match[0].length-delimiter});
    cursor=index+match[0].length;
  }
  if(cursor<end)parts.push({start:cursor,end});
  return parts;
}

function headingRange(line) {
  const markdown=line.match(/^[ \t]*#{1,4}[ \t]+(?=\S)/);
  if(markdown)return {start:markdown[0].length,end:line.length};
  const bold=line.match(/^[ \t]*\*\*([^*\n]{2,70})\*\*[ \t]*$/);
  if(bold&&!/[。！？.!?]\s*$/.test(bold[1])){
    const start=bold[0].indexOf('**')+2;
    return {start,end:start+bold[1].length};
  }
  return null;
}

function needsChineseIndent(paragraph) {
  if(paragraph.startsWith('\u3000\u3000'))return false;
  const hanCount=paragraph.match(/\p{Script=Han}/gu)?.length??0;
  const letterCount=paragraph.match(/\p{L}/gu)?.length??0;
  return hanCount*2>letterCount;
}

function proseBlocks(text,start,end) {
  const blocks=[];
  let offset=start,current=null,inCode=false;
  for(const raw of text.slice(start,end).split('\n')){
    const line=raw.replace(/\r$/,''),at=offset,until=at+line.length;
    offset+=raw.length+1;
    if(inCode){
      if(/^\s*```\s*$/.test(line)){inCode=false;current=null;}
      else current.end=until;
      continue;
    }
    if(!line.trim()){current=null;continue;}
    if(/^\s*```[\w+-]*\s*$/.test(line)){
      current={kind:'code',start:offset,end:offset};
      blocks.push(current);
      inCode=true;
      continue;
    }
    const heading=headingRange(line);
    if(heading){
      blocks.push({kind:'heading',start:at+heading.start,end:at+heading.end});
      current=null;
      continue;
    }
    const bullet=line.match(listSyntax);
    if(bullet){
      const number=bullet[1]===undefined?undefined:Number(bullet[1]);
      const listKind=number===undefined?'bullets':'ordered';
      const item={number,start:at+bullet[0].length,end:until};
      if(current?.kind===listKind)current.items.push(item);
      else{
        current={kind:listKind,start:item.start,items:[item]};
        blocks.push(current);
      }
      continue;
    }
    if(current?.kind==='paragraph')current.end=until;
    else{
      current={kind:'paragraph',start:at,end:until};
      blocks.push(current);
    }
  }
  return blocks.map(block=>{
    if(block.items)return {...block,items:block.items.map(item=>({...item,parts:inlineParts(text,item.start,item.end)}))};
    if(block.kind==='code')return block;
    return {...block,parts:inlineParts(text,block.start,block.end),
      indent:block.kind==='paragraph'&&needsChineseIndent(text.slice(block.start,block.end))};
  });
}

export function assistantReplyBlocks(text,statements) {
  if(!Array.isArray(statements)||!statements.every(row=>typeof row?.text==='string')
    ||statements.map(row=>row.text).join('\n\n')!==text)return proseBlocks(text,0,text.length);
  let offset=0;
  return statements.flatMap(row=>{
    const start=offset,end=start+row.text.length;
    offset=end+2;
    return row.kind==='fact'?[{kind:'fact',start,end}]:proseBlocks(text,start,end);
  });
}
