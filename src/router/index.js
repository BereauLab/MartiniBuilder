import { defineRouter } from '#q-app'
import {
  createRouter,
  createWebHistory,
} from 'vue-router'

const routes = [
  {
    path: '/',
    component: () => import('@/pages/IndexPage.vue')
  },
  { path: '/:catchAll(.*)*', redirect: '/' },
]

export default defineRouter(() => {
  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,

    // Leave this as is and make changes in quasar.config.js instead!
    // quasar.config.js -> build -> vueRouterMode
    // quasar.config.js -> build -> publicPath
    history: createWebHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE),
  })

  return Router
})
