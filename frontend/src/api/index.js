import axios from 'axios';
import { getToken, logout } from '../utils/auth';

const http = axios.create({
  baseURL: '/api',
  timeout: 15000
});

http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (response) => {
    const payload = response.data;
    if (payload && typeof payload.code === 'number' && payload.code !== 0) {
      return Promise.reject(new Error(payload.message || '请求失败'));
    }
    return payload ? payload.data : response.data;
  },
  (error) => {
    if (error?.response?.status === 401) {
      logout();
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    const msg =
      error?.response?.data?.message ||
      error?.message ||
      '网络异常，请确认后端服务与数据库已启动';
    return Promise.reject(new Error(msg));
  }
);

export const authApi = {
  login(data) {
    return http.post('/auth/login', data);
  },
  register(data) {
    return http.post('/auth/register', data);
  },
  me() {
    return http.get('/auth/me');
  }
};

export const clothesApi = {
  list(params = {}) {
    return http.get('/clothes', { params });
  },
  detail(id) {
    return http.get(`/clothes/${id}`);
  },
  create(data) {
    return http.post('/clothes', data);
  },
  update(id, data) {
    return http.put(`/clothes/${id}`, data);
  },
  updateStatus(id, status) {
    return http.patch(`/clothes/${id}/status`, { status });
  },
  remove(id) {
    return http.delete(`/clothes/${id}`);
  }
};

export const outfitsApi = {
  list(params = {}) {
    return http.get('/outfits', { params });
  },
  detail(id) {
    return http.get(`/outfits/${id}`);
  },
  create(data) {
    return http.post('/outfits', data);
  },
  update(id, data) {
    return http.put(`/outfits/${id}`, data);
  },
  remove(id) {
    return http.delete(`/outfits/${id}`);
  }
};

export const metaApi = {
  categories() {
    return http.get('/categories');
  },
  tags(type) {
    return http.get('/tags', { params: type ? { type } : {} });
  },
  statuses() {
    return http.get('/statuses');
  },
  colorGroups() {
    return http.get('/color-groups');
  },
  createCategory(data) {
    return http.post('/categories', data);
  },
  updateCategory(id, data) {
    return http.put(`/categories/${id}`, data);
  },
  deleteCategory(id) {
    return http.delete(`/categories/${id}`);
  },
  createTag(data) {
    return http.post('/tags', data);
  },
  updateTag(id, data) {
    return http.put(`/tags/${id}`, data);
  },
  deleteTag(id) {
    return http.delete(`/tags/${id}`);
  },
  mergeTags(data) {
    return http.post('/tags/merge', data);
  },
  createColorGroup(data) {
    return http.post('/color-groups', data);
  },
  updateColorGroup(id, data) {
    return http.put(`/color-groups/${id}`, data);
  },
  deleteColorGroup(id) {
    return http.delete(`/color-groups/${id}`);
  },
  createColor(groupId, data) {
    return http.post(`/color-groups/${groupId}/colors`, data);
  },
  updateColor(id, data) {
    return http.put(`/colors/${id}`, data);
  },
  deleteColor(id) {
    return http.delete(`/colors/${id}`);
  },
  uploadImage(file) {
    const formData = new FormData();
    formData.append('file', file);
    return http.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  }
};
