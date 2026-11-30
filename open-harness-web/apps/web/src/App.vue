<script setup lang="ts">
import { usePreferences } from './stores/preferences'
const preferences = usePreferences()
</script>

<template>
  <a class="skip-link" href="#main-content">跳到主要内容</a>
  <RouterView />
  <button class="theme-button icon-button" :aria-label="preferences.dark ? '切换浅色主题' : '切换深色主题'" @click="preferences.toggle">
    <i :class="['pi', preferences.dark ? 'pi-sun' : 'pi-moon']" aria-hidden="true"></i>
  </button>
</template>
