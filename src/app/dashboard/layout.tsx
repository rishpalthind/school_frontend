'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { api } from '@/lib/api';
import { billDate, rupees, type Billing } from '@/lib/billing';

const nav: Array<{ href: string; label: string; roles?: string[] }> = [
  { href: '/dashboard', label: 'Overview' },
  { href: '/dashboard/teachers', label: 'Teachers' },
  { href: '/dashboard/students', label: 'Students' },
  { href: '/dashboard/classes', label: 'Classes & subjects', roles: ['school_admin'] },
  { href: '/dashboard/attendance', label: 'Attendance' },
  { href: '/dashboard/results', label: 'Results', roles: ['school_admin', 'teacher', 'student', 'parent'] },
  { href: '/dashboard/timetable', label: 'Timetable', roles: ['school_admin', 'teacher', 'student'] },
  { href: '/dashboard/homework', label: 'Homework' },
  { href: '/dashboard/notices', label: 'Notices' },
  { href: '/dashboard/events', label: 'Events' },
  { href: '/dashboard/fees', label: 'Fees', roles: ['school_admin', 'student', 'parent'] },
  { href: '/dashboard/billing', label: 'Billing', roles: ['school_admin'] },
  { href: '/dashboard/account', label: 'Account' },
];

const mobileNavPaths = new Set([
  '/dashboard',
  '/dashboard/students',
  '/dashboard/classes',
  '/dashboard/fees',
  '/dashboard/account',
]);

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
  const [logoutError, setLogoutError] = useState('');
  const [billing, setBilling] = useState<Billing | null>(null);

  useEffect(() => {
    const u = typeof window !== 'undefined' && localStorage.getItem('user');
    if (!u) { router.replace('/login'); return; }
    setUser(JSON.parse(u));
  }, [router]);

  const isAdmin = Boolean(user?.roles?.includes('school_admin'));
  useEffect(() => {
    // If this fails the page still works: the server decides what is open.
    if (isAdmin) api<Billing>('/api/billing').then(setBilling).catch(() => {});
  }, [isAdmin]);

  // While a bill is overdue, admins can only open Billing.
  const billingOnly = Boolean(billing && billing.access !== 'full');
  const onBilling = pathname.startsWith('/dashboard/billing');
  useEffect(() => {
    if (billingOnly && !onBilling) router.replace('/dashboard/billing');
  }, [billingOnly, onBilling, router]);
  const overdue = billing?.enabled && !billingOnly ? billing.invoices.find(bill => bill.status === 'overdue') : undefined;

  async function logout() {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      try {
        await api('/api/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        });
      } catch (err) {
        setLogoutError(err instanceof Error ? err.message : 'Unable to sign out');
        return;
      }
    }

    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('expiresAt');
    localStorage.removeItem('user');
    router.replace('/login');
  }

  const visibleNav = user
    ? nav.filter(n => (!n.roles || n.roles.some(role => user.roles?.includes(role))) && (!billingOnly || n.href === '/dashboard/billing'))
    : [];
  const visibleMobileNav = visibleNav.filter(n => billingOnly || mobileNavPaths.has(n.href));

  if (!user) return null;

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="hidden border-r border-slate-200 bg-white p-6 md:block print:!hidden">
        <p className="text-lg font-semibold text-brand-ink">Schoolwave</p>
        <p className="mt-1 text-xs text-slate-500">{user.roles?.join(', ')}</p>
        <nav className="mt-8 space-y-1">
          {visibleNav.map(n => (
            <Link key={n.href} href={n.href}
              className={`block rounded-lg px-3 py-2 text-sm ${pathname === n.href ? 'bg-brand-sky/10 text-brand-sky font-medium' : 'text-slate-600 hover:bg-slate-50'}`}>
              {n.label}
            </Link>
          ))}
        </nav>
        <button onClick={() => void logout()} className="mt-8 text-sm text-slate-500 hover:text-brand-ink">Sign out</button>
      </aside>
      <main className="min-w-0 px-4 pb-24 pt-4 sm:px-6 md:p-8">
        <header className="mb-5 md:mb-6 print:hidden">
          <p className="mb-1 text-sm font-semibold text-brand-ink md:hidden">Schoolwave</p>
          <p className="text-sm text-slate-500">Signed in as</p>
          <p className="text-lg font-medium text-brand-ink">{user.fullName || user.name} · {user.email}</p>
        </header>
        {logoutError && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{logoutError}</p>}
        {billingOnly && <button onClick={() => void logout()} className="mb-4 text-sm text-slate-600 underline md:hidden print:hidden">Sign out</button>}
        {overdue && !onBilling && (
          <p role="status" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            Your school’s bill of {rupees(overdue.totalMinor)} is overdue. Pay before {billDate(overdue.limitOn)} to keep full access.{' '}
            <Link href="/dashboard/billing" className="font-medium underline">Open Billing</Link>
          </p>
        )}
        {(!billingOnly || onBilling) && children}
      </main>
      <nav
        aria-label="Mobile dashboard navigation"
        className="fixed inset-x-0 bottom-0 z-10 grid border-t border-slate-200 bg-white px-2 pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
        style={{ gridTemplateColumns: `repeat(${visibleMobileNav.length + 1}, minmax(0, 1fr))` }}
      >
        {visibleMobileNav.map(n => (
          <Link
            key={n.href}
            href={n.href}
            className={`flex min-h-14 flex-col items-center justify-center px-1 text-center text-[10px] ${pathname === n.href ? 'font-semibold text-brand-sky' : 'text-slate-500'}`}
          >
            <span className="mb-0.5 text-sm" aria-hidden="true">
              {n.href === '/dashboard' ? '⌂' : n.href === '/dashboard/students' ? '♙' : n.href === '/dashboard/classes' ? '▦' : n.href === '/dashboard/fees' ? '$' : '◉'}
            </span>
            {n.label === 'Classes & subjects' ? 'Classes' : n.href === '/dashboard/students' ? 'People' : n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
