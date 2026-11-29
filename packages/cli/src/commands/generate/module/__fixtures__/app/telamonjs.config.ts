import { defineConfig, definePreset } from '@telamonjs/cli/module'

export default defineConfig({
  modulesDir: 'definitions',
  presets: [definePreset({ name: 'tenant', reserved: ['tenantId'] })],
})
