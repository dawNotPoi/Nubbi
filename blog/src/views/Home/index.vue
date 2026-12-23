<script setup lang="ts">
import { ArrowRight, ArrowUpRight, Feather } from "@lucide/vue";
import type { PostSummary } from "../../contracts";
import { postHref } from "../../navigation";
import { numericDate } from "../../format";
import "./intro.css";
import "./recent.css";

defineProps<{ name: string; description: string; items: PostSummary[]; profile: string }>();
</script>

<template>
  <div class="home wrap">
    <section class="intro" aria-labelledby="greeting">
      <div class="intro-copy">
        <h1 id="greeting">
          Hi, I’m <em>{{ name }}.<svg viewBox="0 0 140 14" aria-hidden="true">
            <path d="M2 11 Q54 -1 137 5 Q65 4 17 13" />
          </svg></em>
        </h1>
        <p>{{ description }}</p>
        <a v-if="profile" :href="profile" class="text-link profile" target="_blank" rel="noopener noreferrer">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 .7A11.6 11.6 0 0 0 8.3 23.3c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.5-1.4-1.3-1.8-1.3-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.9 1.2 1.9 1.2 1 1.8 2.7 1.3 3.4 1a2.6 2.6 0 0 1 .7-1.6c-2.6-.3-5.4-1.3-5.4-5.8 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.9 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.7.8 1.2 1.8 1.2 3.1 0 4.5-2.8 5.5-5.4 5.8.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.6 11.6 0 0 0 12 .7Z" />
          </svg>
          GitHub <ArrowUpRight :size="14" aria-hidden="true" />
        </a>
      </div>
      <div class="coast" aria-hidden="true" />
    </section>
    <section class="recent" aria-labelledby="recent">
      <div class="section-head">
        <h2 id="recent"><Feather :size="22" aria-hidden="true" />最近文章</h2>
        <a href="/blog" class="text-link">全部文章 <ArrowRight :size="16" aria-hidden="true" /></a>
      </div>
      <ol v-if="items.length" class="recent-list">
        <li v-for="(post, i) in items" :key="post.id">
          <a :href="postHref(post.id)" class="recent-link">
            <span class="number" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="post-name">{{ post.title }}</span>
            <span v-if="post.category || post.tags[0]" class="category">{{ post.category || post.tags[0] }}</span>
            <time :datetime="post.date">{{ numericDate(post.date) }}</time>
            <ArrowUpRight :size="17" class="open-post" aria-hidden="true" />
          </a>
        </li>
      </ol>
      <p v-else class="empty">还没有公开文章。</p>
    </section>
  </div>
</template>
