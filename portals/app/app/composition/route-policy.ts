import { createProductAccessNavigation, parseProductRoutePolicy } from '@vxturestudio/app-framework/contracts';
import type { KnowledgeRealm } from '../kb/workbench/context';

/** A trusted business route declaration; authentication and API planes remain fixed. */
export const PRODUCT_ROUTE_POLICY = parseProductRoutePolicy([{prefix:'/knowledge',parameter:'as'}]);
export const productNavigation = (plane: KnowledgeRealm) => createProductAccessNavigation(
  plane, plane === 'customer' ? '/knowledge?as=customer' : undefined, PRODUCT_ROUTE_POLICY,
);
