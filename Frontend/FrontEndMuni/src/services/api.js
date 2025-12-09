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
        
        
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return adminApi(originalRequest);
      } catch (refreshError) {
        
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

// ADMIN API 
export const adminAPI = {
  login: (credentials) => adminApi.post('/auth/admin/login/', credentials),
  createInspector: (inspectorData) => adminApi.post('/auth/inspectors/create/', inspectorData),
  listInspectors: () => adminApi.get('/auth/inspectors/list/'),
  deleteInspector: (inspectorId) => adminApi.delete(`/auth/inspectors/${inspectorId}/`),
  // Concursos methods
  getConcursos: () => adminApi.get('/concursos/').then(res => res.data),
  createConcurso: (concursoData) => adminApi.post('/concursos/', concursoData),
  updateConcurso: (id, concursoData) => adminApi.put(`/concursos/${id}/`, concursoData),
  deleteConcurso: (concursoId) => adminApi.delete(`/concursos/${concursoId}/`),
  getConcurso: (id) => adminApi.get(`/concursos/${id}/`).then(res => res.data),
  
  // Postulaciones methods
  getPostulaciones: () => adminApi.get('/postulaciones/').then(res => res.data),
  createPostulacion: (postulacionData) => adminApi.post('/postulaciones/', postulacionData),
  
  // Stats
  getStats: () => adminApi.get('/admin/stats/').then(res => res.data),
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
  // Form 2A endpoints - Accept single parameter with concurso inside
  submitForm2A: (formData) => api.post('/subvencion/form2a/', { ...formData, estado: "enviada" }),
  saveForm2ADraft: (formData) => api.post('/subvencion/form2a/', { ...formData, estado: "borrador" }),
  getForm2ADrafts: (concursoId = null) => 
    api.get(concursoId ? `/subvencion/form2a/?concurso=${concursoId}&estado=borrador` : '/subvencion/form2a/'),
  getMyForm2AForms: () => api.get('/subvencion/form2a/'),
  getForm2ADraft: (id) => api.get(`/subvencion/form2a/${id}/`),
  updateForm2ADraft: (id, formData) => 
    api.patch(`/subvencion/form2a/${id}/`, formData),
  submitForm2AFinal: (id) => 
    api.patch(`/subvencion/form2a/${id}/`, { estado: "enviada" }),
  
  // Form 2B endpoints - Accept single parameter with concurso inside
  submitForm2B: (formData) => api.post('/subvencion/form2b/', formData),
  saveForm2BDraft: (formData) => api.post('/subvencion/form2b/save_draft/', formData),
  getForm2BDrafts: (concursoId = null) => 
    api.get(concursoId ? `/subvencion/form2b/?concurso=${concursoId}` : '/subvencion/form2b/'),
  getForm2BDraft: (id) => api.get(`/subvencion/form2b/${id}/`),
  updateForm2BDraft: (id, formData) => 
    api.patch(`/subvencion/form2b/${id}/update_draft/`, formData),
  submitForm2BFinal: (id, concursoId) => 
    api.post(`/subvencion/form2b/${id}/submit/`, { concurso: concursoId }),
};


export default api;