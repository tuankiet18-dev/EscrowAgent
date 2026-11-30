import { defineConfig } from 'vitest/config';

// Test cơ sở dữ liệu dùng PGlite trong bộ nhớ. Test giao diện khai báo jsdom bằng
// dòng `// @vitest-environment jsdom` ở đầu từng file.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: 30_000,
  },
});
