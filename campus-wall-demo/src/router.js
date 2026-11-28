import { createRouter, createWebHashHistory } from 'vue-router'
import { currentUser } from './store'

import LoginView from './views/LoginView.vue'
import OnboardingView from './views/OnboardingView.vue'
import HomeView from './views/HomeView.vue'
import ChannelsView from './views/ChannelsView.vue'
import PublishView from './views/PublishView.vue'
import PostDetailView from './views/PostDetailView.vue'
import MessagesView from './views/MessagesView.vue'
import ProfileView from './views/ProfileView.vue'
import ProfileEditView from './views/ProfileEditView.vue'
import MyPostsView from './views/MyPostsView.vue'
import FeedbackView from './views/FeedbackView.vue'
import AboutView from './views/AboutView.vue'
import SettingsView from './views/SettingsView.vue'
import AccountSecurityView from './views/AccountSecurityView.vue'
import StorageView from './views/StorageView.vue'
import DisplayView from './views/DisplayView.vue'
import LanguageView from './views/LanguageView.vue'
import ThemeView from './views/ThemeView.vue'
import ModelConfigView from './views/ModelConfigView.vue'
import AgentSettingsView from './views/AgentSettingsView.vue'
import DevicesView from './views/DevicesView.vue'
import SearchView from './views/SearchView.vue'
import OfficialMessagesView from './views/OfficialMessagesView.vue'
import InteractionsView from './views/InteractionsView.vue'
import CommunityRulesView from './views/CommunityRulesView.vue'
import FavoritesView from './views/FavoritesView.vue'
import PrivacyView from './views/PrivacyView.vue'
import FriendsView from './views/FriendsView.vue'
import FriendChatView from './views/FriendChatView.vue'
import FriendProfileView from './views/FriendProfileView.vue'
import AgentView from './views/AgentView.vue'
import MarketView from './views/MarketView.vue'

import AdminLayout from './views/admin/AdminLayout.vue'
import AdminDashboard from './views/admin/AdminDashboard.vue'

import AdminContent from './views/admin/AdminContent.vue'
import AdminUsers from './views/admin/AdminUsers.vue'
import AdminFeedback from './views/admin/AdminFeedback.vue'
import AdminLogsView from './views/admin/AdminLogsView.vue'

const routes = [
  { path: '/', redirect: '/m/home' },
  { path: '/m/login', component: LoginView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/onboarding', component: OnboardingView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/home', component: HomeView, meta: { layout: 'mobile', tab: true, tabKey: 'home' } },
  { path: '/m/channels', component: ChannelsView, meta: { layout: 'mobile', tab: true, tabKey: 'channels' } },
  { path: '/m/agent', component: AgentView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/market', component: MarketView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/publish', component: PublishView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/post/:id', component: PostDetailView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/messages', component: MessagesView, meta: { layout: 'mobile', tab: true, tabKey: 'messages' } },
  { path: '/m/profile', component: ProfileView, meta: { layout: 'mobile', tab: true, tabKey: 'profile' } },
  { path: '/m/profile/edit', component: ProfileEditView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/profile/posts', component: MyPostsView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/feedback', component: FeedbackView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/about', component: AboutView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/settings', component: SettingsView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/settings/account', component: AccountSecurityView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/settings/devices', component: DevicesView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/settings/storage', component: StorageView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/settings/display', component: DisplayView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/settings/language', component: LanguageView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/theme', component: ThemeView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/agent/models/:key', component: ModelConfigView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/agent/settings', component: AgentSettingsView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/search', component: SearchView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/notices', component: OfficialMessagesView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/interactions', component: InteractionsView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/rules', component: CommunityRulesView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/favorites', component: FavoritesView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/privacy', component: PrivacyView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/friends', component: FriendsView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/friends/:id', component: FriendChatView, meta: { layout: 'mobile', tab: false } },
  { path: '/m/friends/:id/profile', component: FriendProfileView, meta: { layout: 'mobile', tab: false } },
  {
    path: '/admin',
    component: AdminLayout,
    meta: { layout: 'admin' },
    children: [
      { path: '', redirect: '/admin/dashboard' },
      { path: 'dashboard', component: AdminDashboard, meta: { title: '运营概览' } },

      { path: 'content', component: AdminContent, meta: { title: '内容管理' } },
      { path: 'users', component: AdminUsers, meta: { title: '用户管理' } },
      { path: 'feedback', component: AdminFeedback, meta: { title: '意见反馈' } },
      { path: 'logs', component: AdminLogsView, meta: { title: '操作日志' } }
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/m/home' }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})

router.beforeEach((to) => {
  const token = localStorage.getItem('qh_token')
  const isAuthPage = to.path === '/m/login'
  const isOnboarding = to.path === '/m/onboarding'
  const isMobile = to.path.startsWith('/m/')
  if (isMobile && !isAuthPage && !token) return '/m/login'
  if (isAuthPage && token) return '/m/home'

  if (isOnboarding && currentUser.profileCompleted) return '/m/home'
  return true
})

export default router