/** Product scope adapter; FW owns RFC 8693 and signed resource tickets. */
import {getOidcConfig} from "../../auth/lib/config";
export interface TokenContext {org:string;ws:string}
export interface AtlasTokenSource {tokenFor(context:TokenContext):Promise<string>}
export function getAtlasTokenSource(): AtlasTokenSource | null {
  const oidc = getOidcConfig();
  if (!oidc.issuer || !oidc.clientId || !oidc.clientSecret) return null;
  if ((process.env.ATLAS_AUDIENCE ?? 'atlas') !== 'atlas') throw Error('atlas_audience_unregistered');
  return {tokenFor:async context=>{
    const {frameworkIdentity}=await import('../../composition/framework-identity');
    const identity=frameworkIdentity('customer'),ticket=await identity.oidc.exchangeService(context.ws,'workspace','atlas');
    const claims=await identity.oidc.verify(ticket.token,'atlas');
    if((claims.tenant_id??claims.org_id)!==context.org||claims.workspace_id!==context.ws)throw Error('atlas_context_changed');
    return ticket.token;
  }};
}
