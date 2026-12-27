import { createApp } from './app.ts';
import { loadConfig } from './config.ts';

const config = loadConfig();
const app = await createApp(config);
app.server.listen(config.port, () => {
  console.log(`Krikbuzz Live on http://localhost:${config.port}`);
  console.log(`storage: ${config.databaseUrl ? 'postgres' : 'memory'} | redis: ${config.redisUrl ? 'on' : 'off'} | llm: ${config.llmApiKey ? config.llmModel : 'off'}`);
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => app.close().then(() => process.exit(0)));
}
