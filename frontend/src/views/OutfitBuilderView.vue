<template>
  <div class="subpage-nav">
    <button type="button" class="back-btn" @click="router.push('/lookbook')">
      <svg class="icon-sm" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M10.5 3.5L6 8L10.5 12.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <span>返回搭配册</span>
    </button>
  </div>

  <section class="builder-stage">
    <div class="builder-stage-head">
      <div class="outfit-plate-title">
        <h1 class="page-title">{{ isEdit ? '编辑搭配' : '新建搭配' }}</h1>
        <span v-if="slots.isComplete" class="completion-pill is-done">已完成（上衣 · 下衣 · 鞋子齐备）</span>
        <span v-else class="completion-pill is-draft">未完成 · 还差{{ slots.missing.join('/') }}</span>
      </div>
      <div class="builder-stage-actions">
        <button type="button" class="btn btn-outline btn-sm" @click="router.push('/lookbook')">取消</button>
        <button type="button" class="btn btn-primary btn-sm" :disabled="saving" @click="handleSave">
          {{ saving ? '保存中...' : isEdit ? '保存修改' : '保存搭配' }}
        </button>
      </div>
    </div>

    <p v-if="errorMsg" class="form-error">{{ errorMsg }}</p>

    <div class="builder-stage-top">
      <div class="field">
        <label class="field-label" for="outfitName">搭配名称<span class="req">*</span></label>
        <input id="outfitName" v-model="draft.name" class="input" type="text" placeholder="例如：周末芭蕾约会套" />
      </div>
      <div class="field">
        <label class="field-label" for="outfitNote">搭配说明</label>
        <input id="outfitNote" v-model="draft.note" class="input" type="text" placeholder="记录场合、风格或待补充的想法" />
      </div>
      <div class="collection-meta" style="height: 38px;">已选 {{ selectedItems.length }} 件单品</div>
    </div>

    <div class="stage-slots-grid">
      <div
        v-for="col in stageColumns"
        :key="col.key"
        class="stage-slot-box"
        :class="{ 'is-missing': col.items.length === 0 }"
      >
        <div class="stage-slot-head">
          <span class="slot-label-cn">{{ col.labelCn }}</span>
          <span class="slot-label-en">{{ col.labelEn }}</span>
        </div>
        <div v-if="col.items.length === 0" class="stage-slot-placeholder">{{ col.hint }}</div>
        <div v-else class="stage-slot-items">
          <div v-for="piece in col.items" :key="piece.id" class="stage-mini-item">
            <img v-if="piece.imageUrl" :src="piece.imageUrl" :alt="piece.name" />
            <div class="stage-mini-item-info">
              <strong>{{ piece.name }}</strong>
              <span>{{ piece.category }} · {{ piece.color }}</span>
            </div>
            <button type="button" class="stage-remove-btn" aria-label="移出搭配" @click="removeItem(piece.id)">×</button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="slots.accents.length > 0" class="outfit-accents-row">
      <span class="accents-label">已选包袋配饰</span>
      <span v-for="acc in slots.accents" :key="acc.id" class="accent-chip">
        <img v-if="acc.imageUrl" :src="acc.imageUrl" :alt="acc.name" />
        <span>{{ acc.name }}</span>
        <button type="button" class="stage-remove-btn" aria-label="移出" @click="removeItem(acc.id)">×</button>
      </span>
    </div>
  </section>

  <div class="closet-layout">
    <FilterRail
      :filters="filters"
      placeholder="名称 / 颜色 / 品牌 / 标签"
      @change="scheduleFetchCandidates"
      @reset="resetFilters"
    />

    <section class="collection-col">
      <div class="collection-bar">
        <div class="collection-title-wrap">
          <h2 class="section-title">挑选单品入套</h2>
          <span class="page-subtitle-en">Select Pieces</span>
        </div>
        <div class="collection-meta">
          <span>筛选结果 {{ candidates.length }} 件</span>
        </div>
      </div>

      <div v-if="activePills.length > 0" class="active-filters-bar">
        <span v-for="pill in activePills" :key="`${pill.group}-${pill.label}`" class="active-pill">
          <span>{{ pill.label }}</span>
          <button type="button" aria-label="移除筛选" @click="removePill(pill)">×</button>
        </span>
      </div>

      <div v-if="loadingCandidates" class="loading-box">正在加载可选单品...</div>

      <div v-else-if="candidates.length === 0" class="empty-state">
        <p class="eyebrow">No Match</p>
        <h3>当前筛选下暂无单品</h3>
        <p>可清空左侧筛选条件查看全部单品。</p>
        <button type="button" class="btn btn-outline" @click="resetFilters">查看全部单品</button>
      </div>

      <div v-else class="picker-grid">
        <button
          v-for="item in candidates"
          :key="item.id"
          type="button"
          class="picker-card"
          :class="{ 'is-picked': isPicked(item.id) }"
          @click="togglePick(item)"
        >
          <div class="picker-photo">
            <GarmentPhoto :src="item.imageUrl" :alt="item.name" />
            <span v-if="isPicked(item.id)" class="picker-check-tag">已入选</span>
          </div>
          <div class="picker-card-body">
            <strong>{{ item.name }}</strong>
            <div class="card-meta">{{ item.category }} · {{ item.color }}</div>
            <div class="card-tags" style="padding-bottom: 0;">
              <span
                v-for="t in getAllTags(item).slice(0, 3)"
                :key="t"
                class="tag-badge"
                :class="{ 'is-blush': t === '喜欢' }"
              >{{ t }}</span>
            </div>
          </div>
        </button>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import FilterRail from '../components/FilterRail.vue';
import GarmentPhoto from '../components/GarmentPhoto.vue';
import { clothesApi, outfitsApi } from '../api';
import {
  buildActivePills,
  buildFilterQueryParams,
  classifyOutfitSlots,
  createEmptyFilters,
  getAllTags
} from '../constants/options';
import { useMeta } from '../composables/useMeta';

const route = useRoute();
const router = useRouter();
const { colorGroups } = useMeta();

const isEdit = computed(() => Boolean(route.params.id));
const saving = ref(false);
const loadingCandidates = ref(false);
const errorMsg = ref('');

const filters = reactive(createEmptyFilters());
const candidates = ref([]);
const selectedMap = reactive(new Map());
const draft = reactive({
  name: '',
  note: '',
  itemIds: []
});

let fetchTimer = null;

const selectedItems = computed(() =>
  draft.itemIds.map((id) => selectedMap.get(id)).filter(Boolean)
);

const slots = computed(() => classifyOutfitSlots(selectedItems.value));

const stageColumns = computed(() => [
  { key: 'tops', labelCn: '上衣 / 外套 / 连衣裙', labelEn: 'Top', items: slots.value.tops, hint: '从下方点选上衣、外套或连衣裙' },
  { key: 'bottoms', labelCn: '下衣', labelEn: 'Bottom', items: slots.value.bottoms, hint: '从下方点选裤装或裙子' },
  { key: 'shoes', labelCn: '鞋子 / 袜子', labelEn: 'Shoes', items: slots.value.shoes, hint: '暂未选定可先存为未完成' }
]);

const activePills = computed(() => buildActivePills(filters));

function isPicked(id) {
  return draft.itemIds.includes(id);
}

function togglePick(item) {
  const idx = draft.itemIds.indexOf(item.id);
  if (idx >= 0) {
    draft.itemIds.splice(idx, 1);
  } else {
    selectedMap.set(item.id, item);
    draft.itemIds.push(item.id);
  }
}

function removeItem(id) {
  const idx = draft.itemIds.indexOf(id);
  if (idx >= 0) draft.itemIds.splice(idx, 1);
}

async function fetchCandidates() {
  loadingCandidates.value = true;
  try {
    const data = await clothesApi.list({ ...buildFilterQueryParams(filters, colorGroups.value), page: 1, pageSize: 100 });
    candidates.value = data.list || [];
    for (const item of candidates.value) {
      if (draft.itemIds.includes(item.id)) {
        selectedMap.set(item.id, item);
      }
    }
  } catch (err) {
    ElMessage.error(err.message);
  } finally {
    loadingCandidates.value = false;
  }
}

function scheduleFetchCandidates() {
  clearTimeout(fetchTimer);
  fetchTimer = setTimeout(fetchCandidates, 180);
}

function resetFilters() {
  Object.assign(filters, createEmptyFilters());
  fetchCandidates();
}

function removePill(pill) {
  if (pill.group === 'keyword') {
    filters.keyword = '';
  } else {
    const arr = filters[pill.group];
    const idx = arr.indexOf(pill.value);
    if (idx >= 0) arr.splice(idx, 1);
  }
  fetchCandidates();
}

async function handleSave() {
  errorMsg.value = '';
  const name = draft.name.trim();
  if (!name) {
    errorMsg.value = '请填写搭配名称。';
    return;
  }
  if (draft.itemIds.length === 0) {
    errorMsg.value = '请至少选择一件单品加入搭配。';
    return;
  }

  saving.value = true;
  try {
    const payload = {
      name,
      note: draft.note.trim(),
      itemIds: [...draft.itemIds]
    };
    const res = isEdit.value
      ? await outfitsApi.update(route.params.id, payload)
      : await outfitsApi.create(payload);

    ElMessage.success(
      res.isComplete ? `已保存「${name}」（已完成）` : `已保存「${name}」（归入未完成）`
    );
    router.push('/lookbook');
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  if (route.query.categories) {
    filters.categories = String(route.query.categories).split(',').filter(Boolean);
  }

  try {
    if (isEdit.value) {
      const existing = await outfitsApi.detail(route.params.id);
      draft.name = existing.name;
      draft.note = existing.note || '';
      draft.itemIds = [...(existing.itemIds || [])];
      for (const piece of existing.items || []) {
        selectedMap.set(piece.id, piece);
      }
    } else if (route.query.prefillItemId) {
      const piece = await clothesApi.detail(route.query.prefillItemId);
      selectedMap.set(piece.id, piece);
      draft.itemIds = [piece.id];
    }
  } catch (err) {
    ElMessage.error(err.message);
  }

  await fetchCandidates();
});
</script>
