export const CHAT_FILE_COUNT=3;
export const CHAT_FILE_BYTES=10*1024*1024;
export const CHAT_FILE_TEXT=4000;
export const CHAT_FILE_NAME=180;
export const CHAT_FILE_EXTENSIONS=['pdf','txt','md','markdown','csv','json'];
export const CHAT_FILE_ACCEPT=CHAT_FILE_EXTENSIONS.map(extension=>'.'+extension).join(',');
export const CHAT_AGENT_BODY_BYTES=80*1024;

export const chatFileExtension=name=>name.split('.').at(-1).toLowerCase();
export const chatFileTypeAllowed=name=>name.includes('.')&&CHAT_FILE_EXTENSIONS.includes(chatFileExtension(name));
const unsafeName=/[\p{Cc}\u202a-\u202e\u2066-\u2069/\\]/u;
const binaryText=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;

export function cleanChatFilename(name) {
  const cleaned=name.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069/\\]/gu,'_').trim();
  if(cleaned.length<=CHAT_FILE_NAME)return cleaned;
  const extension='.'+chatFileExtension(cleaned);
  return cleaned.slice(0,CHAT_FILE_NAME-extension.length)+extension;
}

export const readableChatText=value=>typeof value==='string'&&!!value.trim()&&!binaryText.test(value);

export function validChatAttachments(value) {
  return Array.isArray(value)&&value.length>0&&value.length<=CHAT_FILE_COUNT&&value.every(row=>
    row&&typeof row==='object'&&!Array.isArray(row)&&Object.keys(row).length===2&&
    typeof row.name==='string'&&row.name.length<=CHAT_FILE_NAME&&!unsafeName.test(row.name)&&chatFileTypeAllowed(row.name)&&
    readableChatText(row.text)&&row.text.length<=CHAT_FILE_TEXT);
}
