import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // BOD 12/12: tắt tự đóng phiếu 22:00 để test chạy buổi tối không bị khoá (test riêng tự bật lại)
    env: { NEXT_PUBLIC_CA_TAT_TU_DONG: "1" },
  },
});
