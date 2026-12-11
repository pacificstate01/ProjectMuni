import axios from "axios";
import { ACCIONES, ESTADOS } from "../constants/estados";

// Empty VITE_API_URL = same origin (production: nginx proxies /api). Unset = local dev backend.
const API_BASE_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000") + "/api";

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

// --- Session handling ---
// Refresh tokens rotate and the old one is revoked, so concurrent 401s must
// share a single refresh call; a second refresh with the same token would fail.
const SESSIONS = {
  admin: { access: "admin_access_token", refresh: "admin_refresh_token", user: "admin_user", loginPath: "/admin" },
  user: { access: "access_token", refresh: "refresh_token", user: "user", loginPath: "/" },
};
const refreshInFlight = {};

export const storeTokens = (kind, { access, refresh }) => {
  const keys = SESSIONS[kind];
  if (access) localStorage.setItem(keys.access, access);
  if (refresh) localStorage.setItem(keys.refresh, refresh);
};

export const clearSession = (kind) => {
  const keys = SESSIONS[kind];
  localStorage.removeItem(keys.access);
  localStorage.removeItem(keys.refresh);
  localStorage.removeItem(keys.user);
};

const refreshAccessToken = (kind) => {
  if (!refreshInFlight[kind]) {
    const refresh = localStorage.getItem(SESSIONS[kind].refresh);
    refreshInFlight[kind] = axios
      .post(`${API_BASE_URL}/auth/token/refresh/`, { refresh })
      .then((response) => {
        storeTokens(kind, response.data);
        return response.data.access;
      })
      .finally(() => {
        refreshInFlight[kind] = null;
      });
  }
  return refreshInFlight[kind];
};

const retryWithRefresh = (instance, kind) => async (error) => {
  const originalRequest = error.config;
  if (originalRequest?.url?.includes("/auth/admin/login/") || originalRequest?.url?.includes("/auth/token/")) {
    return Promise.reject(error);
  }
  if (error.response?.status === 401 && !originalRequest._retry) {
    originalRequest._retry = true;
    try {
      const newAccessToken = await refreshAccessToken(kind);
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return instance(originalRequest);
    } catch (refreshError) {
      clearSession(kind);
      // Redirect to login when the session expired or was revoked
      if (window.location.pathname !== SESSIONS[kind].loginPath) {
        window.location.href = SESSIONS[kind].loginPath;
      }
      return Promise.reject(refreshError);
    }
  }
  return Promise.reject(error);
};

adminApi.interceptors.response.use((response) => response, retryWithRefresh(adminApi, "admin"));
api.interceptors.response.use((response) => response, retryWithRefresh(api, "user"));

// Revokes the refresh token on the server (best effort) and clears the local session
const logoutSession = async (instance, kind) => {
  const refresh = localStorage.getItem(SESSIONS[kind].refresh);
  try {
    if (refresh) await instance.post("/auth/logout/", { refresh });
  } catch {
    // The session is cleared locally either way
  } finally {
    clearSession(kind);
  }
};

// ADMIN API
export const adminAPI = {
  login: (credentials) => adminApi.post("/auth/admin/login/", credentials),
  createInspector: (inspectorData) =>
    adminApi.post("/auth/inspectors/create/", inspectorData),
  listInspectors: () => adminApi.get("/auth/inspectors/list/"),
  getPostulantes: (params = {}) => adminApi.get("/postulantes/", { params }),
  getPostulante: (id) => adminApi.get(`/postulantes/${id}/`),
  // filtros: folio, postulante, concurso, anio, fecha_desde, fecha_hasta (YYYY-MM-DD)
  getPerfilRevisor: (inspectorId, page = 1, filtros = {}) =>
    adminApi.get(`/auth/inspectors/${inspectorId}/perfil/`, { params: { page, ...filtros } }),
  // Postulaciones a reviewer worked on; decision: admisible, no_admisible, requiere_subsanacion...
  getPostulacionesRevisor: (inspectorId, { decision = "", page = 1, ...filtros } = {}) =>
    adminApi.get(`/auth/inspectors/${inspectorId}/postulaciones/`, { params: { page, ...(decision ? { decision } : {}), ...filtros } }),

  // This matches the @api_view(['PATCH']) in your Django views
  toggleInspectorStatus: (inspectorId) =>
    adminApi.patch(`/auth/inspectors/${inspectorId}/toggle-status/`),


  // Concursos methods
  // ?archivado=false: main list; ?archivado=true: the Archivo
  getConcursos: (params = {}) =>
    adminApi.get(`/concursos/?${new URLSearchParams(params).toString()}`).then((res) => res.data),
  archivarConcurso: (id) => adminApi.post(`/concursos/${id}/archivar/`).then((res) => res.data),
  desarchivarConcurso: (id) => adminApi.post(`/concursos/${id}/desarchivar/`).then((res) => res.data),
  archivarPostulacion: (id) => adminApi.post(`/postulaciones/${id}/archivar/`).then((res) => res.data),
  desarchivarPostulacion: (id) => adminApi.post(`/postulaciones/${id}/desarchivar/`).then((res) => res.data),
  createConcurso: (concursoData) => adminApi.post("/concursos/", concursoData),
  updateConcurso: (id, concursoData) =>
    adminApi.patch(`/concursos/${id}/`, concursoData),
  deleteConcurso: (concursoId) => adminApi.delete(`/concursos/${concursoId}/`),
  getConcurso: (id) =>
    adminApi.get(`/concursos/${id}/`).then((res) => res.data),

  // Postulaciones methods
  getPostulaciones: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return adminApi.get(`/postulaciones/?${query}`).then((res) => res.data);
  },
  getPostulacion: (id) => adminApi.get(`/postulaciones/${id}/`),
  getHistorial: (id) => adminApi.get(`/postulaciones/${id}/historial/`),
  anularPostulacion: (id, motivo) => adminApi.post(`/postulaciones/${id}/anular/`, { motivo }),
  evaluatePostulacion: (id, data) => {
    // Route strictly by action: a rejection must never reach the correction
    // endpoint, even if it carries unlock flags.
    if (data.accion === ACCIONES.SOLICITAR_SUBSANACION) {
      return adminApi.post(`/postulaciones/${id}/solicitar-correccion/`, {
        unlock_form2a: data.unlock_form2a,
        unlock_form2b: data.unlock_form2b,
        observaciones: data.observaciones,
        comentarios: data.comentarios,
      });
    }
    // Otherwise: start review / declare admisible / declare no admisible
    return adminApi.post(`/postulaciones/${id}/evaluate/`, data);
  },
  getStats: () => adminApi.get("/admin/stats/").then((res) => res.data),

  // Form detail views for admin review
  getForm2ADetail: (id) => adminApi.get(`/subvencion/form2a/${id}/`),
  getForm2BDetail: (id) => adminApi.get(`/subvencion/form2b/${id}/`),
  
  // A password change revokes the old tokens; the response carries new ones
  changePassword: (passwordData) =>
    adminApi.post("/auth/user/change-password/", passwordData).then((res) => {
      storeTokens("admin", res.data);
      return res;
    }),
  logout: () => logoutSession(adminApi, "admin"),
};
// Regular user API - uses api instance
export const authAPI = {
  login: (credentials) => api.post("/auth/token/", credentials),
  register: (userData) => api.post("/auth/register/", userData),
  // While signing up: { email: {disponible, mensaje}, rut: {...}, passport: {...} }
  disponibilidadRegistro: (params) => api.get("/auth/register/disponibilidad/", { params }),
  getUserInfo: () => api.get("/auth/user/me/"),
  refreshToken: (refresh) => api.post("/auth/token/refresh/", { refresh }),
  updateProfile: (userData) => api.put("/auth/user/update/", userData),
  changePassword: (passwordData) =>
    api.post("/auth/user/change-password/", passwordData).then((res) => {
      storeTokens("user", res.data);
      return res;
    }),
  logout: () => logoutSession(api, "user"),
  requestPasswordReset: (email) => api.post("/auth/password-reset/", { email }),
  confirmPasswordReset: (data) => api.post("/auth/password-reset/confirm/", data),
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
    return api.post("/subvencion/form2a/", { ...data, estado: ESTADOS.ENVIADA });
  },

  saveForm2ADraft: (data) => {
    if (data instanceof FormData) {
      return api.post("/subvencion/form2a/", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    }
    return api.post("/subvencion/form2a/", { ...data, estado: ESTADOS.BORRADOR });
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
    return api.post("/subvencion/form2b/", { ...data, estado: ESTADOS.ENVIADA });
  },

  saveForm2BDraft: (data) => {
    if (data instanceof FormData) {
      return api.post("/subvencion/form2b/", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    }
    return api.post("/subvencion/form2b/", { ...data, estado: ESTADOS.BORRADOR });
  },

  getForm2BDrafts: (concursoId) =>
    api.get(`/subvencion/form2b/?concurso=${concursoId}`),
  getMyForm2BForms: () => api.get("/subvencion/form2b/"),
  getForm2BDraft: (id) => api.get(`/subvencion/form2b/${id}/`),
  updateForm2BDraft: (id, formData) =>
    api.patch(`/subvencion/form2b/${id}/`, formData),
  submitForm2BFinal: (id) =>
    api.patch(`/subvencion/form2b/${id}/`, { estado: ESTADOS.ENVIADA }),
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

  // Reopens a completed form ("form2a" / "form2b") to fix it before sending
  reabrirFormulario: (postulacionId, form) =>
    api.post(`/postulaciones/${postulacionId}/reabrir-formulario/`, { form }),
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
  // The postulaciones behind a slice of the states chart, with the same filters as the charts
  getPostulacionesDelGrafico: (params = {}) =>
    adminApi.get("/analytics/postulaciones/", { params }).then((res) => res.data),
  getAnaliticaPostulantes: (params = {}) => adminApi.get("/analytics/postulantes/", { params }).then((res) => res.data),
  getAnaliticaRevisores: (params = {}) => adminApi.get("/analytics/revisores/", { params }).then((res) => res.data),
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
