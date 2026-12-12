// The pilot accepts bounded read-only SELECT tasks, not arbitrary SQL programs.
export const BANK_SQL_FUNCTIONS=new Set(['count','sum','avg','min','max','coalesce','ifnull','nullif','round','abs','like']);
export function validateBankSql(query){
 const q=String(query||'').trim().replace(/;\s*$/,'');
 if(q.length>3000||!/^select\b/i.test(q)||/;|--|\/\*|\b(?:with|pragma|attach|detach|insert|update|delete|create|drop|alter|vacuum|load_extension|readfile|writefile)\b/i.test(q))throw Object.assign(new Error('READ_QUERY_ONLY'),{code:'READ_QUERY_ONLY'});
 if((q.match(/\b(?:from|join)\b/gi)||[]).length>5)throw Object.assign(new Error('QUERY_LIMIT'),{code:'QUERY_LIMIT'});
 // Require explicit joins. A comma table list must not evade the table bound.
 const tokens=q.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\[[^\]]*\]/g,'literal').match(/[a-z_][a-z0-9_]*|[(),]/gi)||[];
 const from=[];let depth=0,previous='';
 for(const raw of tokens){const token=raw.toLowerCase();if(token==='('){from[depth+1]=!!from[depth]&&!BANK_SQL_FUNCTIONS.has(previous)&&!['in','exists','cast'].includes(previous);depth++;}else if(token===')'){from[depth]=false;depth--;}else if(token==='select')from[depth]=false;else if(token==='from'||token==='join')from[depth]=true;else if(['where','group','order','having','limit','union','except','intersect'].includes(token))from[depth]=false;else if(token===','&&from[depth])throw Object.assign(new Error('READ_QUERY_ONLY'),{code:'READ_QUERY_ONLY'});previous=token;}
 return q;
}
