import { fileURLToPath } from "node:url"
import { defineConfig } from "astro/config"

// El motor se resuelve a su fuente TypeScript: es lógica pura sin compilar,
// así que Vite lo transpila como una fuente más del proyecto.
const payrollCore = fileURLToPath(
  new URL("../../packages/payroll-core/src/index.ts", import.meta.url),
)

export default defineConfig({
  site: "https://ruritania-payroll.netlify.app",
  vite: {
    resolve: { alias: { "payroll-core": payrollCore } },
  },
})
