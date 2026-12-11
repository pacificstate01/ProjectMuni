import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminAPI } from '../../services/api';
import Swal from '../../utils/swal';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';

const Admin = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await adminAPI.login(formData);

      const { user, access, refresh, is_super_admin } = response.data;

      localStorage.setItem('admin_access_token', access);
      localStorage.setItem('admin_refresh_token', refresh);
      localStorage.setItem('admin_user', JSON.stringify({
        ...user,
        is_super_admin,
        loginTime: new Date().toISOString()
      }));

      navigate('/admin/dashboard');

    } catch (err) {
      console.error('Admin login error:', err);
      let errorMsg = err.response?.data?.error || err.response?.data?.detail || 'Error al iniciar sesión. Verifique sus credenciales.';
      if (err.response?.status === 429) {
        // The server says how long to wait: a minute (per IP) or longer (account locked)
        errorMsg = err.response.data?.detail || "Demasiados intentos de inicio de sesión. Se puede volver a intentar más tarde.";
      }
      if (errorMsg === "No active account found with the given credentials") {
        errorMsg = "Correo o contraseña incorrectos.";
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
                src="/images/1-logo-muniarica-vertical-azul.png"
                alt="Logo Municipalidad de Arica"
                className="h-24 object-contain"
              />
              <div className="text-left border-l-2 border-blue-400 pl-4 ml-4">
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                  Sistema Interno
                </h1>
                <p className="text-sm text-gray-500 mt-1 uppercase tracking-wide font-semibold">
                  Secretaría Comunal de Planificación
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Login Form */}
        <div className="max-w-xl mx-auto bg-white rounded-xl shadow-2xl border border-gray-200 p-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">
            Ingreso de Funcionarios
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full border border-gray-300 rounded-md px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  placeholder="nombre@muni.cl"
                  disabled={loading}
                />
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

            <div className="mt-3 text-right">
              {/* The same recovery as applicants; the page then brings staff back here */}
              <Link to="/recuperar?personal=1" className="text-sm text-blue-600 font-semibold hover:underline">
                ¿Olvidó su contraseña?
              </Link>
            </div>

            <div className="flex justify-center space-x-4 mt-8">
              <button
                type="submit"
                disabled={loading}
                className="btn btn-primario btn-grande"
              >
                {loading ? 'ACCEDIENDO...' : 'Acceder al Panel'}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={loading}
                className="btn btn-secundario btn-grande"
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
                <strong>Acceso restringido:</strong> solo personal municipal autorizado.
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