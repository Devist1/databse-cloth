<template>
  <div class="subpage-nav">
    <button type="button" class="back-btn" @click="goBack">
      <svg class="icon-sm" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M10.5 3.5L6 8L10.5 12.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <span>{{ fromLookbook ? '返回搭配册' : '返回衣橱' }}</span>
    </button>
  </div>

  <div v-if="loading" class="loading-box">正在加载单品详情...</div>

  <template v-else-if="item">
    <section class="detail-plate">
      <div class="detail-photo-col">
        <GarmentPhoto :src="item.imageUrl" :alt="item.name" />
      </div>

      <div class="detail-info-col">
        <div class="detail-top-meta">
          <span class="detail-brand">{{ item.brand || item.category }}</span>
          <span class="inline-status" :class="statusBadgeClass(item.status)">{{ item.status }}</span>
        </div>

        <div class="detail-title-row">
          <h1 class="detail-title">{{ item.name }}</h1>
          <span v-if="(item.preferenceTags || []).includes('喜欢')" class="detail-heart" title="喜欢">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d="M8 13.4L2.5 8.1C1.1 6.7 1.1 4.4 2.5 3.1C3.8 1.8 5.9 1.9 7.2 3.2L8 4L8.8 3.2C10.1 1.9 12.2 1.8 13.5 3.1C14.9 4.4 14.9 6.7 13.5 8.1L8 13.4Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
            </svg>
          </span>
        </div>

        <div class="detail-tags">
          <span
            v-for="t in allTags"
            :key="t"
            class="tag-badge"
            :class="{ 'is-blush': t === '喜欢' }"
          >{{ t }}</span>
          <span v-if="allTags.length === 0" class="tag-badge">暂无标签</span>
        </div>

        <div class="spec-grid">
          <div class="spec-item">
            <span class="spec-label">分类</span>
            <span class="spec-value">{{ item.category }}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">颜色</span>
            <span class="spec-value">{{ item.color }}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">季节标签</span>
            <span class="spec-value">{{ (item.seasonTags || []).join(' / ') || '未设置' }}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">尺码</span>
            <span class="spec-value">{{ item.size || '未填写' }}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">品牌</span>
            <span class="spec-value">{{ item.brand || '未填写' }}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">价格</span>
            <span class="spec-value">{{ item.price !== '' && item.price !== null ? `¥ ${item.price}` : '未填写' }}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">状态</span>
            <span class="spec-value">{{ item.status }}</span>
          </div>
          <div class="spec-item">
            <span class="spec-label">所属搭配</span>
            <span class="spec-value">{{ outfits.length }} 套</span>
          </div>
        </div>

        <div v-if="item.description" class="detail-note-box">
          <span class="spec-label">备注</span>
          <p>{{ item.description }}</p>
        </div>

        <div class="detail-actions">
          <button type="button" class="btn btn-primary" @click="router.push(`/clothes/${item.id}/edit`)">编辑衣物</button>
          <button type="button" class="btn btn-blush" @click="createOutfitWithItem">用此单品新建搭配</button>
          <button type="button" class="btn btn-danger-outline" @click="handleDelete">删除衣物</button>
        </div>
      </div>
    </section>

    <section>
      <div class="section-header">
        <div class="section-header-left">
          <h2 class="section-title">所属穿搭方案</h2>
          <span class="page-subtitle-en">Featured In</span>
        </div>
        <button type="button" class="btn btn-outline btn-sm" @click="router.push('/lookbook')">前往搭配册</button>
      </div>

      <div v-if="outfits.length === 0" class="empty-state">
        <p class="eyebrow">Not Styled Yet</p>
        <h3>这件单品尚未编入搭配方案</h3>
        <p>可直接用它发起一套新搭配，先选上衣下衣，鞋子也可以留待后续补全。</p>
        <button type="button" class="btn btn-primary" @click="createOutfitWithItem">新建一套搭配</button>
      </div>

      <div v-else class="lookbook-list">
        <OutfitPlate
          v-for="(outfit, idx) in outfits"
          :key="outfit.id"
          :outfit="outfit"
          :index="idx"
          compact-actions
          @open-item="(id) => router.push(`/clothes/${id}`)"
          @edit="(id) => router.push(`/outfits/${id}/edit`)"
          @fill-slot="handleFillSlot"
        />
      </div>
    </section>
  </template>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import GarmentPhoto from '../components/GarmentPhoto.vue';
import OutfitPlate from '../components/OutfitPlate.vue';
import { clothesApi } from '../api';
import { classifyOutfitSlots, getAllTags, statusBadgeClass } from '../constants/options';

const route = useRoute();
const router = useRouter();
const item = ref(null);
const loading = ref(false);

const fromLookbook = computed(() => route.query.from === 'lookbook');
const outfits = computed(() => item.value?.outfits || []);
const allTags = computed(() => (item.value ? getAllTags(item.value) : []));

async function loadDetail() {
  loading.value = true;
  try {
    item.value = await clothesApi.detail(route.params.id);
  } catch (err) {
    ElMessage.error(err.message);
    router.replace('/closet');
  } finally {
    loading.value = false;
  }
}

function goBack() {
  router.push(fromLookbook.value ? '/lookbook' : '/closet');
}

function createOutfitWithItem() {
  router.push({ path: '/outfits/new', query: { prefillItemId: String(item.value.id) } });
}

function handleFillSlot({ outfitId, categories }) {
  router.push({
    path: `/outfits/${outfitId}/edit`,
    query: { categories: categories.join(',') }
  });
}

async function handleDelete() {
  const related = outfits.value.length;
  const itemId = item.value.id;
  const emptyOnes = outfits.value.filter((o) => (o.itemIds || []).length === 1);
  const degradeOnes = outfits.value.filter((o) => {
    const items = o.items || [];
    if (items.length <= 1) return false;
    const beforeComplete =
      typeof o.isComplete === 'boolean' ? o.isComplete : classifyOutfitSlots(items).isComplete;
    const remaining = items.filter((it) => it.id !== itemId);
    return beforeComplete && !classifyOutfitSlots(remaining).isComplete;
  });

  let msg;
  if (related === 0) {
    msg = `确定删除「${item.value.name}」吗？删除后无法恢复。`;
  } else {
    const parts = [`确定删除「${item.value.name}」吗？`];
    if (emptyOnes.length > 0) {
      const names = emptyOnes.map((o) => `「${o.name}」`).join('、');
      parts.push(`${names} 只包含这一件单品，删除后这 ${emptyOnes.length} 套搭配会被一并删除；其余关联搭配将仅移除该单品。`);
    } else {
      parts.push(`它将同步从 ${related} 套关联穿搭中移除。`);
    }
    if (degradeOnes.length > 0) {
      const names = degradeOnes.map((o) => `「${o.name}」`).join('、');
      parts.push(`${names} 将因缺少该单品由「已完成」变为「未完成」。`);
    }
    msg = parts.join('');
  }

  try {
    await ElMessageBox.confirm(msg, '删除衣物', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning'
    });
    const res = await clothesApi.remove(itemId);
    let extra = '';
    if (res?.incompleteOutfits?.length) {
      extra += `；${res.incompleteOutfits.map((n) => `「${n}」`).join('、')} 已变为未完成`;
    }
    if (res?.deletedOutfits?.length) {
      extra += `；${res.deletedOutfits.map((n) => `「${n}」`).join('、')} 已同步删除`;
    }
    ElMessage.success({ message: `已删除「${item.value.name}」${extra}`, duration: extra ? 4500 : 3000 });
    router.replace('/closet');
  } catch (err) {
    if (err !== 'cancel' && err !== 'close') {
      ElMessage.error(err.message || '删除失败');
    }
  }
}

watch(() => route.params.id, loadDetail);
onMounted(loadDetail);
</script>
