import {dispatchTool,type ToolBackends,type DispatchResult} from './dispatch';
import type {CallerContext} from './s2s';
/** Retired independent knowledge backends. Signed supply tool owns the unified read path. */
export function buildToolBackends(): ToolBackends {
 const retired=async()=>({status:409,body:{error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}});
 return {knowledgeContribution:retired,visualKnowledge:retired,knowledgeService:retired,topicKnowledge:retired,publishedSearch:retired,knowledgeSync:retired,knowledgeSubscription:retired,sourceSearch:retired,knowledgePackage:retired,writeDocument:retired,createEntry:retired,createKb:retired,attachKb:retired,detachKb:retired,listKbs:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}),search:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}),ask:async()=>({error:'supply_model_accounting_required',next:'/api/tools/knowledge_supply'}),getEvidence:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}),getContext:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}),findEntity:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}),browse:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'})};
}

export { dispatchTool };
export type { ToolBackends, DispatchResult, CallerContext };
