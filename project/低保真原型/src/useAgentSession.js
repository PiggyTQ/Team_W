import {useEffect,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import {createDiscussionSender} from './discussion-send';
import {apiRequest,SERVER_AUTH} from './auth-client';
import {authMessage} from './auth-contract';
import {createAgentSession,agentMode} from './agent-session';
import {agentMessageAvailable} from './agent-contract';
import {getAgentKnowledgeDigest,setAgentKnowledgeDigest} from './agent-knowledge-view';

export function useAgentSession({user,state,workspace,context,update,language}){
  const [capability,setCapability]=useState({owner:null,loading:false,enabled:false,error:null});
  const [status,setStatus]=useState({pending:false,error:null});
  const [outgoing,setOutgoing]=useState(null),[replyReveal,setReplyReveal]=useState(null);
  const [preparing,setPreparing]=useState(false),[prepareError,setPrepareError]=useState('');
  const sender=useRef(null),cancelledReply=useRef(false),activeSend=useRef(null);
  const [capabilityEpoch,setCapabilityEpoch]=useState(0);
  const current=useRef(null),session=useRef(null),handoffContext=useRef(null);
  current.current={user,state,workspace,context:handoffContext.current||context,update,language};
  if(!session.current)session.current=createAgentSession({
    getCurrent:()=>{
      const value=current.current,sync=value.workspace.current();
      return {ownerId:sync.owner===value.user?.id?value.user?.id:null,state:value.state,workspaceRevision:sync.revision,context:value.context};
    },
    flush:()=>current.current.workspace.flush(),
    request:(input,{signal})=>apiRequest('/api/agent/respond',{data:input,signal}),
    onStatus:next=>{if(!next.pending)handoffContext.current=null;setStatus(next);},
    onResult:({userMessage,assistantMessage,conversationId,ownerId})=>{
      if(current.current.user?.id!==ownerId||cancelledReply.current)return;
      setReplyReveal({messageId:assistantMessage.id});
      if(assistantMessage.agentResponse?.meta?.knowledgeUsed&&assistantMessage.agentResponse.knowledgeDigest!==getAgentKnowledgeDigest())setCapabilityEpoch(value=>value+1);
      current.current.update(previous=>{
        if(!previous.logged||previous.conversationId!==conversationId||!agentMessageAvailable(previous,assistantMessage))return previous;
        try{if(agentMode(previous.conversations.find(c=>c.id===conversationId)?.mode||'职业咨询')!==assistantMessage.agentResponse.mode)return previous;}catch{return previous;}
        return {...previous,conversations:previous.conversations.map(c=>c.id===conversationId?{...c,...(c.discussion?{discussion:{...c.discussion,question:c.discussion.question===userMessage.text?'':c.discussion.question}}:{}),messages:[...c.messages,userMessage,assistantMessage]}:c),
          aiDraft:previous.aiDraft===userMessage.text?'':previous.aiDraft,proposal:null};
      });
    }
  });
  if(!sender.current)sender.current=createDiscussionSender({
    getCurrent:()=>{const c=current.current;return {ownerId:c.user?.id,state:c.state,context:c.context,workspaceRevision:c.workspace.current().revision};},
    commit:transform=>flushSync(()=>current.current.update(transform)),
    flush:()=>current.current.workspace.flush(),
    review:(data,options)=>apiRequest('/api/agent/discussion-review',{data,...options}),
    send:(message,{surface,attachments})=>{const c=current.current,conv=c.state.conversations.find(v=>v.id===c.state.conversationId);return session.current.send({message,mode:conv?.mode||'职业咨询',context:{...c.context,...(surface?{surface}:{})},attachments});},
    onPreparing:setPreparing
  });
  useEffect(()=>{
    if(!SERVER_AUTH||!user?.id){setAgentKnowledgeDigest(null);setCapability({owner:null,loading:false,enabled:false,error:null});return;}
    const request=new AbortController(),owner=user.id;
    let sequence=0;
    setAgentKnowledgeDigest(null);
    setCapability({owner,loading:true,enabled:false,error:null});
    const refresh=()=>{
      if(document.visibilityState==='hidden')return;
      const currentSequence=++sequence;
      Promise.all([apiRequest('/api/system/capabilities',{signal:request.signal}),apiRequest('/api/agent/knowledge-status',{signal:request.signal})]).then(([result,knowledge])=>{
        if(!request.signal.aborted&&sequence===currentSequence&&current.current.user?.id===owner){setAgentKnowledgeDigest(knowledge.knowledgeDigest);setCapability({owner,loading:false,enabled:result.agent?.enabled===true,error:result.agent?.unavailableReason||result.agent?.configurationError||null});}
      }).catch(error=>{if(!request.signal.aborted&&sequence===currentSequence){setAgentKnowledgeDigest(null);setCapability({owner,loading:false,enabled:false,error:error.code});}});
    };
    const focus=()=>{setAgentKnowledgeDigest(null);refresh();};
    refresh();const interval=setInterval(refresh,60000);window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
    return()=>{request.abort();clearInterval(interval);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus);};
  },[user?.id,capabilityEpoch]);
  useEffect(()=>{session.current.revalidate?.();});
  useEffect(()=>()=>{sender.current.cancel();session.current.destroy();},[]);
  const enabled=capability.owner===user?.id&&capability.enabled&&workspace.ready;
  const conversation=state.conversations.find(c=>c.id===state.conversationId);
  const draft=conversation?.discussion?(conversation.discussion.question||''):(state.aiDraft||'');
  const setDraft=value=>update(previous=>{
    if(previous.conversationId!==state.conversationId)return previous;
    const active=previous.conversations.find(c=>c.id===previous.conversationId);
    if(!active?.discussion)return {...previous,aiDraft:value};
    return {...previous,conversations:previous.conversations.map(c=>c===active?{...c,discussion:{...c.discussion,question:value}}:c)};
  });
  return {
    enabled,loading:capability.loading,pending:status.pending||preparing,
    outgoing:outgoing?.conversationId===state.conversationId?outgoing:null,replyReveal,
    error:prepareError?authMessage(prepareError,language):status.error?authMessage(status.error,language):capability.error?authMessage(capability.error,language):'',
    draft,setDraft,
    // Keep the original context when expanding the same conversation into the workspace.
    prepareHandoff:()=>{if(activeSend.current)handoffContext.current=current.current.context;},
    send:(message=draft,options={})=>{
      if(!enabled||activeSend.current)return;
      if(message!==draft)setDraft(message);
      cancelledReply.current=false;
      const request=Symbol('send');activeSend.current=request;
      setPrepareError('');
      setOutgoing({conversationId:state.conversationId,text:message,attachmentNames:options.attachments?.map(file=>file.name)});
      return sender.current.send(message,options).catch(error=>{
        if(activeSend.current===request&&error.code!=='AI_CANCELLED')setPrepareError(error.code||'SERVICE_UNAVAILABLE');
      }).finally(()=>{
        if(activeSend.current===request){activeSend.current=null;handoffContext.current=null;setOutgoing(null);}
      });
    },cancel:()=>{activeSend.current=null;cancelledReply.current=true;handoffContext.current=null;sender.current.cancel();session.current.cancel();setOutgoing(null);setPrepareError('');},reload:()=>setCapabilityEpoch(value=>value+1),
    report:async data=>{const owner=current.current.user?.id;await current.current.workspace.flush();if(!owner||current.current.user?.id!==owner)throw {code:'ACCOUNT_CHANGED'};return apiRequest('/api/agent/feedback',{data});}
  };
}
