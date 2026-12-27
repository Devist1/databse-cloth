// 尺码选项按分类联动
export const SIZE_OPTIONS = {
  上衣: ['XS', 'S', 'M', 'L', 'XL'],
  裤装: ['XS', 'S', 'M', 'L', 'XL'],
  裙子: ['XS', 'S', 'M', 'L', 'XL'],
  连衣裙: ['XS', 'S', 'M', 'L', 'XL'],
  外套: ['XS', 'S', 'M', 'L', 'XL'],
  鞋子: ['35', '36', '37', '38', '39', '40', '41'],
  袜子: ['均码'],
  包包: ['小号', '中号', '大号'],
  配饰: ['均码']
};

export function getSizesByCategory(category) {
  return SIZE_OPTIONS[category] || ['均码'];
}

// 标签组渲染配置（顺序固定，选项值动态来自 useMeta）
export const TAG_GROUP_META = [
  { key: 'season', label: '季节', en: 'Season', prop: 'seasonTags' },
  { key: 'style', label: '风格', en: 'Style', prop: 'styleTags' },
  { key: 'occasion', label: '场合', en: 'Occasion', prop: 'occasionTags' },
  { key: 'preference', label: '喜欢程度', en: 'Preference', prop: 'preferenceTags' },
  { key: 'custom', label: '自定义', en: 'Custom', prop: 'customTags' }
];

export function createEmptyFilters() {
  return {
    keyword: '',
    categories: [],
    season: [],
    style: [],
    occasion: [],
    preference: [],
    custom: [],
    colors: [],
    statuses: []
  };
}

export function hasActiveFilters(f) {
  return Boolean(
    f.keyword.trim() ||
    f.categories.length ||
    f.season.length ||
    f.style.length ||
    f.occasion.length ||
    f.preference.length ||
    f.custom.length ||
    f.colors.length ||
    f.statuses.length
  );
}

export function buildActivePills(f) {
  const pills = [];
  if (f.keyword.trim()) pills.push({ label: `关键词：${f.keyword.trim()}`, group: 'keyword', value: '' });
  f.categories.forEach((v) => pills.push({ label: v, group: 'categories', value: v }));
  f.season.forEach((v) => pills.push({ label: v, group: 'season', value: v }));
  f.style.forEach((v) => pills.push({ label: v, group: 'style', value: v }));
  f.occasion.forEach((v) => pills.push({ label: v, group: 'occasion', value: v }));
  f.preference.forEach((v) => pills.push({ label: v, group: 'preference', value: v }));
  f.custom.forEach((v) => pills.push({ label: v, group: 'custom', value: v }));
  f.colors.forEach((v) => pills.push({ label: v, group: 'colors', value: v }));
  f.statuses.forEach((v) => pills.push({ label: v, group: 'statuses', value: v }));
  return pills;
}

export function buildFilterQueryParams(f, colorGroups = []) {
  const params = {};
  if (f.keyword.trim()) params.keyword = f.keyword.trim();
  if (f.categories.length) params.categories = f.categories.join(',');
  if (f.season.length) params.seasonTags = f.season.join(',');
  if (f.style.length) params.styleTags = f.style.join(',');
  if (f.occasion.length) params.occasionTags = f.occasion.join(',');
  if (f.preference.length) params.preferenceTags = f.preference.join(',');
  if (f.custom.length) params.customTags = f.custom.join(',');
  if (f.statuses.length) params.statuses = f.statuses.join(',');
  if (f.colors.length) {
    const colorNames = f.colors.flatMap((groupName) => {
      const g = colorGroups.find((x) => x.name === groupName);
      return g ? (g.colors || []).map((c) => (typeof c === 'string' ? c : c.name)) : [];
    });
    if (colorNames.length) params.colors = colorNames.join(',');
  }
  return params;
}

// ---- 列表筛选与 URL 查询参数同步（翻页/刷新/返回后保留筛选条件） ----
const FILTER_QUERY_KEYS = ['categories', 'season', 'style', 'occasion', 'preference', 'custom', 'colors', 'statuses'];

export function filtersToQuery(filters, page = 1) {
  const query = {};
  const keyword = String(filters.keyword || '').trim();
  if (keyword) query.keyword = keyword;
  for (const key of FILTER_QUERY_KEYS) {
    const value = filters[key];
    if (Array.isArray(value) && value.length) query[key] = value.join(',');
  }
  if (page > 1) query.page = String(page);
  return query;
}

export function applyQueryToFilters(query, filters) {
  filters.keyword = typeof query.keyword === 'string' ? query.keyword : '';
  for (const key of FILTER_QUERY_KEYS) {
    const raw = Array.isArray(query[key]) ? query[key].join(',') : (query[key] || '');
    const values = String(raw).split(',').map((s) => s.trim()).filter(Boolean);
    filters[key].splice(0, filters[key].length, ...values);
  }
}

export function parseQueryPage(query) {
  const p = Number(query.page);
  return Number.isInteger(p) && p > 0 ? p : 1;
}

export function isSameQuery(a, b) {
  const normalize = (obj) => {
    const out = {};
    Object.keys(obj || {})
      .filter((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== '')
      .sort()
      .forEach((k) => {
        out[k] = String(obj[k]);
      });
    return JSON.stringify(out);
  };
  return normalize(a) === normalize(b);
}

export function getAllTags(item) {
  return [
    ...(item.seasonTags || []),
    ...(item.styleTags || []),
    ...(item.occasionTags || []),
    ...(item.preferenceTags || []),
    ...(item.customTags || [])
  ];
}

export function classifyOutfitSlots(items) {
  const tops = items.filter((i) => ['上衣', '外套', '连衣裙'].includes(i.category));
  const bottoms = items.filter((i) => ['裤装', '裙子'].includes(i.category));
  const shoes = items.filter((i) => ['鞋子', '袜子'].includes(i.category));
  const accents = items.filter((i) => ['包包', '配饰'].includes(i.category));
  const hasDress = items.some((i) => i.category === '连衣裙');
  const hasShoes = shoes.some((i) => i.category === '鞋子');

  const missing = [];
  const topOk = tops.length > 0;
  const bottomOk = bottoms.length > 0 || hasDress;
  if (!topOk) missing.push('上衣');
  if (!bottomOk) missing.push('下衣');
  if (!hasShoes) missing.push('鞋子');

  return {
    tops,
    bottoms,
    shoes,
    accents,
    missing,
    isComplete: missing.length === 0
  };
}

export function statusBadgeClass(status) {
  if (status === '穿ing') return 'is-wearing';
  if (status === '清洗ing') return 'is-washing';
  return '';
}
