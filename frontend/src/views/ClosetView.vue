<template>
  <div class="closet-layout">
    <FilterRail
      :filters="filters"
      placeholder="名称 / 颜色 / 品牌 / 标签"
      @change="scheduleFetch"
      @reset="resetFilters"
    />

    <section class="collection-col">
      <div class="collection-bar">
        <div class="collection-title-wrap">
          <h1 class="page-title">全部单品</h1>
          <span class="page-subtitle-en">Collection</span>
        </div>
        <div class="collection-meta">
          <span>共 {{ total }} 件</span>
        </div>
      </div>

      <div v-if="activePills.length > 0" class="active-filters-bar">
        <span v-for="pill in activePills" :key="`${pill.group}-${pill.label}`" class="active-pill">
          <span>{{ pill.label }}</span>
          <button type="button" aria-label="移除筛选" @click="removePill(pill)">×</button>
        </span>
      </div>

      <div v-if="loading" class="loading-box">正在加载衣橱单品...</div>

      <div v-else-if="items.length === 0" class="empty-state">
        <p class="eyebrow">Empty Selection</p>
        <h3>未找到符合条件的单品</h3>
        <p>可调整关键词或标签组合，或点击清空筛选查看全部单品。</p>
        <button v-if="activePills.length > 0" type="button" class="btn btn-outline" @click="resetFilters">查看全部单品</button>
        <button v-else type="button" class="btn btn-primary" @click="router.push('/clothes/new')">新增第一件衣物</button>
      </div>

      <div v-else class="garment-grid">
        <article v-for="item in items" :key="item.id" class="garment-card">
          <div class="card-media" @click="openDetail(item.id)">
            <GarmentPhoto :src="item.imageUrl" :alt="item.name" />

            <div class="status-switcher" @click.stop>
              <el-dropdown trigger="click" @command="(st) => changeStatus(item, st)">
                <button type="button" class="status-badge" :class="statusBadgeClass(item.status)" title="点击修改状态">
                  <span>{{ item.status }}</span>
                  <svg class="status-caret" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                    <path d="M2.4 3.8L5 6.4L7.6 3.8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item
                      v-for="st in statuses"
                      :key="st"
                      :command="st"
                      :class="{ 'is-active-status': item.status === st }"
                    >{{ st }}</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>

            <span v-if="(item.preferenceTags || []).includes('喜欢')" class="favorite-heart" title="喜欢">
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 13.4L2.5 8.1C1.1 6.7 1.1 4.4 2.5 3.1C3.8 1.8 5.9 1.9 7.2 3.2L8 4L8.8 3.2C10.1 1.9 12.2 1.8 13.5 3.1C14.9 4.4 14.9 6.7 13.5 8.1L8 13.4Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
              </svg>
            </span>
          </div>

          <div class="card-body">
            <div class="card-brand">{{ item.brand || item.category }}</div>
            <h3 class="card-title" @click="openDetail(item.id)">{{ item.name }}</h3>
            <div class="card-meta">{{ item.category }} · {{ item.color }}{{ item.size ? ` · ${item.size}` : '' }}</div>
            <div class="card-tags">
              <span
                v-for="t in getAllTags(item).slice(0, 4)"
                :key="t"
                class="tag-badge"
                :class="{ 'is-blush': t === '喜欢' }"
              >{{ t }}</span>
              <span v-if="getAllTags(item).length > 4" class="tag-badge">+{{ getAllTags(item).length - 4 }}</span>
            </div>
            <div class="card-footer">
              <button type="button" class="card-action" @click="openDetail(item.id)">查看详情</button>
              <span class="card-meta" style="margin: 0;">{{ item.outfitCount > 0 ? `已入 ${item.outfitCount} 套搭配` : '暂未编入搭配' }}</span>
            </div>
          </div>
        </article>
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
import { ElMessage } from 'element-plus';
import FilterRail from '../components/FilterRail.vue';
import GarmentPhoto from '../components/GarmentPhoto.vue';
import { clothesApi } from '../api';
import {
  applyQueryToFilters,
  buildActivePills,
  buildFilterQueryParams,
  createEmptyFilters,
  filtersToQuery,
  getAllTags,
  isSameQuery,
  parseQueryPage,
  statusBadgeClass
} from '../constants/options';
import { useMeta } from '../composables/useMeta';

const route = useRoute();
const router = useRouter();
const filters = reactive(createEmptyFilters());
const items = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(9);
const loading = ref(false);
let fetchTimer = null;

const { statuses, colorGroups, loadMeta } = useMeta();

const activePills = computed(() => buildActivePills(filters));

async function fetchClothes() {
  loading.value = true;
  try {
    const data = await clothesApi.list({
      ...buildFilterQueryParams(filters, colorGroups.value),
      page: page.value,
      pageSize: pageSize.value
    });
    items.value = data.list || [];
    total.value = data.total || 0;
  } catch (err) {
    ElMessage.error(err.message);
  } finally {
    loading.value = false;
  }
}

function currentQuery() {
  return filtersToQuery(filters, page.value);
}

function syncQueryToUrl() {
  const next = currentQuery();
  if (isSameQuery(next, route.query)) return;
  router.replace({ path: '/closet', query: next });
}

function applyFromRoute(q) {
  applyQueryToFilters(q, filters);
  page.value = parseQueryPage(q);
}

function scheduleFetch() {
  page.value = 1;
  clearTimeout(fetchTimer);
  fetchTimer = setTimeout(() => {
    syncQueryToUrl();
    fetchClothes();
  }, 180);
}

function onPageChange(p) {
  page.value = p;
  syncQueryToUrl();
  fetchClothes();
}

function resetFilters() {
  Object.assign(filters, createEmptyFilters());
  page.value = 1;
  syncQueryToUrl();
  fetchClothes();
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
  fetchClothes();
}

async function changeStatus(item, nextStatus) {
  if (item.status === nextStatus) return;
  try {
    await clothesApi.updateStatus(item.id, nextStatus);
    item.status = nextStatus;
    ElMessage.success(`已将「${item.name}」状态改为「${nextStatus}」`);
    if (filters.statuses.length > 0) {
      fetchClothes();
    }
  } catch (err) {
    ElMessage.error(err.message);
  }
}

function openDetail(id) {
  router.push(`/clothes/${id}`);
}

onMounted(async () => {
  applyFromRoute(route.query);
  await loadMeta();
  fetchClothes();
});

watch(
  () => route.query,
  (q) => {
    if (route.name !== 'closet') return;
    if (isSameQuery(currentQuery(), q)) return;
    applyFromRoute(q);
    fetchClothes();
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
