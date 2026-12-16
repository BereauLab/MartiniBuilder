import { defineConfig } from '#q-app'

// https://quasar.dev/quasar-cli-vite/quasar-config-file
export default defineConfig(() => {
  return {
    extras: ['roboto-font', 'material-icons', 'material-symbols-outlined'],

    framework: {
      config: {
        brand: { primary: '#00796B' },
      },
    },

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
      host: '127.0.0.1',
      open: true,
    },
  }
})
