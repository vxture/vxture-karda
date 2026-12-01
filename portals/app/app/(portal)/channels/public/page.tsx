import {pageTitle} from '../../../_i18n/server-locale';
import {publicKnowledge} from '../../../_i18n/messages/public-knowledge';
import SupplyPanel from '../../../kb/supply/panel';
export async function generateMetadata(){return pageTitle(publicKnowledge.title);}
export default function Page(){return <SupplyPanel/>;}
