<template>
  <article class="outfit-plate">
    <div class="outfit-plate-head">
      <div class="outfit-plate-title">
        <span class="lookbook-plate-index">Look {{ String(index + 1).padStart(2, '0') }}</span>
        <h3>{{ outfit.name }}</h3>
        <span v-if="slots.isComplete" class="completion-pill is-done">已完成</span>
        <span v-else class="completion-pill is-draft">未完成 · 待选{{ slots.missing.join('/') }}</span>
      </div>
      <div class="outfit-plate-actions">
        <button type="button" class="btn btn-outline btn-sm" @click="$emit('edit', outfit.id)">编辑搭配</button>
        <button v-if="!compactActions" type="button" class="btn btn-danger-outline btn-sm" @click="$emit('delete', outfit)">删除</button>
      </div>
    </div>

    <div class="outfit-slots-grid">
      <div v-for="col in slotColumns" :key="col.key" class="outfit-slot">
        <div class="slot-head">
          <span class="slot-label-cn">{{ col.labelCn }}</span>
          <span class="slot-label-en">{{ col.labelEn }}</span>
        </div>

        <div v-if="col.items.length > 0" class="slot-items-stack" :class="{ 'is-multi': col.items.length > 1 }">
          <div
            v-for="piece in col.items"
            :key="piece.id"
            class="slot-piece"
            @click="$emit('open-item', piece.id)"
          >
            <div class="slot-piece-photo">
              <GarmentPhoto :src="piece.imageUrl" :alt="piece.name" />
              <span
                v-if="piece.status !== '在衣橱'"
                class="slot-piece-status"
                :class="statusBadgeClass(piece.status)"
              >{{ piece.status }}</span>
            </div>
            <div class="slot-piece-meta">
              <strong>{{ piece.name }}</strong>
              <span>{{ piece.category }} · {{ piece.color }}</span>
            </div>
          </div>
        </div>

        <button
          v-else
          type="button"
          class="slot-empty-btn"
          @click="$emit('fill-slot', { outfitId: outfit.id, categories: col.presetCats })"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 5.5V18.5M5.5 12H18.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
          </svg>
          <strong>{{ col.missingText }}</strong>
          <span>Click to Select</span>
        </button>
      </div>
    </div>

    <div v-if="slots.accents.length > 0" class="outfit-accents-row">
      <span class="accents-label">包袋配饰</span>
      <button
        v-for="acc in slots.accents"
        :key="acc.id"
        type="button"
        class="accent-chip"
        @click="$emit('open-item', acc.id)"
      >
        <img v-if="acc.imageUrl" :src="acc.imageUrl" :alt="acc.name" />
        <span>{{ acc.name }}</span>
      </button>
    </div>

    <div v-if="outfit.note || visibleTags.length > 0" class="outfit-plate-foot">
      <p class="outfit-note">{{ outfit.note }}</p>
      <div class="outfit-tags">
        <span
          v-for="t in visibleTags"
          :key="t"
          class="tag-badge"
          :class="{ 'is-blush': t === '喜欢' }"
        >{{ t }}</span>
      </div>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue';
import GarmentPhoto from './GarmentPhoto.vue';
import { classifyOutfitSlots, getAllTags, statusBadgeClass } from '../constants/options';

const props = defineProps({
  outfit: {
    type: Object,
    required: true
  },
  index: {
    type: Number,
    default: 0
  },
  compactActions: {
    type: Boolean,
    default: false
  }
});

defineEmits(['edit', 'delete', 'open-item', 'fill-slot']);

const slots = computed(() => props.outfit.slots || classifyOutfitSlots(props.outfit.items || []));

const slotColumns = computed(() => [
  {
    key: 'tops',
    labelCn: '上衣 / 外套 / 连衣裙',
    labelEn: 'Top',
    items: slots.value.tops,
    missingText: '待选上衣',
    presetCats: ['上衣', '外套', '连衣裙']
  },
  {
    key: 'bottoms',
    labelCn: '下衣',
    labelEn: 'Bottom',
    items: slots.value.bottoms,
    missingText: '待选下衣',
    presetCats: ['裤装', '裙子']
  },
  {
    key: 'shoes',
    labelCn: '鞋子 / 袜子',
    labelEn: 'Shoes',
    items: slots.value.shoes,
    missingText: '待选鞋子',
    presetCats: ['鞋子', '袜子']
  }
]);

const visibleTags = computed(() => {
  if (Array.isArray(props.outfit.tags)) return props.outfit.tags.slice(0, 6);
  const all = (props.outfit.items || []).flatMap(getAllTags);
  return Array.from(new Set(all)).slice(0, 6);
});
</script>
