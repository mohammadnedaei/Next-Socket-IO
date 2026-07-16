import { DEFAULT_SOCKET_PORT } from '@rt/contract';

export const PORT = Number(process.env.SOCKET_PORT ?? DEFAULT_SOCKET_PORT);

export const WEB_ORIGINS = (process.env.WEB_ORIGIN ?? 'http://localhost:3000,http://localhost:3100')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
