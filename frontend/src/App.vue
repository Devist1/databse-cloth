<template>
  <header class="site-header">
    <div class="header-inner">
      <router-link to="/closet" class="brand">
        <svg class="brand-mark" viewBox="0 0 28 20" fill="none" aria-hidden="true">
          <path d="M14 10C10.5 6.2 5.2 4.4 3.5 7.2C2 9.7 6.8 12.6 14 10Z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M14 10C17.5 6.2 22.8 4.4 24.5 7.2C26 9.7 21.2 12.6 14 10Z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M14 10C12.2 13.2 9.4 16.5 6.8 18" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
          <path d="M14 10C15.8 13.2 18.6 16.5 21.2 18" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
          <circle cx="14" cy="10" r="1.4" fill="currentColor"/>
        </svg>
        <span class="brand-text">
          <span class="brand-cn">衣序</span>
          <span class="brand-en">Ma Garde-Robe</span>
        </span>
      </router-link>

      <nav class="main-nav" aria-label="主导航">
        <router-link to="/closet" class="nav-tab" :class="{ 'is-active': isClosetActive }">
          <span class="nav-cn">衣橱</span>
          <span class="nav-en">Closet</span>
        </router-link>
        <router-link to="/lookbook" class="nav-tab" :class="{ 'is-active': isLookbookActive }">
          <span class="nav-cn">搭配册</span>
          <span class="nav-en">Lookbook</span>
        </router-link>
      </nav>

      <div>
        <button type="button" class="btn btn-primary" @click="router.push('/clothes/new')">
          <svg class="icon-sm" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 3.2V12.8M3.2 8H12.8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
          </svg>
          <span>新增衣物</span>
        </button>
      </div>
    </div>
  </header>

  <main class="app-main">
    <router-view />
  </main>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();

const isLookbookActive = computed(() =>
  ['lookbook', 'outfit-new', 'outfit-edit'].includes(route.name)
);

const isClosetActive = computed(() => !isLookbookActive.value);
</script>
