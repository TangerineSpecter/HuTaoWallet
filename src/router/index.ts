import { createRouter, createWebHashHistory } from 'vue-router'
import { isMobile } from '@/composables/useIsMobile'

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
                component: () => import('@/views/main/index.vue'),
                meta: { title: '主页' }
            },
            {
                path: '/records',
                name: 'records',
                component: () => import('@/views/records/index.vue'),
                meta: { title: '流水明细' }
            },
            {
                path: '/budget',
                name: 'budget',
                component: () => import('@/views/budget/index.vue'),
                meta: { title: '预算' }
            },
            {
                path: '/period',
                name: 'period',
                component: () => import('@/views/period/index.vue'),
                meta: { title: '周期账单' }
            },
            {
                path: '/credit-card',
                name: 'creditCard',
                component: () => import('@/views/creditCard/index.vue'),
                meta: { title: '账户管理' }
            },
            {
                path: '/pie-chart',
                name: 'pieChart',
                component: () => import('@/views/pieChart/index.vue'),
                meta: { title: '统计' }
            },
            {
                path: '/setting',
                name: 'setting',
                component: () => import('@/views/setting/index.vue'),
                meta: { title: '设置' }
            },
            {
                path: '/about',
                name: 'about',
                component: () => import('@/views/about/index.vue'),
                meta: { title: '关于' }
            },
            // 移动端专属页面（≤860px）
            {
                path: '/m/ledger',
                name: 'mLedger',
                component: () => import('@/views/mobile/LedgerPage.vue'),
                meta: { title: '账本', mobileTab: 'ledger' }
            },
            {
                path: '/m/assets',
                name: 'mAssets',
                component: () => import('@/views/mobile/AssetsPage.vue'),
                meta: { title: '资产', mobileTab: 'assets' }
            },
            {
                path: '/m/stats',
                name: 'mStats',
                component: () => import('@/views/mobile/StatsPage.vue'),
                meta: { title: '统计', mobileTab: 'stats' }
            },
            {
                path: '/m/more',
                name: 'mMore',
                component: () => import('@/views/mobile/MorePage.vue'),
                meta: { title: '更多', mobileTab: 'more' }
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

router.beforeEach((to) => {
    if (isMobile.value) {
        if (to.path === '/' || to.path === '/main') {
            return { path: '/m/ledger' };
        }
        return true;
    }
    if (to.path.startsWith('/m/')) {
        return { path: '/main' };
    }
    return true;
});

export default router;
