import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { Student } from '../types';

interface AuthContextValue {
  student: Student | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<Student>;
  register: (payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    campus_id: number;
    hostel_id?: number | null;
    room_number?: string;
    upi_id?: string;
  }) => Promise<Student>;
  refreshProfile: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('campus_pool_token'));
  const [student, setStudent] = useState<Student | null>(() => {
    const raw = localStorage.getItem('campus_pool_student');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(!!localStorage.getItem('campus_pool_token'));

  const refreshProfile = useCallback(async () => {
    const savedToken = localStorage.getItem('campus_pool_token');
    if (!savedToken) {
      setLoading(false);
      return;
    }
    try {
      const me = await api.getMe();
      setStudent(me);
      localStorage.setItem('campus_pool_student', JSON.stringify(me));
    } catch {
      localStorage.removeItem('campus_pool_token');
      localStorage.removeItem('campus_pool_student');
      setToken(null);
      setStudent(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    localStorage.setItem('campus_pool_token', res.access_token);
    localStorage.setItem('campus_pool_student', JSON.stringify(res.student));
    setToken(res.access_token);
    setStudent(res.student);
    return res.student;
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    campus_id: number;
    hostel_id?: number | null;
    room_number?: string;
    upi_id?: string;
  }) => {
    const res = await api.register(payload);
    localStorage.setItem('campus_pool_token', res.access_token);
    localStorage.setItem('campus_pool_student', JSON.stringify(res.student));
    setToken(res.access_token);
    setStudent(res.student);
    return res.student;
  };

  const logout = () => {
    localStorage.removeItem('campus_pool_token');
    localStorage.removeItem('campus_pool_student');
    setToken(null);
    setStudent(null);
  };

  return (
    <AuthContext.Provider value={{ student, token, loading, login, register, refreshProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
