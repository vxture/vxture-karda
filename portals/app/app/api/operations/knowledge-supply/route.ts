import {supplyHttp} from '../../../kb/supply/http';
export const dynamic='force-dynamic';
export async function GET(req:Request){return supplyHttp(req,'workforce');}
export async function POST(req:Request){return supplyHttp(req,'workforce');}
