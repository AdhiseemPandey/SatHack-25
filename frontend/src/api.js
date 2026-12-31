import axios from 'axios';

// Development runs the API on a separate port. In production, leave this empty
// for same-origin requests or set REACT_APP_API_URL to the public API URL.
const configuredBaseUrl = process.env.REACT_APP_API_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://'+window.location.hostname+':5000' : '');

export const API_BASE_URL = configuredBaseUrl.replace(/\/$/, '');

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 35000,
  withCredentials: true,
});

api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && !error.config.url.startsWith('/auth/')) {
    window.dispatchEvent(new Event('session-expired'));
  }
  return Promise.reject(error);
});

export function getApiError(error, fallback = 'Something went wrong. Please try again.') {
  if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (!axios.isAxiosError(error)) return error.message || fallback;
  if (!error.response) return 'Unable to reach the security service. Check your connection and try again.';
  return error.response.data?.error || error.response.data?.message || fallback;
}

export const securityApi = {
  health: () => api.get('/health'),
  scanEmail: (emailContent) => api.post('/scan/email', { emailContent, scanType: 'comprehensive' }),
  scanTransaction: (transactionData) => api.post('/scan/transaction', { transactionData }),
  autoScanTransaction: (userAddress) => api.post('/scan/auto-scan', { userAddress }),
  scanDailyUsage: (activityData, activityType) => api.post('/daily-usage/scan', { activityData, activityType }),
};

export default api;
