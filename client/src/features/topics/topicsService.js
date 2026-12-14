import { apiClient } from '../../services/apiClient';

export async function fetchTopics(params = {}) {
  const { data } = await apiClient.get('/topics', { params });
  return {
    items: data.data ?? [],
    meta: data.meta ?? { page: 1, limit: 10, total: 0, totalPages: 1 },
  };
}

export async function createTopic(payload) {
  const { data } = await apiClient.post('/topics', payload);
  return data.data;
}

export async function updateTopic(id, payload) {
  const { data } = await apiClient.patch(`/topics/${id}`, payload);
  return data.data;
}

export async function deleteTopic(id) {
  const { data } = await apiClient.delete(`/topics/${id}`);
  return data.data;
}

export async function promoteTopic(id, payload = {}) {
  const { data } = await apiClient.post(`/topics/${id}/promote`, payload);
  return data.data;
}
