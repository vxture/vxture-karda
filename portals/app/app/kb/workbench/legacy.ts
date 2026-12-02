import {portalDestination} from '../../_shell/nav';
import {knowledgeHref,type KnowledgeRealm} from './context';
/** Old URLs express navigation only. Existing IDs are still checked by the core; no silent legacy-data adoption. */
export function legacyKnowledgeTarget(path:string,realm:KnowledgeRealm,q:Record<string,string|string[]|undefined>,params:Record<string,string>={}){
 const extra:Record<string,string>={};for(const [k,v]of Object.entries(q))if(typeof v==='string'&&['id','task','q','revision','release','documentId','entity'].includes(k))extra[k]=v;
 const channel=path.match(/\/channels(?:\/([^/]+))?\/page\.tsx$/);
 const pipeline=path.match(/\/pipeline(?:\/([^/]+))?\/page\.tsx$/);
 if(channel)return portalDestination(channel[1]??'channels',realm,extra);
 if(pipeline)return portalDestination(pipeline[1]??'pipeline',realm,extra);
 let target='libraries';
 const suffix=path.split('/assets/[kbId]/')[1]?.replace('/page.tsx','');
 const production:Record<string,string>={sources:'sources',connectors:'sources',ocr:'tasks',semantic:'sources',facts:'quality',published:'explore',knowledge:'quality'};
 const semantic:Record<string,string>={graph:'graph','graph/studio':'graph',identity:'identity',topics:'topics','topic-library':'topics'};
 if(suffix&&production[suffix])extra.production=production[suffix];if(suffix&&semantic[suffix])extra.semantic=semantic[suffix];
 if(path.includes('/pipeline/tasks'))extra.production='tasks';
 if(path.includes('/channels/')||path.includes('knowledge-service-center'))target='services';
 else if(path.includes('/assets/[kbId]')){const suffix=path.split('/assets/[kbId]/')[1]?.replace('/page.tsx','');target='libraries/'+params.kbId+(suffix&&suffix!=='page.tsx'?'/'+suffix:'');}
 else if(path.includes('/pipeline')){target='production';if(params.id)extra.task=params.id;}
 if(target.endsWith('/undefined'))target=target.slice(0,-10);
 return knowledgeHref(realm,target,extra);
}
