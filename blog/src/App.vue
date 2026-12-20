<script setup lang="ts">
import type { Site } from "./contracts";
import SiteHeader from "./components/SiteHeader/index.vue";
import Home from "./views/Home/index.vue";
import Archive from "./views/Archive/index.vue";
import Reader from "./views/Reader/index.vue";
import { ArrowUp, CloudOff, Compass } from "@lucide/vue";

const { site } = defineProps<{ site: Site }>();
const { page } = site;
</script>

<template>
  <a class="skip" href="#content">跳到正文</a>
  <SiteHeader :name="site.name" :section="page.kind" />
  <main id="content" tabindex="-1">
    <Home
      v-if="page.kind === 'home'" :name="site.name" :description="site.description"
      :items="page.items" :profile="page.profile"
    />
    <Archive v-else-if="page.kind === 'archive'" :posts="page.posts" :filters="page.filters" />
    <Reader
      v-else-if="page.kind === 'reader'" :post="page.post"
      :headings="page.headings" :html="page.html" :back="page.back"
    />
    <div v-else class="notice wrap">
      <template v-if="page.kind === 'missing'">
        <Compass :size="32" aria-hidden="true" />
        <h1>找不到这一页</h1>
        <a href="/blog">去文集看看</a>
      </template>
      <template v-else>
        <CloudOff :size="32" aria-hidden="true" />
        <h1>暂时读不到文章</h1>
        <a href="">重新加载</a>
      </template>
    </div>
  </main>
  <footer class="site-footer wrap">
    <span>© {{ site.year }} {{ site.name }}</span>
    <a v-if="page.kind !== 'reader'" class="icon-link" href="#app" aria-label="回到顶部">
      <ArrowUp :size="17" aria-hidden="true" />
    </a>
  </footer>
</template>

<style scoped>
.skip { position: fixed; z-index: 20; background: var(--page); padding: 10px; }
.skip:not(:focus) { transform: translateY(-120%); }
#content { scroll-margin-top: var(--header-height); outline: none; }
.site-footer {
  color: var(--subtle);
  font-size: 13px;
  padding-block: 36px calc(28px + env(safe-area-inset-bottom));
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  overflow-wrap: anywhere;
}
.notice {
  display: grid;
  min-height: 56dvh;
  place-content: center;
  justify-items: center;
  gap: 16px;
}
.notice svg, .notice a { color: var(--accent); }
.notice h1 { font-size: 24px; font-weight: 500; }
.notice a { display: grid; align-items: center; min-height: 44px; }
</style>
