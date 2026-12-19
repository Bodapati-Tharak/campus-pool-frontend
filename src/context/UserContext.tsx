import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  SESSION_STUDENT_STORAGE_KEY,
  api,
  getOrCreateSessionId,
} from '../services/api';
import type { Student } from '../types';

/**
 * Integration-ready contract for receiving the authenticated customer identity
 * from the existing Swiggy host application in production.
 *
 * NOTE: This hackathon prototype does NOT have access to Swiggy's private
 * internal APIs or authentication infrastructure. In standalone demo mode,
 * `readSwiggyHostContext()` returns `null` and an anonymous internal session
 * reference is generated automatically without any user interaction.
 */
export interface SwiggyHostUserContext {
  participantRef: string;
  source: 'swiggy_host_context' | 'hackathon_demo_session';
  isHostAuthenticated: boolean;
  campusId?: number;
  hostelId?: number;
}

export interface HostContextAdapter {
  readHostContext: () => SwiggyHostUserContext | null;
}

const defaultDemoAdapter: HostContextAdapter = {
  readHostContext: () => null,
};

interface CampusPoolUserContextValue {
  student: Student | null;
  sessionId: string;
  integrationMode: 'hackathon_demo' | 'swiggy_host';
  isHostAuthenticated: boolean;
  loading: boolean;
  refreshProfile: () => Promise<void>;
}

const UserContext = createContext<CampusPoolUserContextValue | undefined>(undefined);

export function UserContextProvider({
  children,
  hostAdapter = defaultDemoAdapter,
}: {
  children: React.ReactNode;
  hostAdapter?: HostContextAdapter;
}) {
  const hostContext = hostAdapter.readHostContext();
  const integrationMode = hostContext?.isHostAuthenticated ? 'swiggy_host' : 'hackathon_demo';
  const [sessionId] = useState<string>(
    () => hostContext?.participantRef || getOrCreateSessionId()
  );

  const [student, setStudent] = useState<Student | null>(() => {
    const raw = localStorage.getItem(SESSION_STUDENT_STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Student;
      const currentId = hostContext?.participantRef || getOrCreateSessionId();
      if (parsed && (parsed.session_id === currentId || parsed.guest_id === currentId)) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(true);

  const refreshProfile = useCallback(async () => {
    try {
      const participant = await api.initSession();
      setStudent(participant);
      localStorage.setItem(SESSION_STUDENT_STORAGE_KEY, JSON.stringify(participant));
    } catch {
      // Keep cached participant state if backend is temporarily unreachable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Clean up any legacy auth artifacts from earlier standalone versions
    localStorage.removeItem('campus_pool_token');
    localStorage.removeItem('campus_pool_student');
    localStorage.removeItem('campus_pool_admin_token');
    localStorage.removeItem('campus_pool_guest_name');
    refreshProfile();
  }, [refreshProfile]);

  return (
    <UserContext.Provider
      value={{
        student,
        sessionId,
        integrationMode,
        isHostAuthenticated: Boolean(hostContext?.isHostAuthenticated),
        loading,
        refreshProfile,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUserContext() {
  const ctx = useContext(UserContext);
  if (!ctx) {
    throw new Error('useUserContext must be used within UserContextProvider');
  }
  return ctx;
}
