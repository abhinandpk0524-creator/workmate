import React, { createContext, useContext, useState } from 'react';
import API from '../services/api';

const AuthContext = createContext(null);

const readUser = () => {
  try {
    const token = localStorage.getItem('access_token');
    if (!token) {
      localStorage.removeItem('user');
      return null;
    }
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);
  const [authReady] = useState(true);

  const saveSession = (data) => {
    if (data.access) localStorage.setItem('access_token', data.access);
    if (data.refresh) localStorage.setItem('refresh_token', data.refresh);
    if (data.user) {
      localStorage.setItem('user', JSON.stringify(data.user));
      setUser(data.user);
    }
    return data.user;
  };

  const login = async (email, password) => {
    const { data } = await API.post('auth/login/', { email, password });
    return saveSession(data);
  };

  const register = async (payload) => (await API.post('auth/register/', payload)).data;

  const logout = () => {
    ['access_token', 'refresh_token', 'user'].forEach((key) => localStorage.removeItem(key));
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, authReady, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// oxlint-disable-next-line react/only-export-components
export const useAuth = () => useContext(AuthContext);
