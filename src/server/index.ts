import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error(`Porta inválida: ${process.env.PORT}`);
  process.exit(1);
}

const defaultStaticDir = fileURLToPath(new URL('../../web/dist', import.meta.url));
const staticDir = resolve(process.env.WEB_DIST ?? defaultStaticDir);

if (!existsSync(resolve(staticDir, 'index.html'))) {
  console.warn(
    `Aviso: build do front-end não encontrado em ${staticDir}. Rode "npm run build" antes de usar "npm run web". A API continuará disponível.`,
  );
}

const app = createApp({ staticDir });
const server = app.listen(port, host, () => {
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  const displayHost = host === '127.0.0.1' ? 'localhost' : host;
  console.log(`Astrologos rodando em http://${displayHost}:${actualPort}`);
  console.log(`API local: http://${displayHost}:${actualPort}/api/health`);
});

function shutdown(): void {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
