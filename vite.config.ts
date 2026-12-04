import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // the sdk is linked from a sibling folder and has its own copy of stellar-sdk,
    // two copies would break instanceof checks and xdr types across the boundary
    dedupe: ["@stellar/stellar-sdk"],
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./test/setup.ts"],
  },
});
