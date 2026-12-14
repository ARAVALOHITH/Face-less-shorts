import { apiClient } from '../../services/apiClient';

export async function fetchContentList(params = {}) {
  const { data } = await apiClient.get('/content', { params });
  return {
    items: data.data ?? [],
    meta: data.meta ?? { page: 1, limit: 10, total: 0, totalPages: 1 },
  };
}

export async function fetchContentSummary() {
  const { data } = await apiClient.get('/content/summary');
  return data.data;
}

export async function fetchContentById(id) {
  const { data } = await apiClient.get(`/content/${id}`);
  return data.data;
}

export async function createContentItem(payload) {
  const { data } = await apiClient.post('/content', payload);
  return data.data;
}

export async function updateContentItem(id, payload) {
  const { data } = await apiClient.patch(`/content/${id}`, payload);
  return data.data;
}

export async function deleteContentItem(id) {
  const { data } = await apiClient.delete(`/content/${id}`);
  return data.data;
}
