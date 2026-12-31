import {safePlaneReturnTo} from '@vxturestudio/app-framework/contracts';
import {PRODUCT_ROUTE_POLICY} from '../../composition/route-policy';
/** Compatibility import for the product gate; FW owns the plane and redirect rules. */
export function safeReturnTo(raw:string|null|undefined):string{return safePlaneReturnTo('customer',raw??null,PRODUCT_ROUTE_POLICY);}
