<script setup lang="ts">
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import { usePlatform } from '../stores/platform'
const platform = usePlatform(), router = useRouter()
async function create() { const id = await platform.createSession(); if (id) await router.push({ path: '/workspace', query: { session: id } }) }
async function leave() { try { await platform.logout(); await router.replace('/login') } catch { await platform.refresh() } }
</script>
<template>
  <div class="sidebar-content">
    <RouterLink class="brand" to="/workspace"><span class="brand-mark">O<span>h</span></span><span>OpenHarness<span class="brand-web">Web</span></span></RouterLink>
    <div class="sidebar-actions"><Button class="new-session" label="新建会话" icon="pi pi-plus" :loading="platform.creating" :disabled="!platform.authenticated" @click="create" /><button class="search-placeholder" disabled><i class="pi pi-search" aria-hidden="true"></i><span>搜索尚未接通</span></button></div>
    <div class="section-caption"><span>会话</span><span class="count-badge">{{ platform.sessions.length }}</span></div>
    <div v-if="!platform.sessions.length" class="sidebar-empty"><i class="pi pi-comments" aria-hidden="true"></i><p>还没有会话</p><span>新建一个会话，<br />从这里开始。</span></div>
    <nav v-else class="session-list" aria-label="已保存会话"><RouterLink v-for="session in platform.sessions" :key="session.id" :to="{ path: '/workspace', query: { session: session.id } }" :class="{ selected: platform.currentSession?.id === session.id }" class="session-item"><i class="pi pi-comment" aria-hidden="true"></i><span>{{ session.title }}<small>待连接 Codex</small></span></RouterLink></nav>
    <div class="sidebar-footer"><button class="preview-account account-logout" aria-label="退出登录" @click="leave"><span class="avatar"><i class="pi pi-user" aria-hidden="true"></i></span><span><strong>{{ platform.user?.username }}</strong><small>Web 账号 · 退出登录</small></span><i class="pi pi-sign-out trailing" aria-hidden="true"></i></button></div>
  </div>
</template>
