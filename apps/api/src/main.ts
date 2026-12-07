import { Logger } from '@nestjs/common';
import { loadConfig } from './config.js';
import { createApp } from './app.factory.js';

const config = loadConfig();
const { app, handle } = await createApp(config);
await app.listen(config.PORT);
Logger.log(
  `API listening on http://localhost:${config.PORT} (db: ${handle.kind}, email: ${config.EMAIL_TRANSPORT})`,
  'Bootstrap',
);
Logger.log(`OpenAPI docs at http://localhost:${config.PORT}/api/docs`, 'Bootstrap');
const shutdown = async () => {
  await app.close();
  await handle.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
