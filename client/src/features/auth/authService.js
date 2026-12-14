import { apiClient, getCsrfTokenFromCookie } from '../../services/apiClient';

export async function registerAccount(payload) {
  const { data } = await apiClient.post('/auth/register', payload);
  return data.data;
}

export async function loginAccount(payload) {
  const { data } = await apiClient.post('/auth/login', payload);
  return data.data;
}

export async function refreshAuthSession() {
  const csrfToken = getCsrfTokenFromCookie();
  if (!csrfToken) {
    return null;
  }
  const { data } = await apiClient.post('/auth/refresh');
  return data.data;
}

export async function logoutAccount() {
  await apiClient.post('/auth/logout');
}

export async function logoutAllDevices() {
  await apiClient.post('/auth/logout-all');
}

export async function fetchCurrentUser() {
  const { data } = await apiClient.get('/auth/me');
  return data.data;
}

export async function updateProfile(payload) {
  const { data } = await apiClient.patch('/auth/me', payload);
  return data.data;
}

export async function changeAccountPassword(payload) {
  const { data } = await apiClient.post('/auth/change-password', payload);
  return data.data;
}

export async function updateCurrentWorkspace(payload) {
  const { data } = await apiClient.patch('/workspaces/current', payload);
  return data.data;
}
