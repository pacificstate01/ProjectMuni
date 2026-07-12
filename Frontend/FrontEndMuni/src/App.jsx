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
//FORM2A
import Form2ALayout from "./routes/Formulario2A/Form2ALayout.jsx";
import Formulario2A1 from "./routes/Formulario2A/Formulario2A1.jsx";
import Formulario2A2 from "./routes/Formulario2A/Formulario2A2.jsx";
import Formulario2A3 from "./routes/Formulario2A/Formulario2A3.jsx";
import Formulario2A4 from "./routes/Formulario2A/Formulario2A4.jsx";
import Formulario2A5 from "./routes/Formulario2A/Formulario2A5.jsx";
import Formulario2A6 from "./routes/Formulario2A/Formulario2A6.jsx";
//FORM2B
import Form2BLayout from "./routes/Formulario2B/Form2BLayout.jsx";
import Formulario2B1 from "./routes/Formulario2B/Formulario2B1.jsx";
import Formulario2B2 from "./routes/Formulario2B/Formulario2B2.jsx";
import Formulario2B3 from "./routes/Formulario2B/Formulario2B3.jsx";
import Formulario2B4 from "./routes/Formulario2B/Formulario2B4.jsx";
import Formulario2B5 from "./routes/Formulario2B/Formulario2B5.jsx";
import Formulario2B6 from "./routes/Formulario2B/Formulario2B6.jsx";
import Formulario2B7 from "./routes/Formulario2B/Formulario2B7.jsx";

// MAIN MENU
import MainMenu from "./routes/MainMenu/menu.jsx";
import SinPermiso from "./routes/SinPermiso.jsx";
import CreateInspectorForm from "./routes/MainMenu/CreateInspectorForm.jsx";
// POSTULACIONES
import ListaPostulaciones from "./routes/MainMenu/ListaPostulaciones.jsx";
import PostularMainPage from "./routes/MainMenu/PostularMainPage.jsx";
import DetallePostulacion from "./routes/MainMenu/DetallePostulacion.jsx";
//CUENTA
import Cuenta from "./routes/MainMenu/cuenta.jsx";
//ADMIN
import Admin from "./routes/MainMenu/Admin.jsx";
import AdminDashboard from "./routes/Administrador/AdminDashboard.jsx";
import CreateConcurso from "./routes/Administrador/CreateConcurso.jsx"
import RevisarPostulacion from "./routes/Administrador/RevisarPostulacion.jsx"; 
import AnalyticsDashboard from "./routes/Administrador/AnalyticsDashboard.jsx";
import EditConcurso from "./routes/Administrador/EditConcurso.jsx";
import ChangePasswordPage from "./routes/Administrador/ChangePasswordPage.jsx";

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
  } catch (e) {
    return <Navigate to="/admin" replace />;
  }

  // Check if token is expired by decoding the JWT payload
  try {
    const base64Url = adminToken.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      localStorage.removeItem("admin_access_token");
      localStorage.removeItem("admin_refresh_token");
      localStorage.removeItem("admin_user");
      return <Navigate to="/admin" replace />;
    }
  } catch (e) {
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
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/logout" element={<Logout />} /> 
            <Route path="/registro" element={<Registro />} />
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
            </Route>
            {/* 404 catch-all — redirect unknown paths to login */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </ErrorBoundary>
        </BrowserRouter>
      </FormProvider>
    </AuthProvider>
  );
}

export default App;
