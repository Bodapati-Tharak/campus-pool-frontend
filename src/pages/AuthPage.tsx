import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, KeyRound, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import type { Campus } from '../types';

export function AuthPage({ defaultTab }: { defaultTab?: 'login' | 'register' }) {
  const [searchParams] = useSearchParams();
  const initialTab = defaultTab || (searchParams.get('tab') === 'register' ? 'register' : 'login');
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('aarav@campuspool.edu');
  const [loginPassword, setLoginPassword] = useState('Campus@123');

  // Register state
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [campusId, setCampusId] = useState<number>(1);
  const [hostelId, setHostelId] = useState<number | ''>('');
  const [roomNumber, setRoomNumber] = useState('');
  const [upiId, setUpiId] = useState('');

  useEffect(() => {
    api
      .getCampuses()
      .then((list) => {
        setCampuses(list);
        if (list.length > 0) {
          setCampusId(list[0].id);
          if (list[0].hostels.length > 0) {
            setHostelId(list[0].hostels[0].id);
          }
        }
      })
      .catch(() => {});
  }, []);

  const selectedCampus = campuses.find((c) => c.id === campusId);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(loginEmail, loginPassword);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const quickDemoLogin = async (email: string, password: string) => {
    setError('');
    setBusy(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register({
        full_name: fullName,
        email: regEmail,
        phone,
        password: regPassword,
        campus_id: campusId,
        hostel_id: hostelId === '' ? null : Number(hostelId),
        room_number: roomNumber || undefined,
        upi_id: upiId || undefined,
      });
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9F7] flex flex-col justify-center py-10 px-4">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-6">
          <div className="inline-block">
            <Logo size="lg" to="/" />
          </div>
          <p className="text-sm text-slate-600 mt-2">
            Sign in or create your student account to join campus delivery pools.
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-[#DCE8DF] shadow-lg p-6 sm:p-7">
          <div className="grid grid-cols-2 gap-2 bg-[#F7F9F7] p-1 rounded-2xl mb-6">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                tab === 'login'
                  ? 'bg-[#0B4F2E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0B4F2E]'
              }`}
            >
              Student Login
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              className={`py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                tab === 'register'
                  ? 'bg-[#0B4F2E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0B4F2E]'
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          {tab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Campus Email
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="aarav@campuspool.edu"
                  className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4F2E] px-4 py-3 text-sm font-bold text-white hover:bg-[#073820] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busy ? 'Signing in...' : 'Sign In to Campus Pool'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-4 border-t border-slate-100">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#0B4F2E]" />
                  One-Click Demo Logins
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => quickDemoLogin('aarav@campuspool.edu', 'Campus@123')}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#ECF8F0] border border-[#CBE9D5] px-3 py-2 text-xs font-bold text-[#0B4F2E] hover:bg-[#DFF3E6] cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Demo Student
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => quickDemoLogin('admin@campuspool.edu', 'Admin@123')}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Demo Admin
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Priya Menon"
                  className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="priya@campus.edu"
                    className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Campus</label>
                <select
                  value={campusId}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setCampusId(id);
                    const found = campuses.find((c) => c.id === id);
                    setHostelId(found && found.hostels.length > 0 ? found.hostels[0].id : '');
                  }}
                  className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                >
                  {campuses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.short_code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Hostel</label>
                  <select
                    value={hostelId}
                    onChange={(e) => setHostelId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                  >
                    <option value="">Day Scholar / Other</option>
                    {selectedCampus?.hostels.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.block_code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Room No.</label>
                  <input
                    type="text"
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="B-210"
                    className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Simulated UPI ID</label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="priya@okaxis"
                    className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    className="w-full rounded-xl border border-[#DCE8DF] px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4F2E] px-4 py-3 text-sm font-bold text-white hover:bg-[#073820] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busy ? 'Creating Account...' : 'Create Student Account'}
                <KeyRound className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
