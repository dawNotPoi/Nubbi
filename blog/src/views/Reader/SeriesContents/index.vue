<script setup lang="ts">
import { ChevronDown, Library } from "@lucide/vue";
import { onMounted, useTemplateRef } from "vue";
import type { SeriesNavigation } from "../series";
import "./style.css";

defineProps<{ series: SeriesNavigation }>();
const details = useTemplateRef<HTMLDetailsElement>("details");

// 无脚本时仍可直接操作原生折叠控件。桌面展开目录，手机仅展示名称和进度。
onMounted(() => {
  if (details.value && window.matchMedia("(min-width: 768px)").matches) details.value.open = true;
});
</script>

<template>
  <nav class="series-contents" aria-label="系列文章">
    <details ref="details">
      <summary>
        <Library :size="17" aria-hidden="true" />
        <strong>{{ series.name }}</strong>
        <span>{{ series.progress }}</span>
        <ChevronDown :size="16" aria-hidden="true" />
      </summary>
      <ol>
        <li v-for="(item, index) in series.items" :key="item.id">
          <a :href="item.href" :aria-current="index === series.current ? 'page' : undefined">
            <span aria-hidden="true">{{ item.number }}</span>{{ item.title }}
          </a>
        </li>
      </ol>
    </details>
  </nav>
</template>
