import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminAPI } from '../../services/api';
import Swal from 'sweetalert2';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
const Admin = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    rut: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const formatRut = (rut) => {
    let cleaned = rut.replace(/[^0-9kK]/g, "");
    if (cleaned.length === 0) return "";
    let dv = cleaned.slice(-1);
    let body = cleaned.slice(0, -1);
    body = body.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return cleaned.length > 1 ? `${body}-${dv}` : cleaned;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    if (name === 'rut') {
      setFormData(prev => ({
        ...prev,
        [name]: formatRut(value)
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Clean RUT of formatting (dots, dashes) before sending to backend
      const cleanRut = formData.rut.replace(/[^0-9kK]/g, "");
      const submitData = { ...formData, rut: cleanRut };

      const response = await adminAPI.login(submitData);

      const { user, access, refresh, is_super_admin, must_change_password } = response.data;

      localStorage.setItem('admin_access_token', access);
      localStorage.setItem('admin_refresh_token', refresh);
      localStorage.setItem('admin_user', JSON.stringify({
        ...user,
        is_super_admin,
        loginTime: new Date().toISOString()
      }));

      // Force password change for first-time logins
      if (must_change_password) {
        const { value: passwords } = await Swal.fire({
          title: 'Cambio de Contraseña Obligatorio',
          html: `
            <p class="text-sm text-gray-600 mb-4">Es su primer inicio de sesión. Debe cambiar su contraseña antes de continuar.</p>
            <input id="swal-new-password" type="password" class="swal2-input" placeholder="Nueva contraseña (mín. 8 caracteres)">
            <input id="swal-confirm-password" type="password" class="swal2-input" placeholder="Confirmar nueva contraseña">
          `,
          focusConfirm: false,
          allowOutsideClick: false,
          allowEscapeKey: false,
          showCancelButton: false,
          confirmButtonText: 'Cambiar Contraseña',
          confirmButtonColor: '#3085d6',
          preConfirm: () => {
            const newPassword = document.getElementById('swal-new-password').value;
            const confirmPassword = document.getElementById('swal-confirm-password').value;
            if (!newPassword || newPassword.length < 8) {
              Swal.showValidationMessage('La contraseña debe tener al menos 8 caracteres');
              return false;
            }
            if (newPassword !== confirmPassword) {
              Swal.showValidationMessage('Las contraseñas no coinciden');
              return false;
            }
            return { new_password: newPassword };
          }
        });

        if (passwords) {
          try {
            await adminAPI.changePassword(passwords);
            await Swal.fire({
              title: '¡Contraseña Actualizada!',
              text: 'Su contraseña ha sido cambiada exitosamente.',
              icon: 'success',
              confirmButtonColor: '#3085d6',
            });
          } catch (pwErr) {
            console.error('Password change error:', pwErr);
            Swal.fire({
              title: 'Error',
              text: 'No se pudo cambiar la contraseña. Intente nuevamente.',
              icon: 'error',
              confirmButtonColor: '#d33',
            });
            return;
          }
        }
      }

      navigate('/admin/dashboard');

    } catch (err) {
      console.error('Admin login error:', err);
      let errorMsg = err.response?.data?.error || err.response?.data?.detail || 'Error al iniciar sesión. Verifique sus credenciales.';
      if (errorMsg === "No active account found with the given credentials") {
        errorMsg = "RUT o contraseña incorrectos.";
      }

      Swal.fire({
          title: "Error de Inicio de Sesión",
          text: errorMsg,
          icon: "error",
          confirmButtonColor: "#d33"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      {/* Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <div className="mb-8">
          {/* Logo and title side by side */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-4">
              <img
                src="./images/1-logo-muniarica-vertical-azul.png"
                alt="Logo"
                className="h-50 w-50"
              />
              <div className="text-left">
                <h1 className="text-2xl font-bold text-gray-900">
                  Secretaría Comunal de Planificación
                </h1>
                <p className="text-lg text-gray-600 mt-2">
                  Municipalidad de Arica
                </p>
                <p className="text-md text-blue-600 font-semibold mt-1">
                  Acceso Administrador
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Login Form */}
        <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-2xl border border-gray-200 p-8">
          <h2 className="text-3xl font-bold text-gray-800 mb-2 text-center">
            Iniciar Sesión como Administrador
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email de Inspector
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-md px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  placeholder="inspector@cultura.cl"
                  disabled={loading}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  RUT de Inspector
                </label>
                <input
                  type="text"
                  name="rut"
                  value={formData.rut}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-md px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  placeholder="12.345.678-K"
                  maxLength="12"
                  disabled={loading}
                />
                <p className="text-xs text-gray-500 mt-1">
                  RUT para acceder
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-md px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors pr-10"
                    placeholder="Ingrese su contraseña"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={togglePasswordVisibility}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-gray-600 focus:outline-none"
                    disabled={loading}
                  >
                    {showPassword ? (
                      <EyeSlashIcon className="h-5 w-5" />
                    ) : (
                      <EyeIcon className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-center space-x-4 mt-8">
              <button
                type="submit"
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'ACCEDIENDO...' : 'Acceder al Panel'}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={loading}
                className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-3 px-8 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Volver al Inicio
              </button>
            </div>
          </form>

          {/* Security Notice */}
          <div className="mt-8 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center">
              <svg className="w-5 h-5 text-yellow-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              <p className="text-sm text-yellow-800">
                <strong>Acceso Restringido:</strong> Solo personal autorizado con privilegios de inspector.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-sm text-gray-600">
            <div className="flex justify-center mb-4">
              <img
                src="./images/1-logo-muniarica-horizontal-azul.png"
                alt="Logo"
                className="h-20"
              />
            </div>
            <p className="font-semibold mb-2">
              Secretaría Comunal de Planificación
            </p>
            <p className="mb-2">Municipalidad de Arica</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Admin;