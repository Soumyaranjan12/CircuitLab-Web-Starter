import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root = dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  base: '/CircuitLab-Web-Starter/',
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        sandbox: resolve(root, 'sandbox.html')
      }
    }
  }
});
