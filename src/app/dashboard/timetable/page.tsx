'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  createTimetableEntry,
  deleteTimetableEntry,
  getTodayLessons,
  listClasses,
  listTeachers,
  listTimetable,
  updateTimetableEntry,
  type ClassItem,
  type TimetableEntry,
  type TimetableEntryPayload,
  type User,
} from '@/lib/api';

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function getLocalDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

const emptyForm = {
  classId: '',
  sectionId: '',
  teacherId: '',
  subject: '',
  weekday: '1',
  startTime: '09:00',
  endTime: '09:45',
};

function toMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function toTime(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

export default function TimetablePage() {
  const [role, setRole] = useState('');
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [todayLessons, setTodayLessons] = useState<TimetableEntry[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const roles: string[] = storedUser ? JSON.parse(storedUser).roles || [] : [];
    const currentRole = roles.includes('school_admin')
      ? 'school_admin'
      : roles.includes('teacher')
        ? 'teacher'
        : roles.includes('student')
          ? 'student'
          : '';
    setRole(currentRole);

    if (currentRole === 'school_admin') {
      void loadAdminData();
    } else if (currentRole === 'teacher' || currentRole === 'student') {
      void loadTodayLessons();
    } else {
      setLoading(false);
    }
  }, []);

  async function loadAdminData(classId = selectedClassId) {
    try {
      setLoading(true);
      setError('');
      const [classList, teacherList] = await Promise.all([listClasses(), listTeachers()]);
      setClasses(classList);
      setTeachers(teacherList);
      const nextClassId = classId || String(classList[0]?.id || '');
      setSelectedClassId(nextClassId);
      setForm(current => ({
        ...current,
        classId: current.classId || nextClassId,
      }));
      setEntries(nextClassId ? await listTimetable(nextClassId) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load timetable');
    } finally {
      setLoading(false);
    }
  }

  async function loadTodayLessons() {
    try {
      setLoading(true);
      setError('');
      setTodayLessons(await getTodayLessons(getLocalDate()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lessons');
    } finally {
      setLoading(false);
    }
  }

  async function handleClassChange(classId: string) {
    setSelectedClassId(classId);
    try {
      setError('');
      setEntries(classId ? await listTimetable(classId) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load timetable');
    }
  }

  function resetForm(classId = selectedClassId) {
    setForm({ ...emptyForm, classId });
    setEditingId(null);
  }

  function editEntry(entry: TimetableEntry) {
    setForm({
      classId: String(entry.class_id),
      sectionId: entry.section_id ? String(entry.section_id) : '',
      teacherId: String(entry.teacher_id),
      subject: entry.subject,
      weekday: String(entry.weekday),
      startTime: toTime(entry.start_minute),
      endTime: toTime(entry.end_minute),
    });
    setEditingId(entry.id);
    setError('');
    setStatus('');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const payload: TimetableEntryPayload = {
      classId: form.classId,
      sectionId: form.sectionId || null,
      teacherId: form.teacherId,
      subject: form.subject.trim(),
      weekday: Number(form.weekday),
      startMinute: toMinutes(form.startTime),
      endMinute: toMinutes(form.endTime),
    };

    try {
      setSaving(true);
      setError('');
      setStatus('');
      if (editingId) {
        await updateTimetableEntry(editingId, payload);
        setStatus('Lesson updated.');
      } else {
        await createTimetableEntry(payload);
        setStatus('Lesson added.');
      }
      const savedClassId = String(payload.classId);
      setSelectedClassId(savedClassId);
      resetForm(savedClassId);
      await loadAdminData(savedClassId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save lesson');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm('Delete this timetable lesson?')) return;
    try {
      setError('');
      setStatus('');
      await deleteTimetableEntry(id);
      setStatus('Lesson deleted.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete lesson');
    }
  }

  const selectedClass = classes.find(item => String(item.id) === form.classId);
  const classEntries = useMemo(
    () => [...entries].sort((a, b) => a.weekday - b.weekday || a.start_minute - b.start_minute),
    [entries],
  );

  if (loading) {
    return <p className="text-sm text-slate-500">Loading timetable…</p>;
  }

  if (role !== 'school_admin' && role !== 'teacher' && role !== 'student') {
    return <p className="text-sm text-slate-600">Timetable access is available to school admins, teachers, and students.</p>;
  }

  if (role !== 'school_admin') {
    return (
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h1 className="text-xl font-semibold text-brand-ink">Today’s lessons</h1>
        <p className="mt-1 text-sm text-slate-500">{weekdays[new Date(`${getLocalDate()}T00:00:00`).getDay()]}</p>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {!error && todayLessons.length === 0 && <p className="mt-6 text-sm text-slate-500">No lessons scheduled for today.</p>}
        <div className="mt-4 divide-y divide-slate-100">
          {todayLessons.map(lesson => (
            <div key={lesson.id} className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-brand-ink">{lesson.subject}</p>
                <p className="text-sm text-slate-500">
                  {lesson.class_name}{lesson.section_name ? ` · ${lesson.section_name}` : ''}
                  {role === 'student' ? ` · ${lesson.teacher_name}` : ''}
                </p>
              </div>
              <p className="text-sm text-slate-600">{toTime(lesson.start_minute)}–{toTime(lesson.end_minute)}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-brand-ink">Timetable</h1>
            <p className="mt-1 text-sm text-slate-500">Create and manage weekly lessons for each class.</p>
          </div>
          <label className="text-sm font-medium text-slate-700">
            Class
            <select
              value={selectedClassId}
              onChange={event => void handleClassChange(event.target.value)}
              className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2"
            >
              {classes.map(item => (
                <option key={item.id} value={String(item.id)}>{item.grade} {item.name}</option>
              ))}
            </select>
          </label>
        </div>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {status && <p className="mt-4 text-sm text-emerald-600">{status}</p>}
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-base font-semibold text-brand-ink">{editingId ? 'Edit lesson' : 'Add lesson'}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-medium text-slate-700">
            Class
            <select required value={form.classId} onChange={event => setForm({ ...form, classId: event.target.value, sectionId: '' })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
              <option value="">Select a class</option>
              {classes.map(item => <option key={item.id} value={String(item.id)}>{item.grade} {item.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Section (optional)
            <select value={form.sectionId} onChange={event => setForm({ ...form, sectionId: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
              <option value="">All sections</option>
              {selectedClass?.sections?.map(section => <option key={section.id} value={String(section.id)}>{section.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Subject
            <input required maxLength={100} value={form.subject} onChange={event => setForm({ ...form, subject: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Teacher
            <select required value={form.teacherId} onChange={event => setForm({ ...form, teacherId: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
              <option value="">Select a teacher</option>
              {teachers.map(teacher => <option key={teacher.id} value={String(teacher.id)}>{teacher.full_name || teacher.email}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Day
            <select value={form.weekday} onChange={event => setForm({ ...form, weekday: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
              {weekdays.map((day, index) => <option key={day} value={index}>{day}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium text-slate-700">
              Start
              <input required type="time" value={form.startTime} onChange={event => setForm({ ...form, startTime: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              End
              <input required type="time" value={form.endTime} onChange={event => setForm({ ...form, endTime: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          {editingId && <button type="button" onClick={() => resetForm()} className="rounded-full border border-slate-200 px-4 py-2 text-sm">Cancel edit</button>}
          <button type="submit" disabled={saving || classes.length === 0 || teachers.length === 0} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
            {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add lesson'}
          </button>
        </div>
      </form>

      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-base font-semibold text-brand-ink">Weekly schedule</h2>
        {classEntries.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No lessons have been scheduled for this class.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-slate-700">
                <tr>
                  <th className="px-4 py-3 font-semibold">Day / time</th>
                  <th className="px-4 py-3 font-semibold">Lesson</th>
                  <th className="px-4 py-3 font-semibold">Teacher</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classEntries.map(entry => (
                  <tr key={entry.id}>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {weekdays[entry.weekday]} · {toTime(entry.start_minute)}–{toTime(entry.end_minute)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-brand-ink">{entry.subject}</p>
                      <p className="text-slate-500">{entry.section_name || 'All sections'}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{entry.teacher_name}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => editEntry(entry)} className="mr-3 text-brand-sky">Edit</button>
                      <button onClick={() => void handleDelete(entry.id)} className="text-red-600">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
