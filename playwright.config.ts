import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1, // um único servidor dev + banco local compartilhado
  retries: 0,
  reporter: "list",
  globalSetup: "./tests/e2e/apoio/limpeza.ts",
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // IA_SIMULADA: a leitura por câmera devolve uma receita fixa, sem chamar IA (só fora de produção).
  // Se já houver um "npm run dev" aberto, ele é reaproveitado: rode-o com IA_SIMULADA=1 para os testes da câmera.
  webServer: { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: true, timeout: 120_000, env: { IA_SIMULADA: "1" } },
});
