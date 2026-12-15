'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

type AdminDashboardData = {
  school: { name: string; status: string } | null;
  attendance: { markedClassesToday: number; totalClasses: number };
  students: { total: number; totalClasses: number };
  teachers: { total: number };
  classes: { total: number; totalSubjects: number };
  fees: { outstandingAmount: string; overdueInvoices: number };
  notices: { total: number; latestAt: string | null };
  events: {
    upcoming: number;
    next: { id: number; title: string; eventDate: string } | null;
  };
};

type Announcement = { id: number; title: string; body?: string | null };
type SchoolEvent = { id: number; title: string; event_date: string; location?: string | null };

export default function Overview() {
  const [role, setRole] = useState('');
  const [adminData, setAdminData] = useState<AdminDashboardData | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const user = storedUser ? JSON.parse(storedUser) : {};
    const currentRole = (user.roles || []).includes('school_admin') ? 'school_admin' : 'other';
    setRole(currentRole);

    if (currentRole === 'school_admin') {
      api<AdminDashboardData>('/api/dashboard/admin')
        .then(setAdminData)
        .catch((err: Error) => setError(err.message));
      return;
    }

    Promise.all([
      api<Announcement[]>('/api/announcements'),
      api<SchoolEvent[]>('/api/events'),
    ])
      .then(([nextAnnouncements, nextEvents]) => {
        setAnnouncements(nextAnnouncements);
        setEvents(nextEvents);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  if (role === 'school_admin') {
    return (
      <div className="mx-auto max-w-3xl space-y-4 pb-6">
        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <p className="text-xs font-medium text-slate-400">Today · {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
          <h1 className="mt-1 text-lg font-semibold text-brand-ink">School overview</h1>
          <p className="mt-1 text-sm text-slate-500">{adminData?.school?.name || 'Loading school…'}</p>
        </section>

        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {!adminData && !error && <p className="py-8 text-center text-sm text-slate-500">Loading overview…</p>}
        {adminData && (
          <div className="grid grid-cols-2 gap-3">
            <DashboardTile
              href="/dashboard/attendance"
              icon="✓"
              tint="amber"
              label="Attendance"
              value={`${adminData.attendance.markedClassesToday}/${adminData.attendance.totalClasses}`}
              detail="classes marked today"
            />
            <DashboardTile
              href="/dashboard/students"
              icon="♙"
              tint="violet"
              label="Students"
              value={adminData.students.total}
              detail={`${adminData.students.totalClasses} classes`}
            />
            <DashboardTile
              href="/dashboard/teachers"
              icon="▣"
              tint="blue"
              label="Teachers"
              value={adminData.teachers.total}
              detail="On staff"
            />
            <DashboardTile
              href="/dashboard/classes"
              icon="▥"
              tint="purple"
              label="Classes"
              value={adminData.classes.total}
              detail={`${adminData.classes.totalSubjects} subjects`}
            />
            <DashboardTile
              href="/dashboard/fees"
              icon="$"
              tint="red"
              label="Fees outstanding"
              value={formatCurrency(adminData.fees.outstandingAmount)}
              detail={`${adminData.fees.overdueInvoices} overdue`}
            />
            <DashboardTile
              href="/dashboard/notices"
              icon="⚑"
              tint="amber"
              label="Notices"
              value={adminData.notices.total}
              detail={formatRelativeDate(adminData.notices.latestAt)}
            />
            <DashboardTile
              href="/dashboard/events"
              icon="▦"
              tint="green"
              label="Events"
              value={adminData.events.upcoming}
              detail={adminData.events.next ? `Next ${formatDate(adminData.events.next.eventDate)}` : 'No upcoming events'}
            />
            <DashboardTile
              href="/dashboard/notices"
              icon="+"
              tint="violet"
              label="Create new"
              value="＋"
              detail="Add a notice or post"
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Announcements">
          {announcements.length === 0 && <Empty text="No announcements yet." />}
          {announcements.map(announcement => (
            <div key={announcement.id} className="border-b border-slate-100 py-3 last:border-0">
              <p className="font-medium">{announcement.title}</p>
              <p className="text-sm text-slate-600">{announcement.body}</p>
            </div>
          ))}
        </Card>
        <Card title="Upcoming events">
          {events.length === 0 && <Empty text="Nothing on the calendar." />}
          {events.map(event => (
            <div key={event.id} className="border-b border-slate-100 py-3 last:border-0">
              <p className="font-medium">{event.title}</p>
              <p className="text-sm text-slate-600">
                {new Date(event.event_date).toLocaleString()} · {event.location}
              </p>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

function DashboardTile({
  href,
  icon,
  tint,
  label,
  value,
  detail,
}: {
  href: string;
  icon: string;
  tint: 'amber' | 'violet' | 'blue' | 'purple' | 'red' | 'green';
  label: string;
  value: string | number;
  detail: string;
}) {
  const tintClasses = {
    amber: 'bg-amber-50 text-amber-600',
    violet: 'bg-violet-50 text-violet-600',
    blue: 'bg-blue-50 text-blue-600',
    purple: 'bg-purple-50 text-purple-600',
    red: 'bg-red-50 text-red-600',
    green: 'bg-green-50 text-green-600',
  };

  return (
    <Link
      href={href}
      className="min-h-28 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-center justify-between">
        <span className={`flex h-8 w-8 items-center justify-center rounded-xl text-sm font-semibold ${tintClasses[tint]}`}>
          {icon}
        </span>
        <span aria-hidden="true" className="text-slate-400">›</span>
      </div>
      <p className="mt-2 text-lg font-semibold leading-tight text-brand-ink">{value}</p>
      <p className="mt-0.5 text-xs font-medium text-brand-ink">{label}</p>
      <p className="mt-0.5 truncate text-[11px] text-slate-500">{detail}</p>
    </Link>
  );
}

function formatCurrency(value: string) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatRelativeDate(value: string | null) {
  if (!value) return 'No notices yet';
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return '1 day ago';
  return `${days} days ago`;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
      <h2 className="text-base font-semibold text-brand-ink">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-8 text-center text-sm text-slate-400">{text}</p>;
}
