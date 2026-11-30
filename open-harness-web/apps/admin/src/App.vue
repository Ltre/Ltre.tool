<script setup lang="ts">
import { ref, watch } from 'vue'
const dark = ref(localStorage.getItem('ohw:admin-theme') === 'dark')
watch(dark, value => { document.documentElement.classList.toggle('dark', value); document.documentElement.style.colorScheme = value ? 'dark' : 'light'; localStorage.setItem('ohw:admin-theme', value ? 'dark' : 'light') }, { immediate: true })
</script>
<template><a class="skip-link" href="#main-content">跳到主要内容</a><RouterView /><button class="theme-button icon-button" :aria-label="dark ? '切换浅色主题' : '切换深色主题'" @click="dark = !dark"><i :class="['pi', dark ? 'pi-sun' : 'pi-moon']" aria-hidden="true"></i></button></template>
