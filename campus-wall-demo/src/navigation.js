const PARENT_MAP = {
  '/m/agent': '/m/home',
  '/m/market': '/m/home',
  '/m/search': '/m/home',
  '/m/publish': '/m/home',
  '/m/profile/edit': '/m/profile',
  '/m/profile/posts': '/m/profile',
  '/m/favorites': '/m/profile',
  '/m/settings': '/m/profile',
  '/m/about': '/m/settings',
  '/m/feedback': '/m/settings',
  '/m/rules': '/m/settings',
  '/m/privacy': '/m/settings',
  '/m/settings/account': '/m/settings',
  '/m/settings/devices': '/m/settings',
  '/m/settings/storage': '/m/settings',
  '/m/settings/display': '/m/settings',
  '/m/settings/language': '/m/settings',
  '/m/theme': '/m/settings/display',
  '/m/agent/settings': '/m/agent',
  '/m/notices': '/m/messages',
  '/m/interactions': '/m/messages',
  '/m/friends': '/m/messages',
  '/admin/dashboard': '/m/profile',
  '/admin/content': '/admin/dashboard',
  '/admin/users': '/admin/dashboard',
  '/admin/feedback': '/admin/dashboard',
  '/admin/logs': '/admin/dashboard'
}

const DYNAMIC_PARENTS = [
  [/^\/m\/friends\/([^/]+)\/profile$/, (m) => `/m/friends/${m[1]}`],
  [/^\/m\/friends\/([^/]+)$/, () => '/m/friends'],
  [/^\/m\/agent\/models\/[^/]+$/, () => '/m/agent'],
  [/^\/m\/post\/[^/]+$/, () => '/m/home']
]

export function backTarget(path) {
  if (PARENT_MAP[path]) return PARENT_MAP[path]
  for (const [pattern, resolve] of DYNAMIC_PARENTS) {
    const matched = path.match(pattern)
    if (matched) return resolve(matched)
  }
  return '/m/home'
}

function statePath(url) {
  if (!url) return ''
  const index = url.indexOf('#')
  return index >= 0 ? url.slice(index + 1) : url
}

export function smartBack(router) {
  const route = router.currentRoute.value
  if (route.meta && route.meta.tab) return
  if (route.path.startsWith('/admin')) {
    router.replace(route.path === '/admin/dashboard' ? '/m/profile' : '/admin/dashboard')
    return
  }
  const previous = statePath(window.history.state && window.history.state.back)
  if (previous && previous !== route.fullPath && previous.startsWith('/m/')) {
    router.back()
    return
  }
  router.replace(backTarget(route.path))
}