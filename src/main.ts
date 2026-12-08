import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import router from './router'
// 字体与设计令牌
import './styles/font.css'
import './styles/design-tokens.scss'
import './styles/default.css'
import './styles/default.scss'
// 引入 Pinia 状态管理
import { createPinia } from 'pinia'
// 引入阿里账户与项目图标
import './assets/icon/walletIcon/iconfont.js'
import './assets/icon/itemIcon/iconfont.js'
// 挂载分类 SVG 图标库与全局四色令牌
import { applyMoneyColorCssVars } from './styles/moneyColors'
import { ensureCategorySpriteMounted } from './components/wallet/categoryIcons'

applyMoneyColorCssVars()
ensureCategorySpriteMounted()

const pinia = createPinia()
const app = createApp(App)
app.use(router)
app.use(pinia)
app.mount('#app')
