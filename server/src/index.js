import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { createDb } from './db/index.js';
import { seedDemo } from './db/seedDemo.js';
import { createApp } from './app.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(here, '../../client/dist');

const db = await createDb({ url: config.databaseUrl, dataDir: config.pgliteDir });
if (process.env.SEED_DEMO === 'true' && (await seedDemo(db))) {
  console.log('Seeded demo account demo@tickwise.app');
}

const app = createApp({ db, clientDist });

const server = app.listen(config.port, () => {
  console.log(`Tickwise API on http://localhost:${config.port} (db: ${db.kind})`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  });
}
