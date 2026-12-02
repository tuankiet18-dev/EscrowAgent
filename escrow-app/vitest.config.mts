import { defineConfig } from 'vitest/config';

// Test cơ sở dữ liệu dùng PGlite trong bộ nhớ. Test giao diện khai báo jsdom bằng
// dòng `// @vitest-environment jsdom` ở đầu từng file.
export default defineConfig({
  test: {
    environment: 'node',
    env: { NEXT_PUBLIC_API_MODE: 'mock' },
    // Let jsdom supply its own Storage instead of Node's file-backed global.
    execArgv: process.allowedNodeEnvironmentFlags.has('--no-experimental-webstorage') ? ['--no-experimental-webstorage'] : [],
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: 30_000,
  },
});
