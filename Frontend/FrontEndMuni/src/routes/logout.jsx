// routes/Logout.jsx - revokes the session on the server, then reloads to the login page
import { useEffect } from 'react';
import { authAPI } from '../services/api';

const Logout = () => {
  useEffect(() => {
    authAPI.logout().finally(() => {
      window.history.replaceState(null, '', '/');
      window.location.reload();
    });
  }, []);

  return null;
};

export default Logout;
