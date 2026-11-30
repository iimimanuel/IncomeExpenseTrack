import { defineConfig } from 'vite';
import { createRelay } from './relay';

let activeRelay: ReturnType<typeof createRelay> | undefined;

export default defineConfig({
  root: __dirname,
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  build: { outDir: '../dist/desktop', emptyOutDir: true },
  plugins: [
    {
      name: 'pocketsense-pairing',
      configureServer(server) {
        const relay = createRelay();
        activeRelay = relay;
        // Vite constructs a replacement server before closing the old one.
        // Wait until its HTTP listener starts, after the old relay has released its port.
        server.httpServer?.once('listening', () => {
          void relay
            .listen()
            .catch((error) => server.config.logger.error(`Phone relay: ${error.message}`));
        });
        server.httpServer?.once('close', () => {
          void relay.close();
        });
      },
      async closeBundle() {
        const relay = activeRelay;
        activeRelay = undefined;
        await relay?.close();
      },
    },
  ],
});
