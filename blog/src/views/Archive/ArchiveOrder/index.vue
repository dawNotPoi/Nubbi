<script setup lang="ts">
import { Check, ChevronDown } from "@lucide/vue";
import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import type { Filters } from "../../../contracts";
import { archiveHref } from "../../../navigation";
import "./style.css";

const { filters } = defineProps<{ filters: Filters }>();
const orders = {
  newest: "最新发布",
  oldest: "最早发布",
  updated: "最近更新",
} satisfies Record<Filters["order"], string>;
const root = useTemplateRef<HTMLDetailsElement>("root");

/**
 * 外部点击或 Tab 离开时收起，不抢回目标焦点。
 * @param event 当前指针或焦点事件。
 * @returns 无返回值。
 */
function closeOutside(event: Event): void {
  const menu = root.value;
  if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
}

/**
 * 链接保留 Tab、回车和浏览器菜单。方向键从当前项开始，Esc 回到触发器。
 * @param event 排序控件内部按键。
 * @returns 无返回值。
 */
function handleKey(event: KeyboardEvent): void {
  const menu = root.value;
  if (!menu || event.isComposing) return;
  if (event.key === "Escape" && menu.open) {
    event.preventDefault();
    menu.open = false;
    menu.querySelector("summary")?.focus();
    return;
  }
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  event.preventDefault();
  const links = [...menu.querySelectorAll("a")];
  const index = links.findIndex(link => link === event.target);
  const step = event.key === "ArrowDown" ? 1 : -1;
  menu.open = true;
  const next = index === -1 ? links.find(link => link.hasAttribute("aria-current"))
    : links[(index + step + links.length) % links.length];
  next?.focus();
}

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
  <details ref="root" class="archive-order" @keydown="handleKey">
    <summary :aria-label="'文章排序，' + orders[filters.order]">
      {{ orders[filters.order] }}<ChevronDown :size="16" aria-hidden="true" />
    </summary>
    <nav aria-label="文章排序">
      <a
        v-for="(label, order) in orders" :key="order"
        :href="archiveHref({ ...filters, page: 1, order })"
        :aria-current="filters.order === order ? 'true' : undefined"
      >
        {{ label }}<Check v-if="filters.order === order" :size="16" aria-hidden="true" />
      </a>
    </nav>
  </details>
</template>
