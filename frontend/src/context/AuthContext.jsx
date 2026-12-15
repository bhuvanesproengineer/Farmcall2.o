import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

const getApiBase = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, '');
  }
  const hostname = window.location.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://127.0.0.1:8000';
  }
  return 'https://farmcall-project-1.onrender.com';
};

const extractApiError = (parsedData, rawText, fallbackMessage) => {
  if (parsedData && typeof parsedData === 'object') {
    if (typeof parsedData.detail === 'string') {
      return parsedData.detail;
    }
    if (Array.isArray(parsedData.detail) && parsedData.detail.length > 0) {
      return parsedData.detail.map((item) => item.msg || String(item)).join(', ');
    }
    if (parsedData.message || parsedData.error) {
      return parsedData.message || parsedData.error;
    }
  }
  return rawText || fallbackMessage;
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('farmcall_token') || null);
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('farmcall_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const isLoggedIn = Boolean(token);

  useEffect(() => {
    if (token) {
      localStorage.setItem('farmcall_token', token);
    } else {
      localStorage.removeItem('farmcall_token');
    }
  }, [token]);

  useEffect(() => {
    if (user) {
      localStorage.setItem('farmcall_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('farmcall_user');
    }
  }, [user]);

  const login = async (username, password) => {
    try {
      const apiBase = getApiBase();
      const response = await fetch(`${apiBase}/user/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      const dataText = await response.text();
      let parsedData = null;
      try {
        parsedData = dataText ? JSON.parse(dataText) : null;
      } catch {
        parsedData = null;
      }

      if (!response.ok) {
        return {
          success: false,
          error: extractApiError(parsedData, dataText, 'Invalid credentials'),
        };
      }

      const jwtToken = parsedData?.token || parsedData?.jwtToken;
      if (!jwtToken) {
        return { success: false, error: 'Token not received from server' };
      }

      setToken(jwtToken);
      setUser((prevUser) => ({
        id: prevUser?.username === username ? prevUser.id : undefined,
        name: prevUser?.username === username && prevUser?.name ? prevUser.name : username,
        username,
        email: prevUser?.username === username ? prevUser.email || '' : '',
      }));

      return { success: true, token: jwtToken };
    } catch (err) {
      console.error('Login error:', err);
      return { success: false, error: 'Unable to connect to server. Please ensure backend is running.' };
    }
  };

  const signup = async (name, username, email, password) => {
    try {
      const apiBase = getApiBase();
      const response = await fetch(`${apiBase}/user/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, username, email, password }),
      });

      const dataText = await response.text();
      let parsedData = null;
      try {
        parsedData = dataText ? JSON.parse(dataText) : null;
      } catch {
        parsedData = null;
      }

      if (!response.ok) {
        return {
          success: false,
          error: extractApiError(parsedData, dataText, 'Registration failed'),
        };
      }

      if (parsedData && typeof parsedData === 'object') {
        setUser({
          id: parsedData.id,
          name: parsedData.name || name,
          username: parsedData.username || username,
          email: parsedData.email || email,
        });
      }

      return { success: true, user: parsedData };
    } catch (err) {
      console.error('Signup error:', err);
      return { success: false, error: 'Unable to connect to server. Please ensure backend is running.' };
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('farmcall_token');
    localStorage.removeItem('farmcall_user');
  };

  return (
    <AuthContext.Provider value={{ token, user, isLoggedIn, login, signup, logout }}>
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
