import {coreHttp} from '../../../kb/core/http';
export const dynamic='force-dynamic';
export function GET(req:Request){return coreHttp(req,'customer');}
export function POST(req:Request){return coreHttp(req,'customer');}
