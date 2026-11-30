<script setup lang="ts">
import Button from 'primevue/button'
import { usePlatform } from '../stores/platform'
const platform = usePlatform()
</script>
<template>
  <div class="connection-status" aria-live="polite">
    <span class="status-dot" :class="{ online: platform.health, offline: platform.error }"></span>
    <span v-if="platform.loading">正在检查服务</span>
    <span v-else-if="platform.error">服务连接失败</span>
    <span v-else-if="platform.health">工作台服务在线</span>
    <span v-else>服务尚未连接</span>
    <Button class="icon-button small" text rounded aria-label="重新检查服务" :disabled="platform.loading" @click="platform.refresh">
      <i class="pi pi-refresh" aria-hidden="true"></i>
    </Button>
  </div>
  <p v-if="platform.error" class="error-text" role="alert">{{ platform.error }}</p>
</template>
