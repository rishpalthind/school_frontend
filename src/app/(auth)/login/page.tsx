'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

type LoginResponse = {
  token: string;
  expiresAt: string;
  refreshToken: string;
  user: {
    id: number;
    email: string;
    fullName: string;
    roles: string[];
  };
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const { token, expiresAt, refreshToken, user } = await api<LoginResponse>('/api/auth/login', {
        method: 'POST', body: JSON.stringify({ email, password }),
      });
      localStorage.setItem('token', token);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('expiresAt', expiresAt);
      localStorage.setItem('user', JSON.stringify(user));
      router.replace('/dashboard');
    } catch (err: any) { setError(err.message); }
    finally { setLoading(false); }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-6">
      <form onSubmit={submit} className="w-full rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-100">
        <h1 className="text-2xl font-semibold text-brand-ink">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-500">Sign in to Schoolwave</p>

        <label className="mt-6 block text-sm font-medium">Email</label>
        <input value={email} onChange={e => setEmail(e.target.value)} required type="email"
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />

        <label className="mt-4 block text-sm font-medium">Password</label>
        <input value={password} onChange={e => setPassword(e.target.value)} required type="password"
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <button disabled={loading}
          className="mt-6 w-full rounded-full bg-brand-sky py-2.5 font-medium text-white hover:bg-sky-600 disabled:opacity-60">
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
