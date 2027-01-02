import { frameworkHttp } from '../../../composition/framework-http';
export const dynamic = 'force-dynamic';
const handle = (request: Request) => frameworkHttp(request, 'customer');
export const GET = handle;
export const POST = handle;
