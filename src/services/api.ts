import axios from 'axios';

const configuredApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');

export const IS_GITHUB_PAGES =
  typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');

export const HAS_EXTERNAL_API = Boolean(configuredApiUrl);

export const API_BASE_URL = configuredApiUrl ? `${configuredApiUrl}/api` : '/api';
export const SOCKET_BASE_URL = configuredApiUrl || undefined;

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let memoryToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  memoryToken = token;
}

api.interceptors.request.use((config) => {
  if (memoryToken) {
    config.headers.Authorization = `Bearer ${memoryToken}`;
  }
  return config;
});

export function extractApiError(err: unknown, fallback = 'Something went wrong.'): string {
  if (axios.isAxiosError(err)) {
    const contentType = String(err.response?.headers?.['content-type'] || '');
    const status = err.response?.status;
    if (
      (IS_GITHUB_PAGES && !HAS_EXTERNAL_API) ||
      status === 404 ||
      status === 405 ||
      contentType.includes('text/html')
    ) {
      return 'Backend server is not connected on this static site. Click "Explore Live Demo" to use TechNova Solutions, or deploy the Express backend and set VITE_API_URL.';
    }
    const msg = (err.response?.data as { error?: string } | undefined)?.error;
    if (msg) return msg;
    if (err.code === 'ERR_NETWORK') {
      return 'Unable to reach the backend API. Click "Explore Live Demo" to explore TechNova Solutions offline.';
    }
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
