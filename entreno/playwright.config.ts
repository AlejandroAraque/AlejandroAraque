import { defineConfig, devices } from '@playwright/test';

// BASE_URL=http://localhost:8080 para probar contra el contenedor de Docker.
const externo = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests',
  use: { baseURL: externo ?? 'http://localhost:4173', ...devices['iPhone 13'], browserName: 'chromium' },
  webServer: externo
    ? undefined
    : { command: 'npm run build && npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: true },
});
