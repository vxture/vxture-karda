import type {KnowledgeRealm} from '../kb/workbench/context';

/** Explain the session recovery stage without confusing it with a subscription decision. */
export function sessionGateCopy(plane:KnowledgeRealm,status:string,locale:string){
 const zh=locale==='zh-CN';
 if(status==='loading')return {
  title:zh?(plane==='customer'?'\u6b63\u5728\u6062\u590d\u5ba2\u6237\u5de5\u4f5c\u7a7a\u95f4':'\u6b63\u5728\u6062\u590d\u5458\u5de5\u5de5\u4f5c\u7a7a\u95f4'):(plane==='customer'?'Restoring your customer workspace':'Restoring your staff workspace'),
  hint:zh?'\u6b63\u5728\u786e\u8ba4\u5f53\u524d\u767b\u5f55\u8d26\u53f7\u4e0e\u5de5\u4f5c\u7a7a\u95f4\uff0c\u8bf7\u7a0d\u5019\u3002':'Confirming your signed-in account and workspace. Please wait.',
 };
 if(status==='anonymous')return {
  title:zh?(plane==='customer'?'\u8bf7\u767b\u5f55\u5ba2\u6237\u8d26\u53f7':'\u8bf7\u767b\u5f55\u5458\u5de5\u8d26\u53f7'):(plane==='customer'?'Sign in to your customer account':'Sign in to your staff account'),
  hint:zh?'\u5f53\u524d\u767b\u5f55\u5df2\u5931\u6548\u3002\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u7ee7\u7eed\u3002':'Your session has ended. Sign in again to continue.',
 };
 return {
  title:zh?(plane==='customer'?'\u6682\u65f6\u65e0\u6cd5\u6062\u590d\u5ba2\u6237\u4f1a\u8bdd':'\u6682\u65f6\u65e0\u6cd5\u6062\u590d\u5458\u5de5\u4f1a\u8bdd'):(plane==='customer'?'Unable to restore your customer session':'Unable to restore your staff session'),
  hint:zh?'\u6682\u672a\u53d6\u5f97\u6709\u6548\u7684\u767b\u5f55\u7ed3\u679c\u3002\u8bf7\u91cd\u65b0\u68c0\u67e5\uff1b\u6301\u7eed\u51fa\u73b0\u65f6\u8bf7\u8054\u7cfb\u652f\u6301\u3002':'A valid session result is unavailable. Check again, or contact support if this continues.',
 };
}
