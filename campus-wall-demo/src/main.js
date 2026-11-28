import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { restoreSession } from './store'
import { initTheme } from './theme'
import { i18n, initI18n } from './i18n'
import './styles/tokens.css'
import './styles/app.css'

initTheme()
initI18n()

const app = createApp(App).use(router).use(i18n)

restoreSession().finally(() => {
  app.mount('#app')
})