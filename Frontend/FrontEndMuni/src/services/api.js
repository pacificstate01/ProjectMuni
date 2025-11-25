import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

// Create axios instance for regular users
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Create separate axios instance for admin requests
const adminApi = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for regular user requests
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

// Request interceptor for ADMIN requests - uses admin token
adminApi.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('admin_access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for ADMIN requests
adminApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        const refreshToken = localStorage.getItem('admin_refresh_token');
        const response = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, {
          refresh: refreshToken
        });
        
        const newAccessToken = response.data.access;
        localStorage.setItem('admin_access_token', newAccessToken);
        
        // Retry the original request with new token
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return adminApi(originalRequest);
      } catch (refreshError) {
        // Redirect to admin login if refresh fails
        localStorage.removeItem('admin_access_token');
        localStorage.removeItem('admin_refresh_token');
        localStorage.removeItem('admin_user');
        window.location.href = '/admin';
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);

// Response interceptor for regular user requests (your existing code)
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
        
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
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

// ADMIN API - uses adminApi instance
export const adminAPI = {
    login: (credentials) => adminApi.post('/auth/admin/login/', credentials),
    createInspector: (inspectorData) => adminApi.post('/auth/inspectors/create/', inspectorData),
    listInspectors: () => adminApi.get('/auth/inspectors/list/'),
    
    // Updated methods with proper data extraction
    getConcursos: () => adminApi.get('/concursos/').then(res => res.data),
    getPostulaciones: () => adminApi.get('/postulaciones/').then(res => res.data),
    getStats: () => adminApi.get('/admin/stats/').then(res => res.data),
    deleteConcurso: (concursoId) => adminApi.delete(`/concursos/${concursoId}/`),
  };
// Regular user API - uses api instance
export const authAPI = {
  login: (credentials) => api.post('/auth/token/', credentials),
  register: (userData) => api.post('/auth/register/', userData),
  getUserInfo: () => api.get('/auth/user/me/'),
  refreshToken: (refresh) => api.post('/auth/token/refresh/', { refresh }),
  updateProfile: (userData) => api.put('/auth/user/update/', userData),
  changePassword: (passwordData) => api.post('/auth/user/change-password/', passwordData),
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