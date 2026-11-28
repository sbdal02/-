<script setup>
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import TabBar from './components/TabBar.vue'
import ToastHost from './components/ToastHost.vue'
import { refreshUnread, restoreSession } from './store'

const route = useRoute()
const isAdmin = computed(() => route.meta.layout === 'admin')
const showTab = computed(() => Boolean(route.meta.tab))
let unreadTimer = null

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
  }
)

onBeforeUnmount(() => {
  if (unreadTimer) {
    window.clearInterval(unreadTimer)
    unreadTimer = null
  }
})
</script>

<template>
  <div v-if="isAdmin" class="admin-root">
    <router-view />
  </div>
  <div v-else class="stage">
    <div class="app-shell">
      <div class="screen-body" :class="{ 'with-tab': showTab }">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </div>

      <TabBar v-if="showTab" />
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