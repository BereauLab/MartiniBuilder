import { defineConfig } from '#q-app/wrappers'

// https://v2.quasar.dev/quasar-cli-vite/quasar-config-file
export default defineConfig(() => {
  return {
    extras: ['roboto-font', 'material-icons', 'material-symbols-outlined'],

    build: {
      target: {
        browser: 'baseline-widely-available',
        node: 'node22',
      },
      vueRouterMode: 'history',
      publicPath: process.env.PUBLIC_PATH || '/',

      vitePlugins: [
        [
          'vite-plugin-checker',
          {
            eslint: {
              lintCommand: 'eslint -c ./eslint.config.js "./src*/**/*.{js,mjs,cjs,vue}"',
              useFlatConfig: true,
            },
          },
          { server: false },
        ],
      ],
    },

    devServer: {
      open: true,
    },
  }
})
