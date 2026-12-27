import { ref } from 'vue';
import { metaApi } from '../api';

const categories = ref([]);
const statuses = ref([]);
const tagGroups = ref({ season: [], style: [], occasion: [], preference: [], custom: [] });
const tagList = ref([]);
const colorGroups = ref([]);
let loaded = false;
let pending = null;

async function loadMeta(force = false) {
  if (loaded && !force) return;
  if (pending && !force) return pending;
  pending = (async () => {
    const [cats, tagsData, stats, colorData] = await Promise.all([
      metaApi.categories(),
      metaApi.tags(),
      metaApi.statuses(),
      metaApi.colorGroups()
    ]);

    categories.value = (cats || [])
      .filter((c) => c.status !== 0)
      .map((c) => ({ id: c.id, name: c.name, sortOrder: c.sortOrder }));

    statuses.value = stats || [];
    colorGroups.value = colorData || [];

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
  })().finally(() => {
    pending = null;
  });
  return pending;
}

function invalidateMeta() {
  loaded = false;
}

export function useMeta() {
  return { categories, statuses, tagGroups, tagList, colorGroups, loadMeta, invalidateMeta };
}
