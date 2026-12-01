import {pageTitle} from '../../../_i18n/server-locale';
import {knowledgeServices} from '../../../_i18n/messages/knowledge-services';
import SupplyPanel from '../../../kb/supply/panel';
export async function generateMetadata(){return pageTitle(knowledgeServices.title);}
export default function Page(){return <SupplyPanel/>;}
