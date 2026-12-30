import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('.', import.meta.url))
const stub = fileURLToPath(new URL('./stubs.tsx', import.meta.url))
const routes = fileURLToPath(new URL('../../src/shared/constants/routes.ts', import.meta.url))
export default defineConfig({
    root, plugins: [react()], build: { outDir: 'dist', emptyOutDir: true },
    resolve: { alias: [
        { find: /^@features\/ui\/dashboard\/(?:nodes\/.*|subscription-advanced\/.*|tunnels\/.*)$/, replacement: stub },
        { find: '@widgets/dashboard/node-extensions/client-auto-balancer.widget', replacement: stub },
        { find: '@shared/_modals/show-modal', replacement: stub },
        { find: '@shared/api/hooks', replacement: stub },
        { find: '@shared/ui', replacement: stub },
        { find: '@shared/constants', replacement: routes },
        { find: 'react-i18next', replacement: stub },
    ] }
})
