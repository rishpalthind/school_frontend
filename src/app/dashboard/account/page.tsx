'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

type AccountUser = {
  fullName?: string;
  email?: string;
  phone?: string | null;
  roles?: string[];
  school?: { name?: string; status?: string } | null;
};

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<AccountUser | null>(null);
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) setUser(JSON.parse(storedUser));
  }, []);

  async function signOut() {
    setSigningOut(true);
    setError('');
    const refreshToken = localStorage.getItem('refreshToken');
    try {
      if (refreshToken) {
        await api('/api/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        });
      }
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('expiresAt');
      localStorage.removeItem('user');
      router.replace('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign out');
      setSigningOut(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h1 className="text-lg font-semibold text-brand-ink">Account</h1>
        <dl className="mt-4 divide-y divide-slate-100">
          <AccountField label="Name" value={user?.fullName} />
          <AccountField label="Email" value={user?.email} />
          <AccountField label="Phone" value={user?.phone || 'Not provided'} />
          <AccountField label="School" value={user?.school?.name || 'Platform account'} />
          <AccountField label="Roles" value={user?.roles?.join(', ')} />
        </dl>
      </section>
      {user?.roles?.includes('school_admin') && (
        <Link href="/dashboard/billing" className="block rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-sm font-medium text-sky-700 shadow-sm">
          Billing
        </Link>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button
        onClick={() => void signOut()}
        disabled={signingOut}
        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-red-600 shadow-sm disabled:opacity-60"
      >
        {signingOut ? 'Signing out…' : 'Sign out'}
      </button>
    </div>
  );
}

function AccountField({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-right text-sm font-medium text-brand-ink">{value || '—'}</dd>
    </div>
  );
}
