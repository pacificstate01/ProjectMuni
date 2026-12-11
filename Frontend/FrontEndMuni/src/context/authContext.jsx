import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api';
const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // `etiqueta` names what the applicant typed ("RUT" or "Pasaporte"), for the error message
  const login = async (userIdentifier, password, etiqueta = "RUT") => {
    try {
      const response = await authAPI.login({
        username: userIdentifier,
        password: password
      });

      const { access, refresh } = response.data;
      
    
      localStorage.setItem('access_token', access);
      localStorage.setItem('refresh_token', refresh);
      
      const userResponse = await authAPI.getUserInfo();
      const userData = userResponse.data;
      
      if (userData.is_superuser || userData.is_inspector || userData.can_create_admins) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        return { success: false, error: "Esta cuenta pertenece al Inspector Jefe o a un revisor: ingresa por el acceso de funcionarios." };
      }
      
      setUser(userData);
      localStorage.setItem('user', JSON.stringify(userData));
      

      return { success: true, user: userData };
    } catch (error) {
      let errorMessage = error.response?.data?.detail || 'Error de autenticación';
      if (errorMessage === "No active account found with the given credentials" || error.response?.status === 401) {
        errorMessage = `${etiqueta} o contraseña incorrectos.`;
      }
      if (error.response?.status === 429) {
        // The server says how long to wait: a minute (per IP) or longer (account locked)
        errorMessage = error.response.data?.detail || "Demasiados intentos de inicio de sesión. Se puede volver a intentar más tarde.";
      }
      return { success: false, error: errorMessage };
    }
  };

  
  const register = async (userData) => {
    try {
      const response = await authAPI.register(userData);
      const { access, refresh } = response.data;
      
     
      localStorage.setItem('access_token', access);
      localStorage.setItem('refresh_token', refresh);
      
      const userResponse = await authAPI.getUserInfo();
      const newUser = userResponse.data;
      
      setUser(newUser);
      localStorage.setItem('user', JSON.stringify(newUser));
      
      return { success: true, user: newUser };
    } catch (error) {
      const errorData = error.response?.data;
      let errorMessage = 'Error en el registro';
      
      if (errorData) {
        if (errorData.errors) {
          const errorFields = errorData.errors;
          const firstField = Object.keys(errorFields)[0];
          errorMessage = errorFields[firstField] || errorMessage;
        } 
        else if (errorData.message) {
          errorMessage = errorData.message;
        }
        else if (errorData.detail) {
          errorMessage = errorData.detail;
        }
      }
      
      return {
        success: false,
        error: errorMessage,
        errors: errorData?.errors || {},  // one message per field, to show each under its field
      };
    }
  };


  const logout = async () => {
    setUser(null);
    await authAPI.logout();
  };
  const updateUser = (updatedUserData) => {
    setUser(updatedUserData);
    localStorage.setItem('user', JSON.stringify(updatedUserData));
  };
  useEffect(() => {
    const checkAuthStatus = async () => {
      const token = localStorage.getItem('access_token');
      const storedUser = localStorage.getItem('user');
      
      if (token && storedUser) {
        try {
          const response = await authAPI.getUserInfo();
          const freshUser = response.data;
          setUser(freshUser);
          localStorage.setItem('user', JSON.stringify(freshUser));
        } catch {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('user');
        }
      }
      setLoading(false);
    };
  
    checkAuthStatus();
  }, []);

  return (
    <AuthContext.Provider value={{ 
      user, 
      login, 
      register, 
      logout,
      updateUser,
      loading,
      isAuthenticated: !!user 
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};