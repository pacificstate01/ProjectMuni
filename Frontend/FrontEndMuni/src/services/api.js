import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const adminApi = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});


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
  
  // This matches the @api_view(['PATCH']) in your Django views
  toggleInspectorStatus: (inspectorId) => adminApi.patch(`/auth/inspectors/${inspectorId}/toggle-status/`),

  // You can keep this for emergency hard-deletes, or remove it if you want to ban hard-deletes entirely
  deleteInspector: (inspectorId) => adminApi.delete(`/auth/inspectors/${inspectorId}/`),

  // Concursos methods
  getConcursos: () => adminApi.get('/concursos/').then(res => res.data),
  createConcurso: (concursoData) => adminApi.post('/concursos/', concursoData),
  updateConcurso: (id, concursoData) => adminApi.put(`/concursos/${id}/`, concursoData),
  deleteConcurso: (concursoId) => adminApi.delete(`/concursos/${concursoId}/`),
  getConcurso: (id) => adminApi.get(`/concursos/${id}/`).then(res => res.data),
  
  // Postulaciones methods
  getPostulaciones: () => adminApi.get('/postulaciones/').then(res => res.data),
  getPostulacion: (id) => adminApi.get(`/postulaciones/${id}/`).then(res => res.data),
  createPostulacion: (postulacionData) => adminApi.post('/postulaciones/', postulacionData),
  evaluatePostulacion: (id, data) => adminApi.post(`/postulaciones/${id}/evaluar_postulacion/`, data),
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
  submitForm2A: (formData) => api.post('/subvencion/form2a/', { ...formData, estado: "enviada" }),
  saveForm2ADraft: (formData) => api.post('/subvencion/form2a/', { ...formData, estado: "borrador" }),
  getForm2ADrafts: (concursoId = null) => 
    api.get(concursoId ? `/subvencion/form2a/?concurso=${concursoId}` : '/subvencion/form2a/'),
  getMyForm2AForms: () => api.get('/subvencion/form2a/'),
  getForm2ADraft: (id) => api.get(`/subvencion/form2a/${id}/`),
  updateForm2ADraft: (id, formData) => 
    api.patch(`/subvencion/form2a/${id}/`, formData),
  submitForm2AFinal: (id) => 
    api.patch(`/subvencion/form2a/${id}/`, { estado: "enviada" }),
  
  
  submitForm2B: (formData) => api.post('/subvencion/form2b/', { ...formData, estado: "enviada" }),
  saveForm2BDraft: (formData) => api.post('/subvencion/form2b/', { ...formData, estado: "borrador" }),
  getForm2BDrafts: (concursoId = null) => 
    api.get(concursoId ? `/subvencion/form2b/?concurso=${concursoId}` : '/subvencion/form2b/'),
  getMyForm2BForms: () => api.get('/subvencion/form2b/'),
  getForm2BDraft: (id) => api.get(`/subvencion/form2b/${id}/`),
  updateForm2BDraft: (id, formData) => 
    api.patch(`/subvencion/form2b/${id}/`, formData),
  submitForm2BFinal: (id) => 
    api.patch(`/subvencion/form2b/${id}/`, { estado: "enviada" }),
};
// Add this at the bottom of api.js with your other exports
export const postulacionAPI = {
  // Checks if forms are complete (for the "Postular" button state)
  checkReadiness: (concursoId) => api.get(`/postulaciones/check_readiness/?concurso=${concursoId}`),
  
  // The actual action of postulating
  submitPostulacion: (concursoId) => api.post('/postulaciones/submit_postulacion/', { concurso_id: concursoId }),
  
  // Get list of my applications
  getMyPostulaciones: () => api.get('/postulaciones/'),
};

export default api;