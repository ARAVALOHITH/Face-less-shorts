import { apiClient } from '../../services/apiClient';

export async function fetchBrief(contentId) {
  const { data } = await apiClient.get(`/content/${contentId}/brief`);
  return data.data;
}

export async function saveBrief(contentId, payload) {
  const { data } = await apiClient.put(`/content/${contentId}/brief`, payload);
  return data.data;
}
