import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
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
    const msg = (err.response?.data as { error?: string } | undefined)?.error;
    if (msg) return msg;
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
