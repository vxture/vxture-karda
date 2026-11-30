import {configHttp} from '../../../kb/configuration/http';
export const dynamic='force-dynamic';
export const GET=(req:Request)=>configHttp(req,'workforce');
export const POST=GET;
