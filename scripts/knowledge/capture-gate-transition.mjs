/** Controlled browser transition checks on real KARDA components in an isolated candidate image. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
assert.equal(process.platform,'linux');assert.equal(process.env.GITHUB_ACTIONS,'true');
const temporary=await realpath(process.env.RUNNER_TEMP),framework=await realpath(resolve('temp/fw-transition-source'));
const {chromium}=createRequire(resolve(framework,'package.json'))('playwright');
const stage=JSON.parse(await readFile(resolve(temporary,'transition-stage.json'),'utf8'));
const output=resolve(temporary,'karda-transition-review');await mkdir(output,{recursive:true});
const container='karda-transition-'+process.env.GITHUB_RUN_ID;assert.match(container,/^karda-transition-\d+$/);
const docker=args=>execFileSync('docker',args,{encoding:'utf8',windowsHide:true,timeout:30000,maxBuffer:4*1024*1024}).trim();
const origin='http://127.0.0.1:3240',review='/gate-review-transition';
const env={OIDC_RP_ENABLED:'on',OIDC_ISSUER:'http://127.0.0.1:1',OIDC_CLIENT_ID:'isolated-transition-review',OIDC_CLIENT_SECRET:'isolated-transition-review-only',OIDC_REDIRECT_URI:'https://127.0.0.1:3240/auth/callback',NEXT_PUBLIC_APP_URL:'https://127.0.0.1:3240'};
const report={schemaVersion:1,passed:false,scope:'isolated-real-components-controlled-session-and-events-not-live-SSO-or-human-acceptance',sourceSha:stage.sourceSha,frameworkSha:stage.frameworkSha,packages:stage.packages,fixture:stage.reviewOnlyFiles,cases:[],screenshots:[],errors:[],outbound:[],humanVisualAcceptance:'pending',realPlatformAcceptance:false};
const values=['让知识相连　让智能有据','CONNECTED KNOWLEDGE. GROUNDED INTELLIGENCE.'];
let browser;
async function shot(page,name){await page.evaluate(()=>document.fonts.ready);const file=name+'.png';await page.screenshot({path:resolve(output,file),fullPage:true});report.screenshots.push({file,sha256:createHash('sha256').update(await readFile(resolve(output,file))).digest('hex')});}
async function card(page,title){const h=page.locator('.vxf-gate-card h1');await h.filter({hasText:title}).waitFor();assert.equal(await h.isVisible(),true);assert.equal(await page.locator('.vxf-gate-positioning').textContent(),'AGENT KNOWLEDGE');assert.deepEqual(await page.locator('.vxf-gate-description p').allTextContents(),values);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}
async function create(locale,width,{expired=false,member=false,session=false}={}){
 const context=await browser.newContext({viewport:{width,height:width<768?900:1100},extraHTTPHeaders:{'x-forwarded-proto':'https'},reducedMotion:'reduce',...(session&&locale==='zh-CN'&&width===390?{recordVideo:{dir:output,size:{width:390,height:900}}}:{})});
 await context.addInitScript(({locale,session})=>{
  localStorage.setItem('karda-display',JSON.stringify({mode:'light',density:'default',fontSize:'default',locale,contentWidth:'default'}));
  if(session){const request=window.fetch.bind(window);window.fetch=(input,init)=>{
   const target=new URL(typeof input==='string'?input:input instanceof Request?input.url:String(input),location.href);
   if(target.pathname!=='/api/events')return request(input,init);
   const encoder=new TextEncoder();let stopped=false;
   const stream=new ReadableStream({start(controller){window.__transitionEvent=value=>{if(!stopped)controller.enqueue(encoder.encode('data: '+JSON.stringify(value)+'\n\n'));};window.__transitionEvent({type:'ready',revision:'0',context:'a'.repeat(64)});},cancel(){stopped=true;}});
   init?.signal?.addEventListener('abort',()=>{stopped=true;},{once:true});return Promise.resolve(new Response(stream,{headers:{'content-type':'text/event-stream'}}));
  };}
 },{locale,session});
 let sessionReads=0,accessChecks=0,navigations=0,documents=0,withdrawn=false;
 let release;const waiting=new Promise(resolve=>{release=resolve;});
 await context.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.origin!==origin){report.outbound.push(url.origin+url.pathname);return route.abort();}
  if(url.pathname==='/auth/session'){
   sessionReads++;if(sessionReads===1)await waiting;else await delay(100);
   const body=withdrawn?{schemaVersion:1,plane:'customer',status:'anonymous',scopeKey:null,person:null,workspace:null}:{schemaVersion:1,plane:'customer',status:'authenticated',scopeKey:'review-scope',person:{displayName:'Review account'},workspace:{organizationName:'Review organization',organizationShortName:'Review',workspaceName:'Review workspace'}};
   return route.fulfill({json:body});
  }
  if(url.pathname==='/api/knowledge/access'){accessChecks++;await delay(200);return route.fulfill({json:withdrawn?{status:'anonymous'}:{status:'ready'}});}
  if(url.pathname==='/api/product/access'){
   await waiting;return route.fulfill({json:expired?{status:'authenticated',user:{canManage:!member},entitlement:{status:'expired',tier:null},gates:{productAccess:false,cta:'renew'}}:{status:'anonymous'}});
  }
  if(url.pathname==='/api/tenant-context/options')return route.fulfill({json:{active:{organizationId:'10000000-0000-4000-a000-000000000100',workspaceId:'10000000-0000-4000-a000-000000000110'},choices:[{organizationId:'10000000-0000-4000-a000-000000000100',workspaceId:'10000000-0000-4000-a000-000000000110',organizationName:'Review organization',workspaceName:'Review workspace',kind:'organization'}]}});
  if(url.pathname==='/api/shell'||url.pathname==='/api/entitlement')return route.fulfill({status:403,json:{error:'review-unavailable'}});
  if(url.pathname==='/auth/events')return route.fulfill({status:200,contentType:'text/event-stream',body:': isolated review\n\n'});
  return route.continue();
 });
 const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));page.on('framenavigated',frame=>{if(frame===page.mainFrame())navigations++;});page.on('request',request=>{if(request.isNavigationRequest()&&request.frame()===page.mainFrame())documents++;});
 return{context,page,count:()=>({sessionReads,accessChecks,navigations,documents}),withdraw:()=>{withdrawn=true;},release:()=>release()};
}
try{
 const args=['run','--detach','--name',container,'--network','host'];for(const[k,v]of Object.entries(env))args.push('--env',k+'='+v);args.push('karda-transition-review:ci');docker(args);
 let ready=false;for(let i=0;i<90;i++){try{if((await fetch(origin+'/api/health')).ok){ready=true;break;}}catch{}await delay(500);}assert.ok(ready,'Candidate image unavailable');browser=await chromium.launch({headless:true});report.browser=browser.version();
 for(const locale of ['zh-CN','en-US'])for(const width of [1440,390]){
  const zh=locale==='zh-CN';
  for(const member of [false,true]){
   const c=await create(locale,width,{expired:true,member});const {page}=c;
   await page.goto(origin+review+'?scenario=private');await card(page,zh?'正在检查产品访问状态':'Checking product access');
   await shot(page,'private-checking-'+member+'-'+locale+'-'+width);c.release();
   await card(page,zh?'订阅已到期':'Subscription expired');
   assert.equal(await page.getByRole('link',{name:zh?'处理订阅':'Review subscription',exact:true}).count(),member?0:1);
   assert.match(await page.locator('.vxf-gate-hint').textContent(),member?(zh?/联系工作空间管理员/:/workspace administrator/):(zh?/前往处理订阅/:/Review the subscription/));
   await shot(page,'expired-'+(member?'member':'manager')+'-'+locale+'-'+width);report.cases.push({name:'expired-'+(member?'member':'manager'),locale,width,...c.count(),visibleWaitingCard:true,memberBillingActionAbsent:member});await c.context.close();
  }
  {
   const c=await create(locale,width);const{page}=c;await page.goto(origin+'/knowledge?as=customer');await card(page,zh?'工作空间尚未就绪':'Workspace is not ready');await delay(500);assert.equal(c.count().documents,1,'Automatic same-page document navigation loop');assert.equal(c.count().accessChecks,1);await shot(page,'same-page-stopped-'+locale+'-'+width);report.cases.push({name:'same-page-loop-stopped',locale,width,...c.count()});await c.context.close();
  }
  {
   const c=await create(locale,width,{session:true});const{page}=c;await page.goto(origin+review+'?scenario=shell');await card(page,zh?'正在恢复客户工作空间':'Restoring your customer workspace');await shot(page,'session-checking-'+locale+'-'+width);c.release();await page.getByText('Fixture workspace content',{exact:true}).waitFor();await page.waitForTimeout(250);
   assert.equal(c.count().sessionReads,1,'Initial ready event recreated the session client');
   await page.evaluate(()=>{window.__unexpectedGateFrames=0;window.__gateObserver=new MutationObserver(()=>{if(document.querySelector('.vxf-gate-page'))window.__unexpectedGateFrames++;});window.__gateObserver.observe(document.documentElement,{childList:true,subtree:true});});
   for(const revision of ['1','2','3']){await page.evaluate(revision=>window.__transitionEvent({type:'changed',revision,context:'a'.repeat(64)}),revision);await page.waitForTimeout(300);}
   assert.equal(c.count().sessionReads,1,'Business revision recreated the session client');assert.equal(await page.evaluate(()=>window.__unexpectedGateFrames),0,'Business invalidation displayed a gate again');await page.getByText('Fixture workspace content',{exact:true}).waitFor();await shot(page,'stable-after-events-'+locale+'-'+width);
   const before=c.count();c.withdraw();await page.evaluate(()=>window.__transitionEvent({type:'revoked'}));await page.getByRole('heading',{name:zh?'请登录客户账号':'Sign in to your customer account',exact:true}).waitFor();assert.equal(await page.getByText('Fixture workspace content',{exact:true}).count(),0);assert.equal(c.count().documents,before.documents+1);await shot(page,'revoked-'+locale+'-'+width);report.cases.push({name:'session-stable-then-revoked',locale,width,stableSessionReads:before.sessionReads,businessVersions:3,...c.count(),protectedContentRemoved:true});await c.context.close();
  }
 }
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.outbound,[]);report.passed=true;
}catch(error){report.error=error.stack;throw error;}
finally{await browser?.close();try{await writeFile(resolve(output,'container.log'),docker(['logs',container]));}catch{}try{docker(['rm','--force',container]);}catch{}await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
console.log('Controlled actual-component transition cases passed: '+report.cases.length);
