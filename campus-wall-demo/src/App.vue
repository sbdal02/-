<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import TabBar from './components/TabBar.vue'
import ToastHost from './components/ToastHost.vue'
import { refreshUnread, restoreSession } from './store'

const route = useRoute()
const isAdmin = computed(() => route.meta.layout === 'admin')
const showTab = computed(() => Boolean(route.meta.tab))
const tabHidden = ref(false)
const screenBodyRef = ref(null)
let unreadTimer = null
let lastScrollTop = 0
let scrollRaf = 0

function onScreenScroll() {
  if (!showTab.value || scrollRaf) return
  scrollRaf = window.requestAnimationFrame(() => {
    scrollRaf = 0
    const el = screenBodyRef.value
    if (!el) return
    const current = el.scrollTop
    const delta = current - lastScrollTop
    if (delta > 8 && current > 80) {
      tabHidden.value = true
    } else if (delta < -8 || current < 40) {
      tabHidden.value = false
    }
    lastScrollTop = current
  })
}

onMounted(() => {
  restoreSession()
  refreshUnread()
  unreadTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') refreshUnread()
  }, 10000)
})

watch(
  () => route.path,
  () => {
    refreshUnread()
    tabHidden.value = false
    lastScrollTop = 0
    nextTick(() => {
      if (screenBodyRef.value) screenBodyRef.value.scrollTop = 0
    })
  }
)

onBeforeUnmount(() => {
  if (unreadTimer) {
    window.clearInterval(unreadTimer)
    unreadTimer = null
  }
  if (scrollRaf) {
    window.cancelAnimationFrame(scrollRaf)
    scrollRaf = 0
  }
})
</script>

<template>
  <div v-if="isAdmin" class="admin-root">
    <router-view />
  </div>
  <div v-else class="stage">
    <div class="app-shell">
      <div ref="screenBodyRef" class="screen-body" :class="{ 'with-tab': showTab }" @scroll.passive="onScreenScroll">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </div>

      <TabBar v-if="showTab" :class="{ 'is-hidden': tabHidden }" />
    </div>
  </div>
  <ToastHost />
</template>

<style scoped>
.admin-root {
  min-height: 100vh;
  background: var(--c-bg);
}

.stage {
  min-height: 100dvh;
  display: flex;
  justify-content: center;
  background: var(--c-bg);
}

:root:not([data-theme='dark']) .stage {
  background:
    radial-gradient(900px 500px at 10% -10%, #d9f6f0 0%, transparent 60%),
    radial-gradient(700px 420px at 100% 110%, #dcefff 0%, transparent 55%),
    #e8f1f0;
}

.app-shell {
  position: relative;
  width: 100%;
  max-width: 480px;
  height: 100dvh;
  background: var(--c-bg);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 0 60px rgba(9, 52, 51, 0.1);
}

@media (max-width: 520px) {
  .stage {
    background: var(--c-bg);
  }

  .app-shell {
    max-width: none;
    box-shadow: none;
  }
}

.screen-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.screen-body.with-tab {
  padding-bottom: 98px;
}


</style>