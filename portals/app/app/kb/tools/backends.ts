import {visualKnowledgeTool} from '../visual/read';
import {resolveFileReference,writeAuthority} from './file-reference';
import {contributionTool} from '../contributions/runtime';
import {knowledgeServiceTool} from "../services/execute";
// The one place tool backends are assembled (shared by the S2S tool route and
// the Runos MCP channel, 230-runos-channel). Both channels front the SAME
// knowledge service - the owner's product definition makes that a design rule
// ("Agent Runtime 直接调用 Karda / 通过 Runos Resource 暴露给 Agent, 二者底层
// 仍然是同一个 Karda Knowledge Service") - so the assembly must not fork per
// channel; only authentication and gating differ, and those live in each route.
import { dispatchTool, type ToolBackends, type DispatchResult } from "./dispatch";
import type { CallerContext } from "./s2s";
import { KbService } from "../lib/service";
import { getKbStore } from "../lib/store";
import { ContentService } from "../lib/content-service";
import { getContentStore } from "../lib/content-store";
import { getObjectStore } from "../storage/objectstore";
import { getProcessingRuntime } from "../processing/runtime";
import { getTemplateResolver } from "../lib/template-resolver";
import { getAttachmentStore } from "../attachments/store";
import { getRecallCorpus, getRecallTextResolver } from "../retrieval/corpus";
import { getVisibleSetResolver } from "../retrieval/visible-set";
import { getGenerationClient, askModelSelection } from "../retrieval/generation";
import { searchTool } from "../retrieval/search-tool";
import { askTool } from "../retrieval/ask-tool";
import { readEvidence } from "../assertions/evidence-store";
import { findEntities } from "../assertions/entity-store";
import { readContext } from "../assertions/context-store";
import { browseLibrary } from "../assertions/browse-store";
import { clampPage, emptyPage, type BrowseTarget } from "../assertions/browse-read";
import { clampRadius, contextNotFound } from "../assertions/context-read";
import { noEntityMatch } from "../assertions/entity-read";
import { evidenceNotFound } from "../assertions/evidence-read";
import { writeDocument } from "./write";
import { createEntry } from "./entry";
import { createKb, attachKb, detachKb } from "../attachments/tools";
import {knowledgePackageTool} from "../semantic/package-tool";
import {subscriptionTool} from "../semantic/subscription-tool";
import {knowledgeSyncTool} from "../semantic/sync-tool";
import {publishedSearchTool} from "../semantic/published-search-tool";
import {topicKnowledgeTool} from "../semantic/topic-knowledge-tool";
import {sourceSearchTool} from "../retrieval/source-search-tool";

export function buildToolBackends(): ToolBackends {
 const retired=async()=>({status:409,body:{error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}});
 return {knowledgeContribution:retired,visualKnowledge:retired,knowledgeService:retired,topicKnowledge:retired,publishedSearch:retired,knowledgeSync:retired,knowledgeSubscription:retired,sourceSearch:retired,knowledgePackage:retired,writeDocument:retired,createEntry:retired,createKb:retired,attachKb:retired,detachKb:retired,listKbs:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}),search:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}),ask:async()=>({error:'supply_model_accounting_required',next:'/api/tools/knowledge_supply'}),getEvidence:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}),getContext:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}),findEntity:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'}),browse:async()=>({error:'unified_knowledge_supply_required',next:'/api/tools/knowledge_supply'})};
}

export { dispatchTool };
export type { ToolBackends, DispatchResult, CallerContext };
