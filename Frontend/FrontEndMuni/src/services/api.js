import axios from "axios";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000") + "/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

const adminApi = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("access_token");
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
    const token = localStorage.getItem("admin_access_token");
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

    if (originalRequest.url.includes("/auth/admin/login/")) {
      return Promise.reject(error);
    }

    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem("admin_refresh_token");
        const response = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, {
          refresh: refreshToken,
        });

        // 2. SAVE THE NEW TOKEN
        const newAccessToken = response.data.access;
        localStorage.setItem("admin_access_token", newAccessToken);

        // 3. RETRY THE ORIGINAL REQUEST
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return adminApi(originalRequest); 

      }catch (refreshError) {
        localStorage.removeItem("admin_access_token");
        localStorage.removeItem("admin_refresh_token");
        localStorage.removeItem("admin_user");
        
       
        if (window.location.pathname !== "/admin") {
          window.location.href = "/admin";
        }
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
        const refreshToken = localStorage.getItem("refresh_token");
        const response = await axios.post(
          `${API_BASE_URL}/auth/token/refresh/`,
          {
            refresh: refreshToken,
          }
        );

        const newAccessToken = response.data.access;
        localStorage.setItem("access_token", newAccessToken);

        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        localStorage.removeItem("user");
        // Redirect to login when session expires
        if (window.location.pathname !== "/") {
          window.location.href = "/";
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// ADMIN API
export const adminAPI = {
  login: (credentials) => adminApi.post("/auth/admin/login/", credentials),
  createInspector: (inspectorData) =>
    adminApi.post("/auth/inspectors/create/", inspectorData),
  listInspectors: () => adminApi.get("/auth/inspectors/list/"),

  // This matches the @api_view(['PATCH']) in your Django views
  toggleInspectorStatus: (inspectorId) =>
    adminApi.patch(`/auth/inspectors/${inspectorId}/toggle-status/`),


  // Concursos methods
  getConcursos: () => adminApi.get("/concursos/").then((res) => res.data),
  createConcurso: (concursoData) => adminApi.post("/concursos/", concursoData),
  updateConcurso: (id, concursoData) =>
    adminApi.put(`/concursos/${id}/`, concursoData),
  deleteConcurso: (concursoId) => adminApi.delete(`/concursos/${concursoId}/`),
  getConcurso: (id) =>
    adminApi.get(`/concursos/${id}/`).then((res) => res.data),

  // Postulaciones methods
  getPostulaciones: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return adminApi.get(`/postulaciones/?${query}`).then((res) => res.data);
  },
  getPostulacion: (id) => adminApi.get(`/postulaciones/${id}/`),
  createPostulacion: (postulacionData) =>
    adminApi.post("/postulaciones/", postulacionData),
  evaluatePostulacion: (id, data) => {
    // If it is a correction request (has checkboxes), use the specific endpoint
    if (data.accion === "subsanar" || data.unlock_form2a !== undefined) {
      return adminApi.post(`/postulaciones/${id}/solicitar-correccion/`, {
        unlock_form2a: data.unlock_form2a,
        unlock_form2b: data.unlock_form2b,
        comentarios: data.comentarios,
      });
    }
    // Otherwise standard evaluate (Approve/Reject)
    return adminApi.post(`/postulaciones/${id}/evaluate/`, data);
  },
  getStats: () => adminApi.get("/admin/stats/").then((res) => res.data),

  // Form detail views for admin review
  getForm2ADetail: (id) => adminApi.get(`/subvencion/form2a/${id}/`),
  getForm2BDetail: (id) => adminApi.get(`/subvencion/form2b/${id}/`),
  
  changePassword: (passwordData) => adminApi.post("/auth/user/change-password/", passwordData),
};
// Regular user API - uses api instance
export const authAPI = {
  login: (credentials) => api.post("/auth/token/", credentials),
  register: (userData) => api.post("/auth/register/", userData),
  getUserInfo: () => api.get("/auth/user/me/"),
  refreshToken: (refresh) => api.post("/auth/token/refresh/", { refresh }),
  updateProfile: (userData) => api.put("/auth/user/update/", userData),
  changePassword: (passwordData) =>
    api.post("/auth/user/change-password/", passwordData),
};
// Forms API
export const formsAPI = {
  // --- FORM 2A ---
  submitForm2A: (data) => {
    if (data instanceof FormData) {
      // Layout already sets estado in the FormData payload
      return api.post("/subvencion/form2a/", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    }
    return api.post("/subvencion/form2a/", { ...data, estado: "enviada" });
  },

  saveForm2ADraft: (data) => {
    if (data instanceof FormData) {
      return api.post("/subvencion/form2a/", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    }
    return api.post("/subvencion/form2a/", { ...data, estado: "borrador" });
  },

  getForm2ADrafts: (concursoId) =>
    api.get(`/subvencion/form2a/?concurso=${concursoId}`),
  getMyForm2AForms: () => api.get("/subvencion/form2a/"),
  getForm2ADraft: (id) => api.get(`/subvencion/form2a/${id}/`),
  updateForm2ADraft: (id, formData) =>
    api.patch(`/subvencion/form2a/${id}/`, formData),

  // --- FORM 2B ---
  submitForm2B: (data) => {
    if (data instanceof FormData) {
      // Layout already sets estado in the FormData payload
      return api.post("/subvencion/form2b/", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    }
    return api.post("/subvencion/form2b/", { ...data, estado: "enviada" });
  },

  saveForm2BDraft: (data) => {
    if (data instanceof FormData) {
      return api.post("/subvencion/form2b/", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    }
    return api.post("/subvencion/form2b/", { ...data, estado: "borrador" });
  },

  getForm2BDrafts: (concursoId) =>
    api.get(`/subvencion/form2b/?concurso=${concursoId}`),
  getMyForm2BForms: () => api.get("/subvencion/form2b/"),
  getForm2BDraft: (id) => api.get(`/subvencion/form2b/${id}/`),
  updateForm2BDraft: (id, formData) =>
    api.patch(`/subvencion/form2b/${id}/`, formData),
  submitForm2BFinal: (id) =>
    api.patch(`/subvencion/form2b/${id}/`, { estado: "enviada" }),
};
// Add this at the bottom of api.js with your other exports
export const postulacionAPI = {
  // Checks if forms are complete (for the "Postular" button state)
  checkReadiness: (concursoId) =>
    api.get(`/postulaciones/check_readiness/?concurso=${concursoId}`),

  // The actual action of postulating
  submitPostulacion: (concursoId) =>
    api.post("/postulaciones/submit_postulacion/", { concurso_id: concursoId }),

  // Get list of my applications
  getMyPostulaciones: () => api.get("/postulaciones/"),
};

// Analytics API — uses adminApi for admin authentication
export const analyticsAPI = {
  getDashboard: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return adminApi.get(`/analytics/dashboard/?${query}`).then((res) => res.data);
  },
  getPostulacionesPorConcurso: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return adminApi.get(`/analytics/por-concurso/?${query}`).then((res) => res.data);
  },
  getStatusDistribution: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return adminApi.get(`/analytics/status/?${query}`).then((res) => res.data);
  },
  getTimeline: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return adminApi.get(`/analytics/timeline/?${query}`).then((res) => res.data);
  },
  getFormInsights: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return adminApi.get(`/analytics/form-insights/?${query}`).then((res) => res.data);
  },
  exportCSV: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return adminApi.get(`/analytics/export/csv/?${query}`, {
      responseType: "blob",
    });
  },
  exportExcel: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return adminApi.get(`/analytics/export/excel/?${query}`, {
      responseType: "blob",
    });
  },
};

export default api;
