/** Only disclosed, policy-filtered items enter this bounded relation closure. */
export function graphSelection(matches:any[],available:any[],topK:number,maxNodes:number){
 const key=(x:any)=>x.kbId+':'+x.id;const all=new Map(available.map(x=>[key(x),x]));const selected=new Map<string,any>();const nodes=new Set<string>();
 const add=(group:any[])=>{const unique=[...new Map(group.map(x=>[key(x),x])).values()].filter(x=>!selected.has(key(x)));if(selected.size+unique.length>topK||nodes.size+unique.filter(x=>x.kind!=='relation').length>maxNodes)return false;for(const x of unique){selected.set(key(x),x);if(x.kind!=='relation')nodes.add(key(x));}return true;};
 for(const edge of matches.filter(x=>x.kind==='relation')){const source=all.get(edge.kbId+':'+edge.subjectId),target=all.get(edge.kbId+':'+edge.objectId);if(source&&target&&source.kind!=='relation'&&target.kind!=='relation')add([source,target,edge]);}
 for(const item of matches.filter(x=>x.kind!=='relation'))add([item]);
 const items=[...selected.values()];const omitted=matches.filter(x=>!selected.has(key(x))).length;
 return{items,coverage:{matchedItems:matches.length,returnedItems:items.length,omittedItems:omitted,closureItems:items.filter(x=>!matches.some(m=>key(m)===key(x))).length,topK,maxNodes,truncated:omitted>0,edgeMode:'disclosed_relations_only'}};
}
