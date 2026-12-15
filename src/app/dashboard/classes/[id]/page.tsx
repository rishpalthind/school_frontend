'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, getClassDetail, type ClassDetail, type HomeworkItem } from '@/lib/api';

export default function ClassDetailPage() {
  const params = useParams<{ id: string }>();
  const [classItem, setClassItem] = useState<ClassDetail | null>(null);
  const [homework, setHomework] = useState<HomeworkItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const [classData, homeworkData] = await Promise.all([
          getClassDetail(params.id),
          api<HomeworkItem[]>(`/api/homework?classId=${encodeURIComponent(params.id)}`),
        ]);
        if (!active) return;
        setClassItem(classData);
        setHomework(homeworkData);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load class details');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [params.id]);

  if (loading) return <p className="text-sm text-slate-500">Loading class details…</p>;
  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>;
  if (!classItem) return null;

  const className = classItem.grade === '0' || classItem.name.toLowerCase().includes('grade')
    ? classItem.name
    : `Grade ${classItem.grade} ${classItem.name}`;

  return (
    <section className="mx-auto max-w-3xl space-y-4 pb-6">
      <Link href="/dashboard/classes" className="text-sm font-medium text-brand-sky">‹ Classes</Link>
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <h1 className="text-lg font-semibold text-brand-ink">{className}</h1>
        <p className="mt-1 text-xs text-slate-500">
          {classItem.sections.map(section => `Homeroom ${section.homeroom_teacher?.full_name || 'unassigned'}`).join(' · ') || 'No homeroom assigned'}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Metric label="Roster" value={classItem.student_count} detail={`${classItem.sections.length} sections`} />
          <Metric
            label="Attendance today"
            value={classItem.attendance.recorded ? `${Math.round(classItem.attendance.present / classItem.attendance.recorded * 100)}%` : '—'}
            detail={classItem.attendance.recorded ? `${classItem.attendance.present} present · ${classItem.attendance.absent} absent` : 'Not marked yet'}
          />
        </div>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-brand-ink">Roster</h2>
          <span className="text-xs text-slate-500">{classItem.student_count} students</span>
        </div>
        {classItem.students.length === 0 ? <Empty text="No students are enrolled in this class." /> : (
          <div className="mt-2 divide-y divide-slate-100">
            {classItem.students.map(student => (
              <Link key={student.id} href={`/dashboard/students/${student.id}`} className="flex items-center justify-between gap-3 py-3">
                <span><span className="block text-sm font-medium text-brand-ink">{student.full_name}</span><span className="text-xs text-slate-500">{student.section_name || 'No section'} · {student.email}</span></span>
                <span className="text-xs text-slate-500">{student.roll_number || '—'} ›</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-sm font-semibold text-brand-ink">Timetable</h2>
        {classItem.timetable.length === 0 ? <Empty text="No lessons scheduled." /> : (
          <div className="mt-2 divide-y divide-slate-100">
            {classItem.timetable.map(entry => (
              <div key={entry.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span><span className="block font-medium">{entry.subject}</span><span className="text-xs text-slate-500">{weekday(entry.weekday)} · {entry.section || 'All sections'} · {entry.teacher}</span></span>
                <span className="whitespace-nowrap text-xs text-slate-500">{time(entry.start_minute)}–{time(entry.end_minute)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-sm font-semibold text-brand-ink">Homework</h2>
        {homework.length === 0 ? <Empty text="No homework assigned to this class." /> : (
          <div className="mt-2 divide-y divide-slate-100">
            {homework.map(item => (
              <div key={item.id} className="py-3">
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-slate-500">{item.subject || 'General'} · Due {item.due_date ? new Date(item.due_date).toLocaleDateString() : 'No due date'}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-sm font-semibold text-brand-ink">Fee structures</h2>
        {classItem.fee_structures.length === 0 ? <Empty text="No fee structures created for this class." /> : (
          <div className="mt-2 divide-y divide-slate-100">
            {classItem.fee_structures.map(structure => (
              <div key={structure.id} className="flex items-center justify-between py-3 text-sm">
                <span>{structure.term}</span>
                <span className="font-semibold">{formatCurrency(structure.amount)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

function weekday(day: number) {
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day] || 'Unknown day';
}

function time(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function formatCurrency(value: string | number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <div className="rounded-xl border-l-4 border-l-brand-sky bg-white p-3 ring-1 ring-slate-100"><p className="text-lg font-semibold">{value}</p><p className="text-xs font-medium">{label}</p><p className="text-[11px] text-slate-500">{detail}</p></div>;
}

function Empty({ text }: { text: string }) {
  return <p className="py-4 text-sm text-slate-500">{text}</p>;
}
