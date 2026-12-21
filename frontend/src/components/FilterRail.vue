<template>
  <aside class="filter-rail" aria-label="筛选条件">
    <div class="filter-head">
      <div class="filter-head-title">
        <h2>筛选</h2>
        <span>Filter</span>
      </div>
      <button v-if="active" type="button" class="text-link" @click="$emit('reset')">清空</button>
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
          v-for="cat in CATEGORIES"
          :key="cat"
          type="button"
          class="chip"
          :class="{ 'is-selected': filters.categories.includes(cat) }"
          @click="toggle('categories', cat)"
        >{{ cat }}</button>
      </div>
    </div>

    <div v-for="(group, key) in TAG_GROUPS" :key="key" class="filter-group">
      <div class="filter-group-label"><strong>{{ group.label }}</strong><em>{{ group.en }}</em></div>
      <div class="chip-list">
        <button
          v-for="opt in group.options"
          :key="opt"
          type="button"
          class="chip"
          :class="{ 'is-selected': filters[key].includes(opt) }"
          @click="toggle(key, opt)"
        >{{ opt }}</button>
      </div>
    </div>

    <div class="filter-group">
      <div class="filter-group-label"><strong>状态</strong><em>Status</em></div>
      <div class="chip-list">
        <button
          v-for="st in STATUSES"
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
import { computed, ref } from 'vue';
import { CATEGORIES, STATUSES, TAG_GROUPS, hasActiveFilters } from '../constants/options';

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
</script>
