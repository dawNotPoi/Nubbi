<script setup lang="ts">
import { onMounted, onUnmounted, ref, useTemplateRef, watch } from "vue";
import { ArrowRight, Search, X } from "@lucide/vue";
import type { SearchMatch } from "../../contracts";
import { archiveHref, postHref } from "../../navigation";
import { formatDate } from "../../format";

const dialog = useTemplateRef<HTMLDialogElement>("dialog");
const input = useTemplateRef<HTMLInputElement>("input");
const query = ref("");
const open = ref(false);
const loading = ref(false);
const failed = ref(false);
const results = ref<SearchMatch[]>([]);

/** 展示原生对话框，由浏览器约束焦点并处理 Esc。 */
function show(): void {
  dialog.value?.showModal();
  open.value = true;
  input.value?.focus();
}

/** 桌面键盘快捷键，只在没有其他模态窗口时接管。 */
function shortcut(event: KeyboardEvent): void {
  if (event.isComposing || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
  if (document.querySelector("dialog[open]")) return;
  event.preventDefault();
  show();
}

/**
 * 在输入框与真实文章链接之间移动焦点，保留 Enter 打开、Tab 离开的浏览器行为。
 * @param event 弹层内的按键。
 * @returns 无返回值。
 */
function moveFocus(event: KeyboardEvent): void {
  if (event.isComposing || !dialog.value || !input.value) return;
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const targets = [input.value, ...dialog.value.querySelectorAll<HTMLAnchorElement>(".matches a")];
  if (targets.length < 2) return;
  const index = targets.findIndex(element => element === event.target);
  if (index < 0) return;
  event.preventDefault();
  const delta = event.key === "ArrowDown" ? 1 : -1;
  targets[(index + delta + targets.length) % targets.length].focus();
}

onMounted(() => window.addEventListener("keydown", shortcut));
onUnmounted(() => window.removeEventListener("keydown", shortcut));

watch([open, query], ([visible, text], _, cleanup) => {
  if (!visible) return;
  loading.value = true;
  failed.value = false;
  const request = new AbortController();
  const timeout = window.setTimeout(async () => {
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(text.trim())}`, { signal: request.signal });
      if (!response.ok) throw new Error();
      const items: SearchMatch[] = await response.json();
      if (!request.signal.aborted) results.value = items;
    } catch {
      if (!request.signal.aborted) failed.value = true;
    } finally {
      if (!request.signal.aborted) loading.value = false;
    }
  }, text ? 200 : 0);
  cleanup(() => {
    clearTimeout(timeout);
    request.abort();
  });
});
</script>

<template>
  <button
    class="icon-link" type="button" aria-label="搜索文章" aria-haspopup="dialog"
    aria-keyshortcuts="Control+k Meta+k" @click="show"
  >
    <Search :size="20" aria-hidden="true" />
  </button>
  <dialog ref="dialog" aria-label="搜索文章" @close="open = false" @click.self="dialog?.close()" @keydown="moveFocus">
    <div class="box">
      <form action="/blog" role="search">
        <Search :size="19" aria-hidden="true" />
        <input
          ref="input" v-model="query" name="q" aria-label="搜标题或标签" autofocus
          placeholder="搜标题或标签" maxlength="100" enterkeyhint="search" autocomplete="off"
        >
        <button type="button" class="icon-link" aria-label="关闭搜索" @click="dialog?.close()">
          <X :size="20" aria-hidden="true" />
        </button>
      </form>
      <div class="matches" aria-live="polite" :aria-busy="loading">
        <p v-if="loading">查找中…</p>
        <p v-else-if="failed">暂时无法搜索，请稍后再试。</p>
        <p v-else-if="!results.length">{{ query ? "没有匹配的文章" : "还没有文章" }}</p>
        <template v-else>
          <p>{{ query ? "匹配文章" : "最近文章" }}</p>
          <a v-for="item in results" :key="item.id" :href="postHref(item.id, { q: query.trim() })">
            <span>{{ item.title }}</span>
            <time :datetime="item.date">{{ formatDate(item.date) }}</time>
          </a>
        </template>
      </div>
      <a :href="archiveHref({ q: query.trim() })" class="text-link">
        {{ query ? "查看全部结果" : "浏览文集" }} <ArrowRight :size="16" aria-hidden="true" />
      </a>
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(560px, calc(100vw - 28px));
  max-width: none;
  max-height: 76dvh;
  margin: min(13dvh, 104px) auto auto;
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 0;
  background: var(--surface);
  color: var(--ink);
  box-shadow: var(--shadow);
  overscroll-behavior: contain;
}
dialog::backdrop { background: var(--overlay); }
.box { padding: 14px 14px 8px; }
form {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 2px 2px 14px;
  color: var(--secondary);
  border: 1px solid var(--line);
  border-radius: 11px;
  background: var(--muted);
  transition: background-color .16s, box-shadow .16s, border-color .16s;
}
input { flex: 1; min-height: 44px; outline: none; background: none; border: none; color: var(--ink); }
form:focus-within {
  background: var(--surface);
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
  color: var(--accent);
}
.icon-link { border-radius: 9px; }
.matches { padding-block: 6px 12px; border-bottom: 1px solid var(--line); }
.matches p, time { font-size: 13px; color: var(--subtle); }
.matches p { padding: 12px 10px 6px; }
.matches p:only-child { padding-block: 24px 18px; text-align: center; }
.matches a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  padding: 8px 10px;
  border-radius: 9px;
  gap: 18px;
  font-size: 15px;
  overflow-wrap: anywhere;
}
.matches a:hover, .matches a:focus-visible { background: var(--accent-soft); color: var(--accent); }
time { white-space: nowrap; }
.box > a { margin-top: 6px; padding-inline: 10px; border-radius: 8px; color: var(--accent); }
.box > a:is(:hover, :focus-visible) { background: var(--muted); }
@media (max-width: 500px) {
  dialog { margin-top: 6dvh; max-height: 86dvh; }
  time { display: none; }
}
</style>
