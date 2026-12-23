<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { ArrowUp, ChevronDown, List } from "@lucide/vue";
import type { Heading } from "../../contracts";
import "./contents.css";

const props = defineProps<{ headings: Heading[]; activeId: string; progress: number }>();
const current = computed(() => props.headings.find(heading => heading.id === props.activeId));
const firstLevel = computed(() => props.headings.reduce((min, heading) => Math.min(min, heading.level), 6));
const expanded = ref(false);
const root = useTemplateRef<HTMLElement>("root");
const trigger = useTemplateRef<HTMLButtonElement>("trigger");
const menu = useTemplateRef<HTMLElement>("menu");

/** 只滚动目录本身，正文始终交给浏览器的原生锚点和历史记录定位。 */
function revealCurrent(): void {
  const container = menu.value;
  const active = container?.querySelector<HTMLElement>('[aria-current="location"]');
  if (!container || !active || !container.clientHeight) return;
  const bounds = container.getBoundingClientRect();
  const rect = active.getBoundingClientRect();
  if (rect.top < bounds.top) container.scrollTop += rect.top - bounds.top;
  else if (rect.bottom > bounds.bottom) container.scrollTop += rect.bottom - bounds.bottom;
}

/**
 * 鼠标按下或键盘焦点离开目录时收起手机面板。
 * @param event 文档中的指针或焦点事件。
 * @returns 无返回值。
 */
function closeOutside(event: Event): void {
  if (expanded.value && event.target instanceof Node && !root.value?.contains(event.target)) {
    expanded.value = false;
  }
}

/** 键盘主动关闭时把焦点还给展开按钮。 */
function dismiss(): void {
  if (!expanded.value) return;
  expanded.value = false;
  trigger.value?.focus({ preventScroll: true });
}

watch([() => props.activeId, expanded], revealCurrent, { flush: "post" });
// 长标题或封面可能把触发器推到屏幕底部，仅在首次展开时为目录让出可见空间。
watch(expanded, visible => {
  if (!visible || !menu.value) return;
  const overlap = menu.value.getBoundingClientRect().bottom - window.innerHeight;
  if (overlap > 0) window.scrollBy({ top: overlap + 12, behavior: "instant" });
}, { flush: "post" });
onMounted(() => {
  document.addEventListener("pointerdown", closeOutside);
  document.addEventListener("focusin", closeOutside);
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", closeOutside);
  document.removeEventListener("focusin", closeOutside);
});
</script>

<template>
  <aside ref="root" class="reader-contents" :data-expanded="expanded" @keydown.esc="dismiss">
    <div v-if="headings.length" class="contents-bar">
      <span class="contents-title">本文目录</span>
      <button
        ref="trigger" class="contents-toggle" type="button"
        :aria-expanded="expanded" aria-controls="reader-sections" aria-label="本文目录"
        @click="expanded = !expanded"
      >
        <List :size="16" aria-hidden="true" />
        <span>{{ current?.text || "本文目录" }}</span>
        <ChevronDown :size="14" aria-hidden="true" />
      </button>
      <span class="contents-progress" aria-hidden="true">{{ progress }}%</span>
    </div>
    <div class="contents-track" role="progressbar" aria-label="阅读进度" :aria-valuenow="progress">
      <span :style="{ transform: `scaleX(${progress / 100})` }" />
    </div>
    <nav v-if="headings.length" id="reader-sections" ref="menu" aria-label="本文目录">
      <a
        v-for="heading in headings" :key="heading.id" :href="`#${heading.id}`"
        :style="{ paddingInlineStart: `${Math.min(heading.level - firstLevel, 3) + 1}em` }"
        :aria-current="activeId === heading.id ? 'location' : undefined"
        @click="expanded = false"
      >
        {{ heading.text }}
      </a>
    </nav>
    <a v-if="headings.length" class="contents-top" href="#reader-start">
      <ArrowUp :size="14" aria-hidden="true" />回到顶部
    </a>
  </aside>
</template>
