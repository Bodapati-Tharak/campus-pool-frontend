import axios from 'axios';
import type {
  AIAssistantResponse,
  AdminOverview,
  AffordableFoodItem,
  Campus,
  Delivery,
  LiveOrderingSummary,
  Notification,
  OTPInfo,
  OTPVerifyResponse,
  Order,
  PaymentOut,
  Pool,
  PoolDetail,
  PoolPrediction,
  PoolRecommendation,
  PoolSuggestion,
  PoolSuggestionActionResponse,
  Restaurant,
  RestaurantDetail,
  SavingsDashboard,
  Student,
  University,
} from '../types';

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');
const BASE_URL = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

export function isAbsoluteApiBase(): boolean {
  return /^https?:\/\//i.test(API_BASE);
}

export function isMisconfiguredProductionApi(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  const isStaticPagesHost =
    host.endsWith('github.io') ||
    host.endsWith('gitlab.io') ||
    host.endsWith('pages.dev') ||
    host.endsWith('netlify.app');
  if (!isStaticPagesHost) return false;
  if (!isAbsoluteApiBase()) return true;
  try {
    const apiHost = new URL(API_BASE).hostname;
    return apiHost === host;
  } catch {
    return true;
  }
}

export const MISCONFIGURED_API_MESSAGE =
  'Backend API URL is not configured for this public GitHub Pages deployment. Set VITE_API_BASE_URL to your deployed FastAPI backend URL (e.g. https://<your-service>.onrender.com/api/v1) and rebuild.';

export const SESSION_ID_STORAGE_KEY = 'campus_pool_session_id';
export const SESSION_STUDENT_STORAGE_KEY = 'campus_pool_session_state';

export function resolveAssetUrl(path: string | undefined | null): string {
  if (!path) return '';
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) {
    return path;
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_URL}${cleanPath}`;
}

export function buildAppUrl(routePath: string): string {
  const cleanRoute = routePath.startsWith('/') ? routePath : `/${routePath}`;
  return `${window.location.origin}${BASE_URL}${cleanRoute}`;
}

export function generateUniqueSessionId(prefix = 'sess'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  const rand = Math.random().toString(36).slice(2, 12);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}${rand}`;
}

export function getOrCreateSessionId(): string {
  const existing =
    localStorage.getItem(SESSION_ID_STORAGE_KEY) ||
    localStorage.getItem('campus_pool_guest_id');
  if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) {
    localStorage.setItem(SESSION_ID_STORAGE_KEY, existing);
    return existing;
  }
  const created = generateUniqueSessionId();
  localStorage.setItem(SESSION_ID_STORAGE_KEY, created);
  return created;
}

export function getLiveWebSocketUrl(): string {
  if (/^https?:\/\//i.test(API_BASE)) {
    const wsBase = API_BASE.replace(/^http/i, 'ws');
    return `${wsBase}/ws/live`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${API_BASE}/ws/live`;
}

export const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const sessionId = getOrCreateSessionId();
  config.headers['X-Session-ID'] = sessionId;
  return config;
});

export function extractErrorMessage(err: unknown): string {
  if (isMisconfiguredProductionApi()) {
    return MISCONFIGURED_API_MESSAGE;
  }
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) return detail;
    if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);

    const status = err.response?.status;
    if (!err.response) {
      return `Unable to reach the Campus Pool backend API at ${API_BASE}. Please ensure the backend server is running and CORS allows ${window.location.origin}.`;
    }
    if (status === 404) {
      return `HTTP 404 Not Found from ${err.config?.url || API_BASE}. Check that the backend API is deployed and VITE_API_BASE_URL points to it.`;
    }
    if (status === 405) {
      return 'HTTP 405 Method Not Allowed: The request reached a static server or misconfigured endpoint instead of the Campus Pool backend API.';
    }
    if (status === 422) {
      return 'Please check your input fields and try again.';
    }
    if (status && status >= 500) {
      return 'Server error while processing your request. Please try again later.';
    }
    return err.message || 'Request failed';
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong';
}

export function createSessionApi(sessionId: string) {
  const client = axios.create({
    baseURL: API_BASE,
    headers: {
      'Content-Type': 'application/json',
      'X-Session-ID': sessionId,
    },
  });

  return {
    initSession: (displayName?: string) =>
      client
        .post<Student>('/session/init', displayName ? { display_name: displayName } : {})
        .then((r) => r.data),
    getMe: () => client.get<Student>('/students/me').then((r) => r.data),
    updateMe: (payload: Partial<Student>) =>
      client.put<Student>('/students/me', payload).then((r) => r.data),
    getOrders: () => client.get<Order[]>('/orders').then((r) => r.data),
    getPoolSuggestions: () =>
      client.get<PoolSuggestion[]>('/pool-suggestions').then((r) => r.data),
    acceptPoolSuggestion: (suggestionId: number) =>
      client
        .post<PoolSuggestionActionResponse>(`/pool-suggestions/${suggestionId}/accept`)
        .then((r) => r.data),
    declinePoolSuggestion: (suggestionId: number) =>
      client
        .post<PoolSuggestionActionResponse>(`/pool-suggestions/${suggestionId}/decline`)
        .then((r) => r.data),
    createPool: (payload: {
      restaurant_id: number;
      title?: string;
      hostel_id?: number | null;
      pickup_point?: string;
      min_participants?: number;
      max_capacity?: number;
      window_minutes?: number;
    }) => client.post<PoolDetail>('/pools', payload).then((r) => r.data),
    getPoolByCode: (code: string) =>
      client.get<PoolDetail>(`/pools/by-code/${encodeURIComponent(code)}`).then((r) => r.data),
    joinPool: (id: number) => client.post<PoolDetail>(`/pools/${id}/join`).then((r) => r.data),
    getMyPoolCart: (poolId: number) =>
      client.get<Order>(`/pools/${poolId}/my-cart`).then((r) => r.data),
    addCartItem: (
      poolId: number,
      payload: { menu_item_id: number; quantity: number; special_instructions?: string }
    ) => client.post<Order>(`/pools/${poolId}/my-cart/items`, payload).then((r) => r.data),
    addSoloCartItem: (payload: {
      restaurant_id: number;
      menu_item_id: number;
      quantity: number;
      special_instructions?: string;
    }) => client.post<Order>('/orders/solo/items', payload).then((r) => r.data),
    checkoutSoloOrder: (
      orderId: number,
      payload: { upi_id: string; simulate_failure?: boolean }
    ) => client.post<Order>(`/orders/${orderId}/checkout-solo`, payload).then((r) => r.data),
    payOrder: (payload: { order_id: number; upi_id: string; simulate_failure?: boolean }) =>
      client.post<PaymentOut>('/payments', payload).then((r) => r.data),
    getMyOrderOTP: (orderId: number) =>
      client.get<OTPInfo>(`/pickup/otp/${orderId}`).then((r) => r.data),
    getNotifications: () => client.get<Notification[]>('/notifications').then((r) => r.data),
  };
}

export const api = {
  // Universities, Campuses, Anonymous Browser Session & Live Counts
  getUniversities: () => apiClient.get<University[]>('/universities').then((r) => r.data),
  getUniversityDetail: (id: number) =>
    apiClient.get<University>(`/universities/${id}`).then((r) => r.data),
  getCampuses: () => apiClient.get<Campus[]>('/campuses').then((r) => r.data),
  initSession: (displayName?: string) =>
    apiClient
      .post<Student>('/session/init', displayName ? { display_name: displayName } : {})
      .then((r) => r.data),
  getLiveSummary: () =>
    apiClient.get<LiveOrderingSummary>('/live/summary').then((r) => r.data),
  getMe: () => apiClient.get<Student>('/students/me').then((r) => r.data),
  updateMe: (payload: Partial<Student>) =>
    apiClient.put<Student>('/students/me', payload).then((r) => r.data),
  getNotifications: () =>
    apiClient.get<Notification[]>('/notifications').then((r) => r.data),
  markNotificationRead: (id: number) =>
    apiClient.post<Notification>(`/notifications/${id}/read`).then((r) => r.data),
  markAllNotificationsRead: () =>
    apiClient.post<{ message: string }>('/notifications/read-all').then((r) => r.data),

  // Restaurants & Menus
  getRestaurants: (params?: {
    search?: string;
    category?: string;
    veg_only?: boolean;
    max_distance_km?: number;
    campus_id?: number;
  }) => apiClient.get<Restaurant[]>('/restaurants', { params }).then((r) => r.data),
  getRestaurantDetail: (id: number, campus_id?: number) =>
    apiClient.get<RestaurantDetail>(`/restaurants/${id}`, { params: { campus_id } }).then((r) => r.data),
  searchMenu: (params?: { q?: string; category?: string; veg_only?: boolean; max_price?: number }) =>
    apiClient.get('/menu/search', { params }).then((r) => r.data),

  // Pools
  getPools: (params?: { campus_id?: number; restaurant_id?: number; status?: string; mine?: boolean; code?: string }) =>
    apiClient.get<Pool[]>('/pools', { params }).then((r) => r.data),
  getPoolByCode: (code: string) =>
    apiClient.get<PoolDetail>(`/pools/by-code/${encodeURIComponent(code)}`).then((r) => r.data),
  getPoolDetail: (id: number) =>
    apiClient.get<PoolDetail>(`/pools/${id}`).then((r) => r.data),
  createPool: (payload: {
    restaurant_id: number;
    title?: string;
    hostel_id?: number | null;
    pickup_point?: string;
    min_participants?: number;
    max_capacity?: number;
    window_minutes?: number;
  }) => apiClient.post<PoolDetail>('/pools', payload).then((r) => r.data),
  joinPool: (id: number) =>
    apiClient.post<PoolDetail>(`/pools/${id}/join`).then((r) => r.data),
  leavePool: (id: number) =>
    apiClient.post<{ message: string; pool_status: string; remaining_participants: number }>(`/pools/${id}/leave`).then((r) => r.data),
  closePool: (id: number) =>
    apiClient.post<PoolDetail>(`/pools/${id}/close`).then((r) => r.data),
  dispatchPool: (id: number) =>
    apiClient.post<PoolDetail>(`/pools/${id}/dispatch`).then((r) => r.data),

  // Cart, Orders, Workflow A Solo Suggestions & Savings
  getOrders: () => apiClient.get<Order[]>('/orders').then((r) => r.data),
  getOrderDetail: (id: number) => apiClient.get<Order>(`/orders/${id}`).then((r) => r.data),
  addSoloCartItem: (payload: {
    restaurant_id: number;
    menu_item_id: number;
    quantity: number;
    special_instructions?: string;
  }) => apiClient.post<Order>('/orders/solo/items', payload).then((r) => r.data),
  checkoutSoloOrder: (orderId: number, payload: { upi_id: string; simulate_failure?: boolean }) =>
    apiClient.post<Order>(`/orders/${orderId}/checkout-solo`, payload).then((r) => r.data),
  getPoolSuggestions: () =>
    apiClient.get<PoolSuggestion[]>('/pool-suggestions').then((r) => r.data),
  acceptPoolSuggestion: (suggestionId: number) =>
    apiClient
      .post<PoolSuggestionActionResponse>(`/pool-suggestions/${suggestionId}/accept`)
      .then((r) => r.data),
  declinePoolSuggestion: (suggestionId: number) =>
    apiClient
      .post<PoolSuggestionActionResponse>(`/pool-suggestions/${suggestionId}/decline`)
      .then((r) => r.data),
  cancelOrder: (orderId: number) =>
    apiClient.post<Order>(`/orders/${orderId}/cancel`).then((r) => r.data),
  getMyPoolCart: (poolId: number) =>
    apiClient.get<Order>(`/pools/${poolId}/my-cart`).then((r) => r.data),
  addCartItem: (poolId: number, payload: { menu_item_id: number; quantity: number; special_instructions?: string }) =>
    apiClient.post<Order>(`/pools/${poolId}/my-cart/items`, payload).then((r) => r.data),
  updateCartItem: (orderId: number, orderItemId: number, payload: { quantity: number; special_instructions?: string }) =>
    apiClient.patch<Order>(`/orders/${orderId}/items/${orderItemId}`, payload).then((r) => r.data),
  getSavingsDashboard: () =>
    apiClient.get<SavingsDashboard>('/dashboard/savings').then((r) => r.data),

  // Payments, Delivery & OTP
  payOrder: (payload: { order_id: number; upi_id: string; simulate_failure?: boolean }) =>
    apiClient.post<PaymentOut>('/payments', payload).then((r) => r.data),
  getMyPayments: () => apiClient.get<PaymentOut[]>('/payments/my').then((r) => r.data),
  getPoolDelivery: (poolId: number) =>
    apiClient.get<Delivery>(`/deliveries/pool/${poolId}`).then((r) => r.data),
  advanceDelivery: (poolId: number, payload?: { target_stage?: number; note?: string }) =>
    apiClient.post<Delivery>(`/deliveries/pool/${poolId}/advance`, payload || {}).then((r) => r.data),
  getMyOrderOTP: (orderId: number) =>
    apiClient.get<OTPInfo>(`/pickup/otp/${orderId}`).then((r) => r.data),
  verifyPickupOTP: (payload: { order_id: number; otp_code: string }) =>
    apiClient.post<OTPVerifyResponse>('/pickup/verify', payload).then((r) => r.data),

  // AI
  getPoolRecommendations: (params?: { restaurant_id?: number; tags?: string }) =>
    apiClient.get<PoolRecommendation[]>('/ai/recommendations/pools', { params }).then((r) => r.data),
  getAffordableFood: (params?: { budget?: number; veg_only?: boolean }) =>
    apiClient.get<AffordableFoodItem[]>('/ai/recommendations/food', { params }).then((r) => r.data),
  predictPool: (poolId: number) =>
    apiClient.get<PoolPrediction>(`/ai/predict/${poolId}`).then((r) => r.data),
  askAssistant: (payload: { question: string; budget?: number }) =>
    apiClient.post<AIAssistantResponse>('/ai/assistant', payload).then((r) => r.data),

  // Operations & Simulator Console (No Authentication Required)
  getAdminOverview: () =>
    apiClient.get<AdminOverview>('/admin/overview').then((r) => r.data),
  adminAdvanceDelivery: (poolId: number, payload?: { target_stage?: number; note?: string }) =>
    apiClient.post<Delivery>(`/admin/pools/${poolId}/advance-delivery`, payload || {}).then((r) => r.data),
  adminResetDemo: () => apiClient.post('/admin/reset-demo').then((r) => r.data),
};
