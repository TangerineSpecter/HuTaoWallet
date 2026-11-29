import { createRouter, createWebHashHistory } from 'vue-router'
import ApiPending from '@/components/ApiPending.vue'
import { isMockMode } from '@/mock'

// 2. 定义一些路由
// 每个路由都需要映射到一个组件。
const routes = [
    {
        path: '/', // 路由路径
        name: 'home', // 路由名称
        redirect: '/main',
        component: () => import('@/views/Root.vue'), // 异步加载
        children: [
            {
                path: '/main',
                name: 'main',
                component: isMockMode ? () => import('@/views/main/index.vue') : ApiPending
            },
            {
                path: '/budget',
                name: 'budget',
                component: isMockMode ? () => import('@/views/budget/index.vue') : ApiPending
            },
            {
                path: '/period',
                name: 'period',
                component: isMockMode ? () => import('@/views/period/index.vue') : ApiPending
            },
            {
                path: '/credit-card',
                name: 'creditCard',
                component: isMockMode ? () => import('@/views/creditCard/index.vue') : ApiPending
            },
            {
                path: '/pie-chart',
                name: 'pieChart',
                component: isMockMode ? () => import('@/views/pieChart/index.vue') : ApiPending
            },
            {
                path: '/setting',
                name: 'setting',
                component: isMockMode ? () => import('@/views/setting/index.vue') : ApiPending
            },
            {
                path: '/about',
                name: 'about',
                component: () => import('@/views/about/index.vue')
            }
        ]
    }
];

// 3. 创建路由实例并传递 `routes` 配置
// 你可以在这里输入更多的配置，但我们在这里
// 暂时保持简单
const router = createRouter({
    history: createWebHashHistory(),
    linkActiveClass: 'active',
    routes  // `routes: routes` 的缩写
})

export default router;
