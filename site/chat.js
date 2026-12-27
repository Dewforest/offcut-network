import { boot } from './runtime/index.js';
import { enableChat, chatUnavailable } from './app.js';

try {
  const { engine } = await boot('#agent-app', {
    originUrl: new URL('./', import.meta.url).href,
    sandboxWorkerUrl: new URL('./runtime/sandbox-worker.js', import.meta.url).href,
  });
  enableChat(engine);
} catch (error) {
  chatUnavailable(error.message);
}
