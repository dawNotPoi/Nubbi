<script setup lang="ts">
import { ArrowLeft, ArrowRight, ChevronDown, X } from "@lucide/vue";
import { type Filters, type PostPage, PAGE_SIZE } from "../../contracts";
import { archiveHref, MAX_PAGE, postHref } from "../../navigation";
import { formatDate } from "../../format";
import "./style.css";

const { posts, filters } = defineProps<{ posts: PostPage; filters: Filters }>();
const pages = Math.min(MAX_PAGE, Math.ceil(posts.total / PAGE_SIZE));

/** 切换排序时保留当前关键词和标签，回到首屏。 */
function reorder(event: Event): void {
  if (!(event.target instanceof HTMLSelectElement)) return;
  const order = event.target.value;
  if (order === "newest" || order === "oldest" || order === "updated") {
    location.assign(archiveHref({ ...filters, page: 1, order }));
  }
}
</script>

<template>
  <div class="archive wrap">
    <div class="collection-head">
      <h1>文集 <span>{{ posts.total }} 篇</span></h1>
      <label v-if="posts.total" class="sort">
        <select aria-label="文章排序" :value="filters.order" @change="reorder">
          <option value="newest">最新发布</option>
          <option value="oldest">最早发布</option>
          <option value="updated">最近更新</option>
        </select>
        <ChevronDown :size="15" aria-hidden="true" />
      </label>
    </div>
    <div v-if="filters.q || filters.tag" class="conditions">
      <a
        v-if="filters.q" :href="archiveHref({ ...filters, page: 1, q: '' })"
        :aria-label="'取消搜索 ' + filters.q"
      >
        “{{ filters.q }}” <X :size="15" aria-hidden="true" />
      </a>
      <a
        v-if="filters.tag" :href="archiveHref({ ...filters, page: 1, tag: '' })"
        :aria-label="'取消标签 ' + filters.tag"
      >
        #{{ filters.tag }} <X :size="15" aria-hidden="true" />
      </a>
    </div>
    <article v-for="post in posts.items" :key="post.id" class="entry">
      <h2><a :href="postHref(post.id, filters)">{{ post.title }}</a></h2>
      <p v-if="post.excerpt">{{ post.excerpt }}</p>
      <div class="entry-details">
        <time v-if="filters.order === 'updated'" :datetime="post.updatedAt">
          {{ formatDate(post.updatedAt) }} 更新
        </time>
        <time v-else :datetime="post.date">{{ formatDate(post.date) }}</time>
        <span v-if="post.category">{{ post.category }}</span>
        <a v-for="tag in post.tags" :key="tag" :href="archiveHref({ tag })">#{{ tag }}</a>
      </div>
    </article>
    <div v-if="!posts.items.length" class="archive-empty">
      <p v-if="filters.page > 1">这一页没有文章。</p>
      <p v-else-if="filters.q || filters.tag">没有匹配的文章。</p>
      <p v-else>还没有公开文章。</p>
      <a v-if="filters.page > 1 || filters.q || filters.tag" href="/blog" class="text-link">
        <ArrowLeft :size="16" aria-hidden="true" />查看全部
      </a>
    </div>
    <nav v-else-if="pages > 1" class="pagination" aria-label="分页">
      <a v-if="filters.page > 1" class="text-link" :href="archiveHref({ ...filters, page: filters.page - 1 })">
        <ArrowLeft :size="16" aria-hidden="true" />上一页
      </a>
      <span>{{ filters.page }} / {{ pages }}</span>
      <a v-if="filters.page < pages" class="text-link" :href="archiveHref({ ...filters, page: filters.page + 1 })">
        下一页<ArrowRight :size="16" aria-hidden="true" />
      </a>
    </nav>
  </div>
</template>
