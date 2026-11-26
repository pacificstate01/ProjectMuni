import React, { Suspense, lazy } from "react";
import { clearSession } from "./services/api";
import "./App.css";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";
import { AuthProvider } from "./context/authContext.jsx";
import { FormProvider } from "./context/numero_context";
import ProtectedRoute from "./routes/ProtectedRoute.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
//LOGIN, REGISTRO
import Login from "./routes/login.jsx";
import Logout from "./routes/logout.jsx";
import Registro from "./routes/register.jsx";
const RecuperarPassword = lazy(() => import("./routes/RecuperarPassword.jsx"));
const RestablecerPassword = lazy(() => import("./routes/RestablecerPassword.jsx"));
import SinPermiso from "./routes/SinPermiso.jsx";
import Admin from "./routes/MainMenu/Admin.jsx";

// LAZY IMPORTS FOR OPTIMIZATION
// FORM2A
const Form2ALayout = lazy(() => import("./routes/Formulario2A/Form2ALayout.jsx"));
const Formulario2A1 = lazy(() => import("./routes/Formulario2A/Formulario2A1.jsx"));
const Formulario2A2 = lazy(() => import("./routes/Formulario2A/Formulario2A2.jsx"));
const Formulario2A3 = lazy(() => import("./routes/Formulario2A/Formulario2A3.jsx"));
const Formulario2A4 = lazy(() => import("./routes/Formulario2A/Formulario2A4.jsx"));
const Formulario2A5 = lazy(() => import("./routes/Formulario2A/Formulario2A5.jsx"));
const Formulario2A6 = lazy(() => import("./routes/Formulario2A/Formulario2A6.jsx"));
// FORM2B
const Form2BLayout = lazy(() => import("./routes/Formulario2B/Form2BLayout.jsx"));
const Formulario2B1 = lazy(() => import("./routes/Formulario2B/Formulario2B1.jsx"));
const Formulario2B2 = lazy(() => import("./routes/Formulario2B/Formulario2B2.jsx"));
const Formulario2B3 = lazy(() => import("./routes/Formulario2B/Formulario2B3.jsx"));
const Formulario2B4 = lazy(() => import("./routes/Formulario2B/Formulario2B4.jsx"));
const Formulario2B5 = lazy(() => import("./routes/Formulario2B/Formulario2B5.jsx"));
const Formulario2B6 = lazy(() => import("./routes/Formulario2B/Formulario2B6.jsx"));
const Formulario2B7 = lazy(() => import("./routes/Formulario2B/Formulario2B7.jsx"));

// MAIN MENU & POSTULACIONES
const MainMenu = lazy(() => import("./routes/MainMenu/menu.jsx"));
const CreateInspectorForm = lazy(() => import("./routes/MainMenu/CreateInspectorForm.jsx"));
const ListaPostulaciones = lazy(() => import("./routes/MainMenu/ListaPostulaciones.jsx"));
const PostularMainPage = lazy(() => import("./routes/MainMenu/PostularMainPage.jsx"));
const DetallePostulacion = lazy(() => import("./routes/MainMenu/DetallePostulacion.jsx"));
const Cuenta = lazy(() => import("./routes/MainMenu/cuenta.jsx"));

// ADMIN DASHBOARD
const AdminDashboard = lazy(() => import("./routes/Administrador/AdminDashboard.jsx"));
const CreateConcurso = lazy(() => import("./routes/Administrador/CreateConcurso.jsx"));
const RevisarPostulacion = lazy(() => import("./routes/Administrador/RevisarPostulacion.jsx")); 
const AnalyticsDashboard = lazy(() => import("./routes/Administrador/AnalyticsDashboard.jsx"));
const EditConcurso = lazy(() => import("./routes/Administrador/EditConcurso.jsx"));
const ChangePasswordPage = lazy(() => import("./routes/Administrador/ChangePasswordPage.jsx"));
const PerfilRevisor = lazy(() => import("./routes/Administrador/PerfilRevisor.jsx"));
const FichaPostulante = lazy(() => import("./routes/Administrador/FichaPostulante.jsx"));

const ProtectedAdminRoute = () => {
  const location = useLocation();
  const adminToken = localStorage.getItem("admin_access_token");
  const adminUser = localStorage.getItem("admin_user");

  if (!adminToken || !adminUser) {
    return <Navigate to="/admin" replace />;
  }

  // Verify stored user has admin privileges
  try {
    const userData = JSON.parse(adminUser);
    if (!userData.is_inspector && !userData.is_superuser) {
      return <Navigate to="/admin" replace />;
    }
    
    // Check if password change is required
    const currentPath = location.pathname;
    if (userData.must_change_password && currentPath !== "/admin/change-password") {
      return <Navigate to="/admin/change-password" replace />;
    }
  } catch {
    return <Navigate to="/admin" replace />;
  }

  // The access token lasts 15 minutes and the API interceptor renews it, so the
  // session only ends when the refresh token itself has expired.
  try {
    const refreshToken = localStorage.getItem("admin_refresh_token") || "";
    const base64 = refreshToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      clearSession("admin");
      return <Navigate to="/admin" replace />;
    }
  } catch {
    // If token can't be decoded, redirect to login
    return <Navigate to="/admin" replace />;
  }

  return <Outlet />;
};
function App() {
  return (
    <AuthProvider>
      <FormProvider>
        <BrowserRouter>
          <ErrorBoundary>
          <Suspense fallback={<div className="flex h-screen items-center justify-center">Cargando aplicación...</div>}>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/logout" element={<Logout />} /> 
            <Route path="/registro" element={<Registro />} />
            <Route path="/recuperar" element={<RecuperarPassword />} />
            <Route path="/restablecer/:uid/:token" element={<RestablecerPassword />} />
            <Route path="/sinpermiso" element={<SinPermiso />}/>
            <Route path="/admin" element={<Admin />} />
    

            <Route element={<ProtectedRoute />}>
              <Route path="/menu" element={<MainMenu />} />
              <Route path="/cuenta" element={<Cuenta />} />
              <Route path="/postulaciones" element={<ListaPostulaciones />} />
              <Route path="/postulacionmenu/:concursoId" element={<PostularMainPage />} />
              <Route path="/detalle-postulacion/:concursoId" element={<DetallePostulacion />} />

              {/* FORM F2A */}
              <Route path="/form2a/:concursoId" element={<Form2ALayout />}>
                <Route index element={<Navigate to="paso1" replace />} />
                <Route path="paso1" element={<Formulario2A1 />} />
                <Route path="paso2" element={<Formulario2A2 />} />
                <Route path="paso3" element={<Formulario2A3 />} />
                <Route path="paso4" element={<Formulario2A4 />} />
                <Route path="paso5" element={<Formulario2A5 />} />
                <Route path="paso6" element={<Formulario2A6 />} />
              </Route>
              {/* FORM F2B */}
              <Route path="/form2b/:concursoId" element={<Form2BLayout />}>
                <Route index element={<Navigate to="paso1" replace />} />
                <Route path="paso1" element={<Formulario2B1 />} />
                <Route path="paso2" element={<Formulario2B2 />} />
                <Route path="paso3" element={<Formulario2B3 />} />
                <Route path="paso4" element={<Formulario2B4 />} />
                <Route path="paso5" element={<Formulario2B5 />} />
                <Route path="paso6" element={<Formulario2B6 />} />
                <Route path="paso7" element={<Formulario2B7 />} />
              </Route>
            </Route>
            <Route element={<ProtectedAdminRoute />}>
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/crear-inspector" element={<CreateInspectorForm />} />
              <Route path="/admin/crear-concurso" element={< CreateConcurso />}/>
              <Route path="/admin/editar-concurso/:id" element={<EditConcurso />} />
              <Route path="/admin/revisar-postulacion/:id" element={<RevisarPostulacion />} />
              <Route path="/admin/analytics" element={<AnalyticsDashboard />} />
              <Route path="/admin/change-password" element={<ChangePasswordPage />} />
              <Route path="/admin/revisores/:id" element={<PerfilRevisor />} />
              <Route path="/admin/postulantes/:id" element={<FichaPostulante />} />
            </Route>
            {/* 404 catch-all — redirect unknown paths to login */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
          </ErrorBoundary>
        </BrowserRouter>
      </FormProvider>
    </AuthProvider>
  );
}

export default App;
