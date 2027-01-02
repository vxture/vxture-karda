import type { Plane } from '@vxturestudio/app-framework/contracts';
import { entry } from '../_i18n/messages/entry';

/** Product copy belongs to KARDA; FW owns the above-card and below-card layout. */
export function productGateBranding(plane: Plane) {
  return {
    positioning: plane === 'workforce' ? 'PRODUCT OPERATIONS' : 'AGENT KNOWLEDGE',
    description: entry.value['zh-CN'],
    descriptionSecondary: entry.value['en-US'],
  };
}
