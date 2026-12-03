import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { translations } from '../i18n/translations';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguageState] = useState(
    () => localStorage.getItem('smartdukaan_lang') || 'en'
  );
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const t = translations[language] || translations.en;

  const loadSession = async () => {
    const token = localStorage.getItem('smartdukaan_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setShop(data.shop);
      if (data.user?.preferredLanguage) {
        setLanguageState(data.user.preferredLanguage);
        localStorage.setItem('smartdukaan_lang', data.user.preferredLanguage);
      }
      const notifRes = await api.get('/notifications');
      setUnreadNotifications(notifRes.data.unreadCount || 0);
    } catch {
      localStorage.removeItem('smartdukaan_token');
      setUser(null);
      setShop(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('smartdukaan_token', data.token);
    setUser(data.user);
    setShop(data.shop);
    if (data.user?.preferredLanguage) {
      setLanguageState(data.user.preferredLanguage);
      localStorage.setItem('smartdukaan_lang', data.user.preferredLanguage);
    }
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('smartdukaan_token', data.token);
    setUser(data.user);
    setShop(data.shop);
    return data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Stateless token logout
    }
    localStorage.removeItem('smartdukaan_token');
    setUser(null);
    setShop(null);
    setUnreadNotifications(0);
  };

  const changeLanguage = async (langCode) => {
    setLanguageState(langCode);
    localStorage.setItem('smartdukaan_lang', langCode);
    if (localStorage.getItem('smartdukaan_token')) {
      try {
        await api.put('/settings/language', { preferredLanguage: langCode });
        setUser((prev) => (prev ? { ...prev, preferredLanguage: langCode } : prev));
      } catch {
        // Keep local selection
      }
    }
  };

  const refreshUnreadCount = async () => {
    if (!localStorage.getItem('smartdukaan_token')) return;
    try {
      const { data } = await api.get('/notifications');
      setUnreadNotifications(data.unreadCount || 0);
    } catch {
      // Ignore
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        shop,
        setUser,
        setShop,
        loading,
        login,
        register,
        logout,
        language,
        changeLanguage,
        t,
        unreadNotifications,
        setUnreadNotifications,
        refreshUnreadCount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
