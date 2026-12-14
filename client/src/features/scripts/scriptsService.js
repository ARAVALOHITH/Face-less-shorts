import { apiClient } from '../../services/apiClient';

export async function fetchScriptVersions(contentId) {
  const { data } = await apiClient.get(`/content/${contentId}/scripts`);
  return data.data;
}

export async function createScriptVersion(contentId, payload) {
  const { data } = await apiClient.post(`/content/${contentId}/scripts`, payload);
  return data.data;
}

export async function activateScriptVersion(contentId, versionId) {
  const { data } = await apiClient.patch(
    `/content/${contentId}/scripts/${versionId}/activate`
  );
  return data.data;
}

export async function restoreScriptVersion(contentId, versionId) {
  const { data } = await apiClient.post(
    `/content/${contentId}/scripts/${versionId}/restore`
  );
  return data.data;
}

export async function exportActiveScript(contentId) {
  const { data } = await apiClient.get(`/content/${contentId}/scripts/active/export`);
  return data.data;
}
