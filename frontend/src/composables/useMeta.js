import { ref } from 'vue';
import { metaApi } from '../api';

const categories = ref([]);
const statuses = ref([]);
const tagGroups = ref({ season: [], style: [], occasion: [], preference: [], custom: [] });
const tagList = ref([]);
let loaded = false;

async function loadMeta(force = false) {
  if (loaded && !force) return;
  const [cats, tagsData, stats] = await Promise.all([
    metaApi.categories(),
    metaApi.tags(),
    metaApi.statuses()
  ]);

  categories.value = (cats || [])
    .filter((c) => c.status !== 0)
    .map((c) => ({ id: c.id, name: c.name, sortOrder: c.sortOrder }));

  statuses.value = stats || [];

  const g = tagsData?.grouped || {};
  tagGroups.value = {
    season: g['季节'] || [],
    style: g['风格'] || [],
    occasion: g['场合'] || [],
    preference: g['喜欢程度'] || [],
    custom: g['自定义'] || []
  };
  tagList.value = tagsData?.list || [];
  loaded = true;
}

function invalidateMeta() {
  loaded = false;
}

export function useMeta() {
  return { categories, statuses, tagGroups, tagList, loadMeta, invalidateMeta };
}
