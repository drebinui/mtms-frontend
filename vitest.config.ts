import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    maxWorkers: 2,
    include: [
      'tests/unit/**/*.test.{ts,tsx}',
      'tests/integration/**/*.test.{ts,tsx}',
      'tests/ops/**/*.test.ts',
    ],
    setupFiles: ['tests/helpers/setup.ts'],
    restoreMocks: true,
    clearMocks: true,
  },
});
