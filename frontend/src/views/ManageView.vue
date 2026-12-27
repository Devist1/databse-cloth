<template>
  <div class="manage-page">
    <div class="collection-bar">
      <div class="collection-title-wrap">
        <h1 class="page-title">分类、标签与色系管理</h1>
        <span class="page-subtitle-en">Manage</span>
      </div>
    </div>

    <section class="manage-section">
      <div class="section-header">
        <div class="section-header-left">
          <h2 class="section-title">衣物分类</h2>
        </div>
        <button type="button" class="btn btn-primary btn-sm" @click="addCategory">新增分类</button>
      </div>

      <div class="manage-list">
        <div v-for="cat in categories" :key="cat.id" class="manage-row">
          <span class="manage-name">{{ cat.name }}</span>
          <span class="manage-meta">排序 {{ cat.sortOrder }}</span>
          <div class="manage-actions">
            <button type="button" class="btn btn-outline btn-sm" @click="renameCategory(cat)">改名</button>
            <button type="button" class="btn btn-danger-outline btn-sm" @click="deleteCategory(cat)">删除</button>
          </div>
        </div>
        <p v-if="categories.length === 0" class="empty-hint">暂无分类</p>
      </div>
    </section>

    <section class="manage-section">
      <div class="section-header">
        <div class="section-header-left">
          <h2 class="section-title">标签</h2>
        </div>
        <div class="manage-header-actions">
          <button type="button" class="btn btn-outline btn-sm" @click="openMerge">合并标签</button>
          <button type="button" class="btn btn-primary btn-sm" @click="addTag">新增标签</button>
        </div>
      </div>

      <div v-for="grp in tagGroupRows" :key="grp.type" class="tag-group-block">
        <div class="tag-group-label">{{ grp.type }}</div>
        <div class="manage-chips">
          <span v-for="t in grp.items" :key="t.id" class="manage-chip">
            <span>{{ t.name }}</span>
            <button type="button" class="chip-btn" title="改名" @click="renameTag(t)">✎</button>
            <button type="button" class="chip-btn" title="删除" @click="deleteTag(t)">×</button>
          </span>
          <p v-if="grp.items.length === 0" class="empty-hint-inline">（空）</p>
        </div>
      </div>
    </section>

    <section class="manage-section">
      <div class="section-header">
        <div class="section-header-left">
          <h2 class="section-title">色系与颜色</h2>
        </div>
        <button type="button" class="btn btn-primary btn-sm" @click="addColorGroup">新增色系</button>
      </div>

      <div v-for="g in colorGroups" :key="g.id" class="tag-group-block">
        <div class="color-group-head">
          <span class="tag-group-label" style="margin-bottom: 0;">{{ g.name }}</span>
          <div class="manage-actions">
            <button type="button" class="btn btn-outline btn-sm" @click="addColor(g)">新增颜色</button>
            <button type="button" class="btn btn-outline btn-sm" @click="renameColorGroup(g)">改名</button>
            <button type="button" class="btn btn-danger-outline btn-sm" @click="deleteColorGroup(g)">删除</button>
          </div>
        </div>
        <div class="manage-chips">
          <span v-for="c in g.colors" :key="c.id" class="manage-chip">
            <span>{{ c.name }}</span>
            <button type="button" class="chip-btn" title="改名" @click="renameColor(c)">✎</button>
            <button type="button" class="chip-btn" title="删除" @click="deleteColor(c)">×</button>
          </span>
          <p v-if="g.colors.length === 0" class="empty-hint-inline">（空）</p>
        </div>
      </div>
      <p v-if="colorGroups.length === 0" class="empty-hint">暂无色系</p>
    </section>

    <el-dialog v-model="mergeVisible" title="合并标签" width="420px">
      <div class="field">
        <label class="field-label">标签类型</label>
        <select v-model="mergeForm.type" class="select">
          <option v-for="t in TAG_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>
      <div class="field">
        <label class="field-label">选择要合并的标签（合并后这些标签会消失）</label>
        <div class="merge-options">
          <label v-for="t in mergeCandidates" :key="t.id" class="merge-option">
            <input v-model="mergeForm.sourceNames" type="checkbox" :value="t.name" />
            <span>{{ t.name }}</span>
          </label>
          <p v-if="mergeCandidates.length === 0" class="empty-hint-inline">该类型暂无标签</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label">合并为目标标签名</label>
        <input v-model="mergeForm.targetName" class="input" type="text" placeholder="保留的标签名" />
      </div>
      <template #footer>
        <button type="button" class="btn btn-outline btn-sm" @click="mergeVisible = false">取消</button>
        <button type="button" class="btn btn-primary btn-sm" @click="doMerge">合并</button>
      </template>
    </el-dialog>

    <el-dialog v-model="addTagVisible" title="新增标签" width="360px">
      <div class="field">
        <label class="field-label">标签类型</label>
        <select v-model="addTagForm.type" class="select">
          <option v-for="t in TAG_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>
      <div class="field">
        <label class="field-label">标签名称</label>
        <input v-model="addTagForm.name" class="input" type="text" placeholder="例如：法式" />
      </div>
      <template #footer>
        <button type="button" class="btn btn-outline btn-sm" @click="addTagVisible = false">取消</button>
        <button type="button" class="btn btn-primary btn-sm" @click="doAddTag">保存</button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { metaApi } from '../api';
import { useMeta } from '../composables/useMeta';

const TAG_TYPES = ['季节', '风格', '场合', '喜欢程度', '自定义'];

const { categories, tagList, colorGroups, loadMeta, invalidateMeta } = useMeta();

const mergeVisible = ref(false);
const addTagVisible = ref(false);
const mergeForm = reactive({ type: '风格', sourceNames: [], targetName: '' });
const addTagForm = reactive({ type: '自定义', name: '' });

const tagGroupRows = computed(() => {
  return TAG_TYPES.map((type) => ({
    type,
    items: tagList.value.filter((t) => t.type === type)
  }));
});

const mergeCandidates = computed(() =>
  tagList.value.filter((t) => t.type === mergeForm.type)
);

async function refresh() {
  await loadMeta(true);
}

async function addCategory() {
  const { value } = await ElMessageBox.prompt('请输入新分类名称', '新增分类', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputPattern: /\S+/,
    inputErrorMessage: '名称不能为空'
  }).catch(() => ({}));
  if (!value) return;
  try {
    await metaApi.createCategory({ name: value.trim() });
    ElMessage.success('已新增分类');
    invalidateMeta();
    await refresh();
  } catch (err) {
    ElMessage.error(err.message);
  }
}

async function renameCategory(cat) {
  const { value } = await ElMessageBox.prompt('修改分类名称', '改名', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputValue: cat.name,
    inputPattern: /\S+/,
    inputErrorMessage: '名称不能为空'
  }).catch(() => ({}));
  if (!value || value.trim() === cat.name) return;
  try {
    await metaApi.updateCategory(cat.id, { name: value.trim(), sortOrder: cat.sortOrder });
    ElMessage.success('已改名');
    invalidateMeta();
    await refresh();
  } catch (err) {
    ElMessage.error(err.message);
  }
}

async function deleteCategory(cat) {
  try {
    await ElMessageBox.confirm(`确定删除分类「${cat.name}」吗？`, '删除分类', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning'
    });
    await metaApi.deleteCategory(cat.id);
    ElMessage.success('已删除分类');
    invalidateMeta();
    await refresh();
  } catch (err) {
    if (err !== 'cancel' && err !== 'close') {
      ElMessage.error(err.message || '删除失败');
    }
  }
}

async function addTag() {
  addTagForm.type = '自定义';
  addTagForm.name = '';
  addTagVisible.value = true;
}

async function doAddTag() {
  if (!addTagForm.name.trim()) {
    ElMessage.error('请填写标签名称');
    return;
  }
  try {
    await metaApi.createTag({ name: addTagForm.name.trim(), type: addTagForm.type });
    ElMessage.success('已新增标签');
    addTagVisible.value = false;
    invalidateMeta();
    await refresh();
  } catch (err) {
    ElMessage.error(err.message);
  }
}

async function renameTag(t) {
  const { value } = await ElMessageBox.prompt('修改标签名称', '改名', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputValue: t.name,
    inputPattern: /\S+/,
    inputErrorMessage: '名称不能为空'
  }).catch(() => ({}));
  if (!value || value.trim() === t.name) return;
  try {
    await metaApi.updateTag(t.id, { name: value.trim() });
    ElMessage.success('已改名');
    invalidateMeta();
    await refresh();
  } catch (err) {
    ElMessage.error(err.message);
  }
}

async function deleteTag(t) {
  try {
    await ElMessageBox.confirm(`确定删除标签「${t.name}」吗？相关衣物会失去该标签。`, '删除标签', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning'
    });
    await metaApi.deleteTag(t.id);
    ElMessage.success('已删除标签');
    invalidateMeta();
    await refresh();
  } catch (err) {
    if (err !== 'cancel' && err !== 'close') {
      ElMessage.error(err.message || '删除失败');
    }
  }
}

function openMerge() {
  mergeForm.type = '风格';
  mergeForm.sourceNames = [];
  mergeForm.targetName = '';
  mergeVisible.value = true;
}

async function doMerge() {
  if (!mergeForm.targetName.trim()) {
    ElMessage.error('请填写目标标签名');
    return;
  }
  if (!mergeForm.sourceNames.length) {
    ElMessage.error('请至少选择一个要合并的标签');
    return;
  }
  try {
    await metaApi.mergeTags({
      type: mergeForm.type,
      targetName: mergeForm.targetName.trim(),
      sourceNames: [...mergeForm.sourceNames]
    });
    ElMessage.success('合并完成');
    mergeVisible.value = false;
    invalidateMeta();
    await refresh();
  } catch (err) {
    ElMessage.error(err.message);
  }
}

async function addColorGroup() {
  const { value } = await ElMessageBox.prompt('请输入新色系名称', '新增色系', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputPattern: /\S+/,
    inputErrorMessage: '名称不能为空'
  }).catch(() => ({}));
  if (!value) return;
  try {
    await metaApi.createColorGroup({ name: value.trim() });
    ElMessage.success('已新增色系');
    invalidateMeta();
    await refresh();
  } catch (err) {
    ElMessage.error(err.message);
  }
}

async function renameColorGroup(g) {
  const { value } = await ElMessageBox.prompt('修改色系名称', '改名', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputValue: g.name,
    inputPattern: /\S+/,
    inputErrorMessage: '名称不能为空'
  }).catch(() => ({}));
  if (!value || value.trim() === g.name) return;
  try {
    await metaApi.updateColorGroup(g.id, { name: value.trim(), sortOrder: g.sortOrder });
    ElMessage.success('已改名');
    invalidateMeta();
    await refresh();
  } catch (err) {
    ElMessage.error(err.message);
  }
}

async function deleteColorGroup(g) {
  try {
    await ElMessageBox.confirm(`确定删除色系「${g.name}」吗？该色系下的颜色选项会一并删除，已有衣物记录不会被删除。`, '删除色系', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning'
    });
    await metaApi.deleteColorGroup(g.id);
    ElMessage.success('已删除色系');
    invalidateMeta();
    await refresh();
  } catch (err) {
    if (err !== 'cancel' && err !== 'close') {
      ElMessage.error(err.message || '删除失败');
    }
  }
}

async function addColor(g) {
  const { value } = await ElMessageBox.prompt(`在「${g.name}」下新增颜色`, '新增颜色', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputPattern: /\S+/,
    inputErrorMessage: '名称不能为空'
  }).catch(() => ({}));
  if (!value) return;
  try {
    await metaApi.createColor(g.id, { name: value.trim() });
    ElMessage.success('已新增颜色');
    invalidateMeta();
    await refresh();
  } catch (err) {
    ElMessage.error(err.message);
  }
}

async function renameColor(c) {
  const { value } = await ElMessageBox.prompt('修改颜色名称（使用该颜色的衣物会同步更新）', '改名', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputValue: c.name,
    inputPattern: /\S+/,
    inputErrorMessage: '名称不能为空'
  }).catch(() => ({}));
  if (!value || value.trim() === c.name) return;
  try {
    await metaApi.updateColor(c.id, { name: value.trim() });
    ElMessage.success('已改名');
    invalidateMeta();
    await refresh();
  } catch (err) {
    ElMessage.error(err.message);
  }
}

async function deleteColor(c) {
  try {
    await ElMessageBox.confirm(`确定删除颜色「${c.name}」吗？已有衣物中记录的颜色不会被删除，但新建/编辑时不再提供该选项。`, '删除颜色', {
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      type: 'warning'
    });
    await metaApi.deleteColor(c.id);
    ElMessage.success('已删除颜色');
    invalidateMeta();
    await refresh();
  } catch (err) {
    if (err !== 'cancel' && err !== 'close') {
      ElMessage.error(err.message || '删除失败');
    }
  }
}

onMounted(refresh);
</script>

<style scoped>
.manage-page {
  padding: 24px;
  max-width: 960px;
  margin: 0 auto;
}

.manage-section {
  background: #fff;
  border-radius: 14px;
  padding: 20px 24px;
  margin-bottom: 20px;
}

.manage-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.manage-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #faf7f4;
}

.manage-name {
  font-weight: 600;
  color: #2b2320;
  min-width: 80px;
}

.manage-meta {
  color: #a08c80;
  font-size: 13px;
  flex: 1;
}

.manage-actions {
  display: flex;
  gap: 8px;
}

.manage-header-actions {
  display: flex;
  gap: 8px;
}

.tag-group-block {
  margin-top: 16px;
}

.color-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.tag-group-label {
  font-size: 13px;
  color: #a08c80;
  margin-bottom: 8px;
}

.manage-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.manage-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 999px;
  background: #f2ece7;
  font-size: 14px;
  color: #4a3d35;
}

.chip-btn {
  border: none;
  background: none;
  cursor: pointer;
  color: #a08c80;
  font-size: 13px;
  padding: 0 2px;
}

.chip-btn:hover {
  color: #2b2320;
}

.merge-options {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.merge-option {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
}

.empty-hint {
  color: #a08c80;
  font-size: 14px;
  padding: 8px 0;
}

.empty-hint-inline {
  color: #c0b4aa;
  font-size: 13px;
  margin: 0;
}
</style>
