<script setup lang="ts">
import { Moon, Sun } from "@lucide/vue";
import type { Page } from "../../contracts";
import { useTheme } from "./useTheme";
import SearchDialog from "./SearchDialog.vue";

defineProps<{ name: string; section: Page["kind"] }>();
const toggle = useTheme();
</script>

<template>
  <header class="site-header">
    <div class="bar wrap">
      <a href="/" class="brand" :aria-label="name + ' 首页'">
        <img src="/dawn-avatar.jpg" width="34" height="34" alt="">
        <span>{{ name }}</span>
      </a>
      <nav aria-label="主导航">
        <a href="/" :aria-current="section === 'home' ? 'page' : undefined">首页</a>
        <a href="/blog" :aria-current="section === 'archive' || section === 'reader' ? 'page' : undefined">文集</a>
      </nav>
      <div class="actions">
        <SearchDialog />
        <button type="button" class="icon-link theme" aria-label="切换明暗主题" @click="toggle">
          <Moon class="moon" :size="19" aria-hidden="true" />
          <Sun class="sun" :size="20" aria-hidden="true" />
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 10;
  background: var(--page);
  padding-top: env(safe-area-inset-top);
  height: var(--header-height);
}
.bar {
  height: 100%;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
}
.brand, nav, .actions { display: flex; align-items: center; }
.brand {
  gap: 11px;
  width: fit-content;
  max-width: 100%;
  min-width: 0;
  min-height: 44px;
  font: 600 24px/1.15 var(--serif);
  letter-spacing: -.025em;
}
.brand span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.brand img { border-radius: 50%; transition: transform .28s var(--ease); }
nav { gap: 18px; font-size: 15px; }
nav a {
  position: relative;
  text-align: center;
  padding: 10px 12px;
  color: var(--secondary);
}
nav a[aria-current] { color: var(--accent); font-weight: 600; }
nav a[aria-current]::after {
  content: "";
  position: absolute;
  width: 15px;
  height: 3px;
  bottom: 3px;
  border-radius: 5px;
  background: var(--sky);
  left: calc(50% - 7.5px);
}
.actions { justify-self: end; gap: 2px; }
.sun, [data-theme="dark"] .moon { display: none; }
[data-theme="dark"] .sun { display: block; }
@media (hover: hover) {
  nav a:hover { color: var(--accent); }
  @media (prefers-reduced-motion: no-preference) {
    .brand:hover img { transform: rotate(-10deg); }
    .theme:hover svg { transform: rotate(12deg); }
  }
}
@media (max-width: 620px) {
  .bar { width: calc(100% - 28px); grid-template-columns: minmax(0, 1fr) auto auto; gap: 10px; }
  .brand { gap: 8px; font-size: 21px; }
  .brand img { width: 30px; height: 30px; }
  nav { gap: 2px; font-size: 14px; }
  nav a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    min-height: 44px;
    padding-inline: 9px;
  }
  .actions { gap: 0; }
}
@media (max-width: 354px) {
  .brand { min-width: 44px; justify-content: center; }
  .brand span { display: none; }
}
</style>
