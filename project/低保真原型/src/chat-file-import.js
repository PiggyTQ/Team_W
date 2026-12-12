import {CHAT_FILE_BYTES,CHAT_FILE_TEXT,chatFileExtension,chatFileTypeAllowed,cleanChatFilename,readableChatText} from './chat-attachments-contract';
import {extractResumePdf} from './pdf-resume';

const fail=code=>{throw Object.assign(new Error(code),{code});};

export async function importChatFile(file,signal) {
  if(!file.size)fail('empty');
  if(file.size>CHAT_FILE_BYTES)fail('size');
  if(!chatFileTypeAllowed(file.name))fail('type');
  const name=cleanChatFilename(file.name);
  let text;
  try {
    if(chatFileExtension(name)==='pdf'){
      ({text}=await extractResumePdf(file,signal));
    }else{
      const bytes=new Uint8Array(await file.arrayBuffer());
      const encoding=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
      text=new TextDecoder(encoding,{fatal:true}).decode(bytes);
    }
  }catch(error){
    signal.throwIfAborted();
    if(error.message?.includes('没有提取到可复制文字'))fail('empty');
    fail('read');
  }
  signal.throwIfAborted();
  text=text.replace(/\r\n?/g,'\n').trim();
  if(!text)fail('empty');
  if(!readableChatText(text))fail('read');
  const clipped=text.slice(0,CHAT_FILE_TEXT).replace(/[\uD800-\uDBFF]$/,'');
  return {id:crypto.randomUUID(),name,text:clipped,truncated:clipped.length<text.length};
}
