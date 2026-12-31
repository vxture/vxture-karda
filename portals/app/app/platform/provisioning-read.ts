/** Product-wide read grant is isolated from workspace and user authority by FW. */
import {getOidcConfig} from "../auth/lib/config";
export function getProvisioningReadClient(): {page(cursor?:string):Promise<unknown>} {
  const cfg = getOidcConfig();
  const base = process.env.PLATFORM_API_URL;
  if (!cfg.clientSecret || !base) throw new Error("provisioning_read_unconfigured");
  return {page:async cursor=>(await import('../composition/framework-platform')).frameworkProvisioningPage(cursor)};
}
