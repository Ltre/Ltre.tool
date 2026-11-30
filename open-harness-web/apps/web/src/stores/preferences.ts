import { ref, watch } from 'vue'
import { defineStore } from 'pinia'

export const usePreferences = defineStore('preferences', () => {
  const saved = localStorage.getItem('ohw:theme')
  const dark = ref(saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches)
  watch(dark, value => {
    document.documentElement.classList.toggle('dark', value)
    document.documentElement.style.colorScheme = value ? 'dark' : 'light'
    localStorage.setItem('ohw:theme', value ? 'dark' : 'light')
  }, { immediate: true })
  return { dark, toggle: () => { dark.value = !dark.value } }
})
