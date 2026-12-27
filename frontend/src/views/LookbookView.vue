<template>
  <div class="closet-layout">
    <FilterRail
      :filters="filters"
      placeholder="搭配名 / 单品 / 标签"
      @change="scheduleFetch"
      @reset="resetFilters"
    />

    <section class="collection-col">
      <div class="collection-bar">
        <div class="collection-title-wrap">
          <h1 class="page-title">搭配册</h1>
          <span class="page-subtitle-en">Lookbook</span>
        </div>
        <div class="lookbook-top-actions">
          <span class="collection-meta">共 {{ total }} 套</span>
          <button type="button" class="btn btn-primary btn-sm" @click="router.push('/outfits/new')">
            <svg class="icon-xs" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M8 3.2V12.8M3.2 8H12.8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
            </svg>
            <span>新建搭配</span>
          </button>
        </div>
      </div>

      <div class="completion-tabs" role="tablist">
        <button
          type="button"
          class="completion-tab"
          :class="{ 'is-active': activeTab === 'all' }"
          @click="switchTab('all')"
        >
          <span>全部搭配</span>
          <span class="tab-count">{{ counts.all }}</span>
        </button>
        <button
          type="button"
          class="completion-tab"
          :class="{ 'is-active': activeTab === 'completed' }"
          @click="switchTab('completed')"
        >
          <span>已完成</span>
          <span class="tab-count">{{ counts.completed }}</span>
        </button>
        <button
          type="button"
          class="completion-tab"
          :class="{ 'is-active': activeTab === 'incomplete' }"
          @click="switchTab('incomplete')"
        >
          <span>未完成</span>
          <span class="tab-count">{{ counts.incomplete }}</span>
        </button>
      </div>

      <div v-if="activePills.length > 0" class="active-filters-bar">
        <span v-for="pill in activePills" :key="`${pill.group}-${pill.label}`" class="active-pill">
          <span>{{ pill.label }}</span>
          <button type="button" aria-label="移除筛选" @click="removePill(pill)">×</button>
        </span>
      </div>

      <div v-if="loading" class="loading-box">正在加载搭配册...</div>

      <div v-else-if="outfits.length === 0" class="empty-state">
        <p class="eyebrow">Empty Lookbook</p>
        <h3>{{ emptyTitle }}</h3>
        <p>{{ activePills.length > 0 ? '可调整左侧筛选标签，或点击新建一套搭配。' : '点击右上角“新建搭配”，自由组合上衣、下衣与鞋子。' }}</p>
        <button v-if="activePills.length > 0" type="button" class="btn btn-outline" @click="resetFilters">清空筛选</button>
        <button v-else type="button" class="btn btn-primary" @click="router.push('/outfits/new')">新建搭配</button>
      </div>

      <div v-else class="lookbook-list">
        <OutfitPlate
          v-for="(outfit, idx) in outfits"
          :key="outfit.id"
          :outfit="outfit"
          :index="idx"
          @open-item="(id) => router.push({ path: `/clothes/${id}`, query: { from: 'lookbook' } })"
          @edit="(id) => router.push(`/outfits/${id}/edit`)"
          @fill-slot="handleFillSlot"
          @delete="handleDelete"
        />
      </div>

      <div v-if="!loading && total > pageSize" class="pagination-bar">
        <el-pagination
          layout="prev, pager, next, total"
          :total="total"
          :page-size="pageSize"
          :current-page="page"
          @current-change="onPageChange"
        />
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import FilterRail from '../components/FilterRail.vue';
import OutfitPlate from '../components/OutfitPlate.vue';
import { outfitsApi } from '../api';
import {
  applyQueryToFilters,
  buildActivePills,
  buildFilterQueryParams,
  createEmptyFilters,
  filtersToQuery,
  isSameQuery,
  parseQueryPage
} from '../constants/options';
import { useMeta } from '../composables/useMeta';

const route = useRoute();
const router = useRouter();
const { colorGroups, loadMeta } = useMeta();
const filters = reactive(createEmptyFilters());
const activeTab = ref('all');
const outfits = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(6);
const counts = reactive({ all: 0, completed: 0, incomplete: 0 });
const loading = ref(false);
let fetchTimer = null;

const activePills = computed(() => buildActivePills(filters));

const emptyTitle = computed(() => {
  if (activeTab.value === 'incomplete') return '暂无未完成的搭配';
  if (activeTab.value === 'completed') return '暂无已完成的搭配';
  return '未找到符合条件的搭配';
});

async function fetchOutfits() {
  loading.value = true;
  try {
    const params = {
      ...buildFilterQueryParams(filters, colorGroups.value),
      completion: activeTab.value,
      page: page.value,
      pageSize: pageSize.value
    };
    const data = await outfitsApi.list(params);
    outfits.value = data.list || [];
    total.value = data.total || 0;
    Object.assign(counts, data.counts || { all: 0, completed: 0, incomplete: 0 });
  } catch (err) {
    ElMessage.error(err.message);
  } finally {
    loading.value = false;
  }
}

function currentQuery() {
  const q = filtersToQuery(filters, page.value);
  if (activeTab.value !== 'all') q.completion = activeTab.value;
  return q;
}

function syncQueryToUrl() {
  const next = currentQuery();
  if (isSameQuery(next, route.query)) return;
  router.replace({ path: '/lookbook', query: next });
}

function applyFromRoute(q) {
  applyQueryToFilters(q, filters);
  page.value = parseQueryPage(q);
  const comp = String(q.completion || 'all');
  activeTab.value = ['completed', 'incomplete'].includes(comp) ? comp : 'all';
}

function scheduleFetch() {
  page.value = 1;
  clearTimeout(fetchTimer);
  fetchTimer = setTimeout(() => {
    syncQueryToUrl();
    fetchOutfits();
  }, 180);
}

function switchTab(tab) {
  activeTab.value = tab;
  page.value = 1;
  syncQueryToUrl();
  fetchOutfits();
}

function onPageChange(p) {
  page.value = p;
  syncQueryToUrl();
  fetchOutfits();
}

function resetFilters() {
  Object.assign(filters, createEmptyFilters());
  page.value = 1;
  syncQueryToUrl();
  fetchOutfits();
}

function removePill(pill) {
  if (pill.group === 'keyword') {
    filters.keyword = '';
  } else {
    const arr = filters[pill.group];
    const idx = arr.indexOf(pill.value);
    if (idx >= 0) arr.splice(idx, 1);
  }
  page.value = 1;
  syncQueryToUrl();
  fetchOutfits();
}

function handleFillSlot({ outfitId, categories }) {
  router.push({
    path: `/outfits/${outfitId}/edit`,
    query: { categories: categories.join(',') }
  });
}

async function handleDelete(outfit) {
  try {
    await ElMessageBox.confirm(
      `确定删除搭配「${outfit.name}」吗？衣橱中的单品不会被删除。`,
      '删除搭配',
      {
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    );
    await outfitsApi.remove(outfit.id);
    ElMessage.success(`已删除「${outfit.name}」`);
    fetchOutfits();
  } catch (err) {
    if (err !== 'cancel' && err !== 'close') {
      ElMessage.error(err.message || '删除失败');
    }
  }
}

onMounted(async () => {
  applyFromRoute(route.query);
  await loadMeta();
  fetchOutfits();
});

watch(
  () => route.query,
  (q) => {
    if (route.name !== 'lookbook') return;
    if (isSameQuery(currentQuery(), q)) return;
    applyFromRoute(q);
    fetchOutfits();
  }
);
</script>

<style scoped>
.pagination-bar {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}
</style>
