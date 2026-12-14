import { apiClient } from '../../services/apiClient';

export async function fetchCategories(params = {}) {
  const { data } = await apiClient.get('/categories', { params });
  return data.data;
}

export async function createCategory(payload) {
  const { data } = await apiClient.post('/categories', payload);
  return data.data;
}

export async function updateCategory(id, payload) {
  const { data } = await apiClient.patch(`/categories/${id}`, payload);
  return data.data;
}

export async function deactivateCategory(id) {
  const { data } = await apiClient.delete(`/categories/${id}`);
  return data.data;
}
