<script setup>
import { state } from '../store'
</script>

<template>
  <div class="toast-host">
    <transition-group name="toast">
      <div
        v-for="toast in state.toasts"
        :key="toast.id"
        class="toast"
        :class="toast.type"
      >
        <span class="dot"></span>
        {{ toast.message }}
      </div>
    </transition-group>
  </div>
</template>

<style scoped>
.toast-host {
  position: fixed;
  top: 44%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 999;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.toast {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 11px 16px;
  border-radius: 12px;
  background: rgba(16, 48, 47, 0.92);
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  box-shadow: 0 14px 34px rgba(9, 52, 51, 0.3);
  backdrop-filter: blur(8px);
}

.toast.error {
  background: rgba(185, 28, 28, 0.94);
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #6ee7d7;
}

.toast.error .dot {
  background: #fecaca;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>