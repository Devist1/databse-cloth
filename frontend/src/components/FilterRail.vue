<template>
  <aside class="filter-rail" aria-label="筛选条件">
    <div class="filter-head">
      <div class="filter-head-title">
        <h2>筛选</h2>
        <span>Filter</span>
      </div>
      <div class="filter-head-actions">
        <button v-if="active" type="button" class="text-link" @click="$emit('reset')">清空</button>
        <router-link to="/manage" class="text-link" title="管理分类、标签与色系">管理</router-link>
      </div>
    </div>

    <div class="search-box">
      <svg class="search-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="7.2" cy="7.2" r="4.8" stroke="currentColor" stroke-width="1.2"/>
        <path d="M10.8 10.8L14 14" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
      </svg>
      <input
        type="text"
        class="search-input"
        :placeholder="placeholder"
        :value="filters.keyword"
        @compositionstart="composing = true"
        @compositionend="onCompositionEnd"
        @input="onInput"
      />
      <button
        v-if="filters.keyword"
        type="button"
        class="search-clear"
        aria-label="清除搜索"
        @click="clearKeyword"
      >×</button>
    </div>

    <div class="filter-group">
      <div class="filter-group-label"><strong>分类</strong><em>Category</em></div>
      <div class="chip-list">
        <button
          v-for="cat in categories"
          :key="cat.name"
          type="button"
          class="chip"
          :class="{ 'is-selected': filters.categories.includes(cat.name) }"
          @click="toggle('categories', cat.name)"
        >{{ cat.name }}</button>
      </div>
    </div>

    <div v-for="group in tagGroupRows" :key="group.key" class="filter-group">
      <div class="filter-group-label"><strong>{{ group.label }}</strong><em>{{ group.en }}</em></div>
      <div class="chip-list">
        <button
          v-for="opt in group.options"
          :key="opt"
          type="button"
          class="chip"
          :class="{ 'is-selected': filters[group.key].includes(opt) }"
          @click="toggle(group.key, opt)"
        >{{ opt }}</button>
        <span v-if="group.options.length === 0" class="filter-empty">{{ group.key === 'custom' ? '暂无自定义标签' : '加载中…' }}</span>
      </div>
    </div>

    <div class="filter-group">
      <div class="filter-group-label"><strong>色系</strong><em>Color</em></div>
      <div class="chip-list">
        <button
          v-for="g in colorGroups"
          :key="g.name"
          type="button"
          class="chip"
          :class="{ 'is-selected': filters.colors.includes(g.name) }"
          @click="toggle('colors', g.name)"
        >{{ g.name }}</button>
        <span v-if="colorGroups.length === 0" class="filter-empty">暂无已配置色系</span>
      </div>
    </div>

    <div class="filter-group">
      <div class="filter-group-label"><strong>状态</strong><em>Status</em></div>
      <div class="chip-list">
        <button
          v-for="st in statuses"
          :key="st"
          type="button"
          class="chip"
          :class="{ 'is-selected': filters.statuses.includes(st) }"
          @click="toggle('statuses', st)"
        >{{ st }}</button>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { TAG_GROUP_META, hasActiveFilters } from '../constants/options';
import { useMeta } from '../composables/useMeta';

const props = defineProps({
  filters: {
    type: Object,
    required: true
  },
  placeholder: {
    type: String,
    default: '名称 / 颜色 / 品牌 / 标签'
  }
});

const emit = defineEmits(['change', 'reset']);
const composing = ref(false);

const { categories, statuses, tagGroups, colorGroups, loadMeta } = useMeta();

const tagGroupRows = computed(() =>
  TAG_GROUP_META.map((g) => ({ ...g, options: tagGroups.value[g.key] || [] }))
);

const active = computed(() => hasActiveFilters(props.filters));

function onInput(e) {
  if (composing.value) return;
  props.filters.keyword = e.target.value;
  emit('change');
}

function onCompositionEnd(e) {
  composing.value = false;
  props.filters.keyword = e.target.value;
  emit('change');
}

function clearKeyword() {
  props.filters.keyword = '';
  emit('change');
}

function toggle(group, value) {
  const arr = props.filters[group];
  const idx = arr.indexOf(value);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push(value);
  emit('change');
}

onMounted(() => loadMeta());
</script>

<style scoped>
.filter-head-actions {
  display: inline-flex;
  align-items: baseline;
  gap: 12px;
}

.filter-empty {
  font-size: 12px;
  color: #c0b4aa;
}
</style>
