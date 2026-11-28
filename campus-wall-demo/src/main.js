import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { restoreSession } from './store'
import { initTheme } from './theme'
import './styles/tokens.css'
import './styles/app.css'

initTheme()

const app = createApp(App).use(router)

restoreSession().finally(() => {
  app.mount('#app')
})