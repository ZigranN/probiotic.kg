import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: { baseURL: 'http://localhost:3478', browserName: 'chromium' },
  webServer: {
    command: 'npm run dev -- --hostname 127.0.0.1 --port 3478',
    url: 'http://127.0.0.1:3478',
    reuseExistingServer: false,
    timeout: 120000,
  },
});