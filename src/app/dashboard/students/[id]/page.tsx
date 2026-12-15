'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, type FeeInvoice, type StudentDetail, type StudentResult } from '@/lib/api';

type AttendanceItem = { date: string; status: string };

export default function StudentDetailPage() {
  const params = useParams<{ id: string }>();
  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [attendance, setAttendance] = useState<AttendanceItem[]>([]);
  const [results, setResults] = useState<StudentResult[]>([]);
  const [invoices, setInvoices] = useState<FeeInvoice[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const [studentData, attendanceData, resultData, invoiceData] = await Promise.all([
          api<StudentDetail>(`/api/users/${encodeURIComponent(params.id)}`),
          api<AttendanceItem[]>(`/api/attendance/student/${encodeURIComponent(params.id)}`),
          api<StudentResult[]>(`/api/report-cards/student/${encodeURIComponent(params.id)}`),
          api<FeeInvoice[]>(`/api/fees/invoices/student/${encodeURIComponent(params.id)}`),
        ]);
        if (!active) return;
        setStudent(studentData);
        setAttendance(attendanceData);
        setResults(resultData);
        setInvoices(invoiceData);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load student details');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [params.id]);

  if (loading) return <p className="text-sm text-slate-500">Loading student profile…</p>;
  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>;
  if (!student) return null;

  const latestEnrollment = student.enrollments[0];
  const attendanceRate = attendance.length
    ? Math.round((attendance.filter(item => item.status === 'present').length / attendance.length) * 100)
    : null;

  return (
    <section className="mx-auto max-w-3xl space-y-4 pb-6">
      <Link href="/dashboard/students" className="text-sm font-medium text-brand-sky">‹ People</Link>
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <h1 className="text-lg font-semibold text-brand-ink">{student.full_name || student.fullName || student.email}</h1>
        <p className="mt-1 text-xs text-slate-500">
          {latestEnrollment
            ? `${classLabel(latestEnrollment.class.grade, latestEnrollment.class.name)}${latestEnrollment.roll_number ? ` · Roll ${latestEnrollment.roll_number}` : ''}`
            : 'No class enrollment'}
        </p>
        <p className="mt-1 text-xs text-slate-500">{student.email}{student.phone ? ` · ${student.phone}` : ''}</p>
        {student.guardians.map(guardian => (
          <p key={guardian.id} className="mt-1 text-xs text-slate-500">
            Guardian: {guardian.full_name}{guardian.phone ? ` · ${guardian.phone}` : ''}
          </p>
        ))}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Metric label="Attendance" value={attendanceRate === null ? '—' : `${attendanceRate}%`} detail={`${attendance.length} school days recorded`} />
          <Metric label="Term results" value={results.length} detail="Subject marks recorded" />
        </div>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-sm font-semibold text-brand-ink">Attendance</h2>
        {attendance.length === 0 ? <Empty text="No attendance records yet." /> : (
          <div className="mt-2 divide-y divide-slate-100">
            {attendance.slice(0, 10).map((item, index) => (
              <div key={`${item.date}-${index}`} className="flex items-center justify-between py-2 text-sm">
                <span>{new Date(item.date).toLocaleDateString()}</span>
                <span className={`rounded-full px-2 py-1 text-xs capitalize ${item.status === 'present' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{item.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-sm font-semibold text-brand-ink">Results</h2>
        {results.length === 0 ? <Empty text="No results recorded yet." /> : (
          <div className="mt-2 divide-y divide-slate-100">
            {results.map((result, index) => (
              <div key={`${result.exam}-${result.subject}-${index}`} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span><span className="block font-medium">{result.subject}</span><span className="text-xs text-slate-500">{result.exam}</span></span>
                <span className="font-semibold">{result.marks}/{result.max_marks}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-sm font-semibold text-brand-ink">Fee invoices</h2>
        {invoices.length === 0 ? <Empty text="No invoices found." /> : (
          <div className="mt-2 divide-y divide-slate-100">
            {invoices.map(invoice => (
              <div key={invoice.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span><span className="block font-medium">{invoice.term || 'School fees'}</span><span className="text-xs capitalize text-slate-500">{invoice.status}</span></span>
                <span className="text-right font-semibold">{formatAmount(invoice.balance)} due</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

function classLabel(grade: string, name: string) {
  return grade === '0' || name.toLowerCase().includes('grade') ? name : `Grade ${grade} ${name}`;
}

function formatAmount(amount: string | number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(amount) || 0);
}

function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <div className="rounded-xl border-l-4 border-l-emerald-500 bg-white p-3 ring-1 ring-slate-100"><p className="text-lg font-semibold">{value}</p><p className="text-xs font-medium">{label}</p><p className="text-[11px] text-slate-500">{detail}</p></div>;
}

function Empty({ text }: { text: string }) {
  return <p className="py-4 text-sm text-slate-500">{text}</p>;
}
