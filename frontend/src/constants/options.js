export const CATEGORIES = ['上衣', '裤装', '裙子', '外套', '鞋子', '包包', '配饰'];
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', '均码'];
export const STATUSES = ['在衣橱', '清洗ing', '穿ing'];

export const TAG_GROUPS = {
  season: { label: '季节', en: 'Season', prop: 'seasonTags', options: ['春季', '夏季', '秋季', '冬季'] },
  style: { label: '风格', en: 'Style', prop: 'styleTags', options: ['简约', '通勤', '休闲', '甜酷', '运动'] },
  occasion: { label: '场合', en: 'Occasion', prop: 'occasionTags', options: ['上课', '面试', '约会', '旅行'] },
  preference: { label: '喜欢程度', en: 'Preference', prop: 'preferenceTags', options: ['常用', '喜欢', '闲置'] }
};

export function createEmptyFilters() {
  return {
    keyword: '',
    categories: [],
    season: [],
    style: [],
    occasion: [],
    preference: [],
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
  f.statuses.forEach((v) => pills.push({ label: v, group: 'statuses', value: v }));
  return pills;
}

export function buildFilterQueryParams(f) {
  const params = {};
  if (f.keyword.trim()) params.keyword = f.keyword.trim();
  if (f.categories.length) params.categories = f.categories.join(',');
  if (f.season.length) params.seasonTags = f.season.join(',');
  if (f.style.length) params.styleTags = f.style.join(',');
  if (f.occasion.length) params.occasionTags = f.occasion.join(',');
  if (f.preference.length) params.preferenceTags = f.preference.join(',');
  if (f.statuses.length) params.statuses = f.statuses.join(',');
  return params;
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
  const tops = items.filter((i) => i.category === '上衣' || i.category === '外套');
  const bottoms = items.filter((i) => i.category === '裤装' || i.category === '裙子');
  const shoes = items.filter((i) => i.category === '鞋子');
  const accents = items.filter((i) => i.category === '包包' || i.category === '配饰');

  const missing = [];
  if (tops.length === 0) missing.push('上衣');
  if (bottoms.length === 0) missing.push('下衣');
  if (shoes.length === 0) missing.push('鞋子');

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
