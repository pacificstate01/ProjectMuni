import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token to all requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        const refreshToken = localStorage.getItem('refresh_token');
        const response = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, {
          refresh: refreshToken
        });
        
        const newAccessToken = response.data.access;
        localStorage.setItem('access_token', newAccessToken);
        
        // Retry the original request with new token
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Redirect to login if refresh fails
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/token/', credentials),
  register: (userData) => api.post('/auth/register/', userData),
  getUserInfo: () => api.get('/auth/user/me/'),
  refreshToken: (refresh) => api.post('/auth/token/refresh/', { refresh }),
};

// Forms API
export const formsAPI = {
  // Form 2A endpoints
  submitForm2A: (formData) => api.post('/subvencion/form2a/', formData),
  saveForm2ADraft: (formData) => api.post('/subvencion/form2a/save_draft/', formData),
  getForm2ADrafts: () => api.get('/subvencion/form2a/'),
  getForm2ADraft: (id) => api.get(`/subvencion/form2a/${id}/`),
  updateForm2ADraft: (id, formData) => api.patch(`/subvencion/form2a/${id}/update_draft/`, formData),
  submitForm2AFinal: (id) => api.post(`/subvencion/form2a/${id}/submit/`),
  
  // Form 2B endpoints
  submitForm2B: (formData) => api.post('/subvencion/form2b/', formData),
  saveForm2BDraft: (formData) => api.post('/subvencion/form2b/save_draft/', formData),
  getForm2BDrafts: () => api.get('/subvencion/form2b/'),
  getForm2BDraft: (id) => api.get(`/subvencion/form2b/${id}/`),
  updateForm2BDraft: (id, formData) => api.patch(`/subvencion/form2b/${id}/update_draft/`, formData),
  submitForm2BFinal: (id) => api.post(`/subvencion/form2b/${id}/submit/`),
};

export default api;