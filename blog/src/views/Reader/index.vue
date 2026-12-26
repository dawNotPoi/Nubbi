<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { ArrowLeft, ArrowRight, ArrowUp, Link2, X } from "@lucide/vue";
import type { Heading, ReaderPost } from "../../contracts";
import { formatDate } from "../../format";
import { archiveHref } from "../../navigation";
import ReaderContents from "./ReaderContents.vue";
import SeriesContents from "./SeriesContents/index.vue";
import { seriesNavigation } from "./series";
import { useClipboard } from "./useClipboard";
import { useDiagrams } from "./useDiagrams";
import { useReadingPosition } from "./useReadingPosition";
import "./colors.css";
import "./layout.css";
import "./pager.css";
import "./prose.css";
import "./code.css";

const props = defineProps<{
  post: ReaderPost;
  html: string;
  headings: Heading[];
  back: string;
}>();

const article = useTemplateRef<HTMLElement>("article");
const body = useTemplateRef<HTMLElement>("body");
const dialog = useTemplateRef<HTMLDialogElement>("dialog");
const image = ref<{ src: string; alt: string }>();
const { activeId, progress } = useReadingPosition(article, body, props.headings);
const { copyLink, linkLabel, copyCode } = useClipboard();
useDiagrams(body);

const returnLabel = computed(() => props.back.startsWith("/blog") ? "返回文集" : "返回首页");
const series = computed(() => seriesNavigation(props.post, props.back));
const cover = computed(() => /^(?:https?:\/\/|\/(?![\\/]))/i.test(props.post.cover) ? props.post.cover : "");

/**
 * 只增强服务端生成的图文控件，保留超链接与脚注的原生导航。
 * @param event 正文中的鼠标、触摸或键盘点击。
 * @returns 无返回值。
 */
function handleAction(event: MouseEvent): void {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest("button");
  if (!button) return;
  if (button.hasAttribute("data-copy")) {
    const source = button.closest(".code-block")?.querySelector("pre code")?.textContent;
    if (source) void copyCode(button, source);
  }
  if (button.hasAttribute("data-zoom")) {
    const original = button.querySelector("img");
    if (!original) return;
    image.value = { src: original.currentSrc || original.src, alt: original.alt };
    dialog.value?.showModal();
  }
}
</script>

<template>
  <article
    id="reader-start" ref="article" class="reader"
    :class="{ 'reader-simple': !headings.length }" aria-labelledby="reader-title"
  >
    <header class="reader-intro">
      <div class="reader-links">
        <a :href="back"><ArrowLeft :size="16" aria-hidden="true" />{{ returnLabel }}</a>
        <button type="button" aria-live="polite" @click="copyLink">
          <Link2 :size="16" aria-hidden="true" />{{ linkLabel }}
        </button>
      </div>
      <h1 id="reader-title">{{ post.title }}</h1>
      <div class="reader-meta">
        <span v-if="post.author">{{ post.author }}</span>
        <time :datetime="post.date">{{ formatDate(post.date) }}</time>
        <span v-if="post.category">{{ post.category }}</span>
        <a v-for="tag in post.tags" :key="tag" :href="archiveHref({ tag })">
          <span aria-hidden="true">#</span>{{ tag }}
        </a>
      </div>
      <img v-if="cover" class="reader-cover" :src="cover" alt="" referrerpolicy="no-referrer">
      <SeriesContents v-if="series" :series="series" />
    </header>
    <ReaderContents :headings="headings" :active-id="activeId" :progress="progress" />
    <!-- 仅接受服务端 Markdown 渲染器输出，原始笔记和 HTML 不直接进入模板。 -->
    <div ref="body" class="reader-prose" @click="handleAction" v-html="html" />
    <nav v-if="series && (series.prev || series.next)" class="series-pager" aria-label="系列翻篇">
      <a v-if="series.prev" :href="series.prev.href" rel="prev">
        <span><ArrowLeft :size="17" aria-hidden="true" />上一篇</span>
        {{ series.prev.title }}
      </a>
      <a v-if="series.next" :href="series.next.href" rel="next">
        <span>下一篇<ArrowRight :size="17" aria-hidden="true" /></span>
        {{ series.next.title }}
      </a>
    </nav>
    <footer class="reader-links">
      <a :href="back"><ArrowLeft :size="16" aria-hidden="true" />{{ returnLabel }}</a>
      <a href="#reader-start">回到顶部<ArrowUp :size="16" aria-hidden="true" /></a>
    </footer>
    <dialog
      ref="dialog" aria-label="图片预览" class="reader-lightbox"
      @click.self="dialog?.close()" @close="image = undefined"
    >
      <button type="button" aria-label="关闭预览" autofocus @click="dialog?.close()">
        <X :size="22" aria-hidden="true" />
      </button>
      <figure v-if="image">
        <img :src="image.src" :alt="image.alt" referrerpolicy="no-referrer">
        <figcaption v-if="image.alt">{{ image.alt }}</figcaption>
      </figure>
    </dialog>
  </article>
</template>
