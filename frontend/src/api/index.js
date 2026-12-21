import axios from 'axios';

const http = axios.create({
  baseURL: '/api',
  timeout: 15000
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
    const msg =
      error?.response?.data?.message ||
      error?.message ||
      '网络异常，请确认后端服务与数据库已启动';
    return Promise.reject(new Error(msg));
  }
);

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
  uploadImage(file) {
    const formData = new FormData();
    formData.append('file', file);
    return http.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  }
};
