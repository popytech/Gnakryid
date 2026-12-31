import { connector } from '@/lib/connector';
export const POST = (r: Request) => connector(r, 'email');
