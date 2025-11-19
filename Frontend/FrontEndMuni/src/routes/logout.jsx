// routes/Logout.jsx - INSTANT VERSION
import { useEffect } from 'react';

const Logout = () => {
  useEffect(() => {
    
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    
    window.history.replaceState(null, '', '/');
    window.location.reload();
  }, []);

  return null; 
};

export default Logout;