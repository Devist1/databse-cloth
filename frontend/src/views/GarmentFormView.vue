<template>
  <div class="subpage-nav">
    <button type="button" class="back-btn" @click="goBack">
      <svg class="icon-sm" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M10.5 3.5L6 8L10.5 12.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <span>返回</span>
    </button>
  </div>

  <div v-if="loading" class="loading-box">正在加载衣物数据...</div>

  <form v-else class="form-sheet" novalidate @submit.prevent="handleSubmit">
    <div class="form-sheet-head">
      <p class="eyebrow">{{ isEdit ? 'Edit Piece' : 'New Piece' }}</p>
      <h1 class="page-title">{{ isEdit ? '编辑衣物' : '新增衣物' }}</h1>
    </div>

    <p v-if="errorMsg" class="form-error">{{ errorMsg }}</p>

    <div class="form-layout-top">
      <div class="upload-frame">
        <label class="field-label">衣物主图</label>
        <div class="upload-preview" :class="{ 'has-image': Boolean(form.imageUrl) }" @click="triggerFileInput">
          <img v-if="form.imageUrl" :src="form.imageUrl" alt="主图预览" />
          <div v-else class="upload-placeholder">
            <svg viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <path d="M14 6V20M8 12L14 6L20 12" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M5 22H23" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
            </svg>
            <span>{{ uploading ? '上传中...' : '上传主图' }}</span>
            <small>支持 JPG / PNG / WEBP</small>
          </div>
        </div>
        <input ref="fileInputRef" type="file" accept="image/png,image/jpeg,image/webp" hidden @change="onFileSelected" />
        <div class="upload-controls">
          <button type="button" class="btn btn-outline btn-sm" :disabled="uploading" @click="triggerFileInput">
            {{ uploading ? '上传中...' : '选择图片' }}
          </button>
          <button v-if="form.imageUrl" type="button" class="btn btn-danger-outline btn-sm" @click="form.imageUrl = ''">移除</button>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="field is-full">
          <label class="field-label" for="fName">衣物名称<span class="req">*</span></label>
          <input id="fName" v-model="form.name" class="input" type="text" placeholder="例如：白色衬衫" />
        </div>

        <div class="field">
          <label class="field-label" for="fCategory">分类<span class="req">*</span></label>
          <select id="fCategory" v-model="form.category" class="select">
            <option v-for="c in CATEGORIES" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>

        <div class="field">
          <label class="field-label" for="fColor">颜色<span class="req">*</span></label>
          <input id="fColor" v-model="form.color" class="input" type="text" placeholder="例如：白色、米色" />
        </div>

        <div class="field">
          <label class="field-label" for="fSize">尺码</label>
          <select id="fSize" v-model="form.size" class="select">
            <option v-for="s in SIZES" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>

        <div class="field">
          <label class="field-label" for="fStatus">状态</label>
          <select id="fStatus" v-model="form.status" class="select">
            <option v-for="s in STATUSES" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>

        <div class="field">
          <label class="field-label" for="fBrand">品牌</label>
          <input id="fBrand" v-model="form.brand" class="input" type="text" placeholder="例如：COS / UNIQLO" />
        </div>

        <div class="field">
          <label class="field-label" for="fPrice">价格（元）</label>
          <input id="fPrice" v-model="form.price" class="input" type="number" min="0" step="1" placeholder="可选" />
        </div>
      </div>
    </div>

    <div class="form-tags-block">
      <div v-for="(group, key) in TAG_GROUPS" :key="key" class="tag-selector-row">
        <span class="field-label">{{ group.label }}标签<span v-if="key === 'season'" class="req">*</span></span>
        <div class="chip-list">
          <button
            v-for="opt in group.options"
            :key="opt"
            type="button"
            class="chip"
            :class="{ 'is-selected': form[group.prop].includes(opt) }"
            @click="toggleTag(group.prop, opt)"
          >{{ opt }}</button>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="fCustomTags">自定义标签</label>
        <input id="fCustomTags" v-model="form.customTagsText" class="input" type="text" placeholder="多个标签请用逗号分隔，例如：百褶，学院感" />
      </div>

      <div class="field">
        <label class="field-label" for="fDesc">备注</label>
        <textarea id="fDesc" v-model="form.description" class="textarea" placeholder="记录面料、版型或穿搭心得"></textarea>
      </div>
    </div>

    <div class="form-actions">
      <button type="button" class="btn btn-outline" @click="goBack">取消</button>
      <button type="submit" class="btn btn-primary" :disabled="submitting">
        {{ submitting ? '保存中...' : isEdit ? '保存修改' : '保存衣物' }}
      </button>
    </div>
  </form>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { clothesApi, metaApi } from '../api';
import { CATEGORIES, SIZES, STATUSES, TAG_GROUPS } from '../constants/options';

const route = useRoute();
const router = useRouter();

const isEdit = computed(() => Boolean(route.params.id));
const loading = ref(false);
const uploading = ref(false);
const submitting = ref(false);
const errorMsg = ref('');
const fileInputRef = ref(null);

const form = reactive({
  name: '',
  category: '上衣',
  color: '',
  size: 'M',
  brand: '',
  price: '',
  status: '在衣橱',
  imageUrl: '',
  seasonTags: [],
  styleTags: [],
  occasionTags: [],
  preferenceTags: [],
  customTagsText: '',
  description: ''
});

function toggleTag(prop, val) {
  const arr = form[prop];
  const idx = arr.indexOf(val);
  if (idx >= 0) arr.splice(idx, 1);
  else arr.push(val);
}

function triggerFileInput() {
  fileInputRef.value?.click();
}

async function onFileSelected(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  uploading.value = true;
  try {
    const res = await metaApi.uploadImage(file);
    form.imageUrl = res.imageUrl;
    ElMessage.success('图片上传成功');
  } catch (err) {
    ElMessage.error(err.message);
  } finally {
    uploading.value = false;
    e.target.value = '';
  }
}

function goBack() {
  if (isEdit.value) router.push(`/clothes/${route.params.id}`);
  else router.push('/closet');
}

async function handleSubmit() {
  errorMsg.value = '';
  if (!form.name.trim()) {
    errorMsg.value = '请填写衣物名称。';
    return;
  }
  if (!form.color.trim()) {
    errorMsg.value = '请填写衣物颜色。';
    return;
  }
  if (form.seasonTags.length === 0) {
    errorMsg.value = '请至少选择一个季节标签。';
    return;
  }

  const customTags = Array.from(
    new Set(
      form.customTagsText
        .split(/[,，、\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );

  const payload = {
    name: form.name.trim(),
    category: form.category,
    color: form.color.trim(),
    size: form.size,
    brand: form.brand.trim(),
    price: form.price === '' ? '' : Number(form.price),
    status: form.status,
    imageUrl: form.imageUrl,
    seasonTags: [...form.seasonTags],
    styleTags: [...form.styleTags],
    occasionTags: [...form.occasionTags],
    preferenceTags: [...form.preferenceTags],
    customTags,
    description: form.description.trim()
  };

  submitting.value = true;
  try {
    if (isEdit.value) {
      await clothesApi.update(route.params.id, payload);
      ElMessage.success(`已更新「${payload.name}」`);
      router.push(`/clothes/${route.params.id}`);
    } else {
      const created = await clothesApi.create(payload);
      ElMessage.success(`已添加「${payload.name}」`);
      router.push(`/clothes/${created.id}`);
    }
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    submitting.value = false;
  }
}

onMounted(async () => {
  if (!isEdit.value) return;
  loading.value = true;
  try {
    const data = await clothesApi.detail(route.params.id);
    Object.assign(form, {
      name: data.name,
      category: data.category,
      color: data.color,
      size: data.size || 'M',
      brand: data.brand || '',
      price: data.price !== '' && data.price !== null ? String(data.price) : '',
      status: data.status || '在衣橱',
      imageUrl: data.imageUrl || '',
      seasonTags: [...(data.seasonTags || [])],
      styleTags: [...(data.styleTags || [])],
      occasionTags: [...(data.occasionTags || [])],
      preferenceTags: [...(data.preferenceTags || [])],
      customTagsText: (data.customTags || []).join('，'),
      description: data.description || ''
    });
  } catch (err) {
    ElMessage.error(err.message);
    router.replace('/closet');
  } finally {
    loading.value = false;
  }
});
</script>
