'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  assignTeacherClasses,
  createUser,
  deleteUser,
  listClasses,
  listTeachers,
  updateUser,
  type ClassItem,
  type User,
} from '@/lib/api';

const initialForm = {
  email: '',
  password: '',
  full_name: '',
  phone: '',
};

const initialEditForm = {
  full_name: '',
  phone: '',
};

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<User[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [editForm, setEditForm] = useState(initialEditForm);
  const [editingTeacher, setEditingTeacher] = useState<User | null>(null);
  const [assignTeacher, setAssignTeacher] = useState<User | null>(null);
  const [selectedClasses, setSelectedClasses] = useState<Array<string | number>>([]);

  async function loadData() {
    try {
      setLoading(true);
      setError('');
      const [teacherList, classList] = await Promise.all([listTeachers(), listClasses()]);
      setTeachers(teacherList);
      setClasses(classList);
    } catch (err: any) {
      setError(err.message || 'Failed to load teachers or classes');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function getAssignedClassIds(teacher: User) {
    return teacher.classes?.map((item) => item.id).filter(Boolean) || [];
  }

  function getClassLabel(item: ClassItem) {
    return `${item.grade} ${item.name}`;
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setStatus('');

    try {
      await createUser({
        email: form.email,
        password: form.password,
        fullName: form.full_name,
        role: 'teacher',
        phone: form.phone || undefined,
      });
      setForm(initialForm);
      setIsCreateOpen(false);
      setStatus('Teacher created successfully.');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTeacher) return;

    setLoading(true);
    setError('');
    setStatus('');

    try {
      await updateUser(editingTeacher.id, {
        fullName: editForm.full_name || undefined,
        phone: editForm.phone || undefined,
      });
      setIsEditOpen(false);
      setEditingTeacher(null);
      setEditForm(initialEditForm);
      setStatus('Teacher updated successfully.');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Soft delete this teacher?')) return;
    setLoading(true);
    setError('');
    setStatus('');

    try {
      await deleteUser(id);
      setStatus('Teacher removed successfully.');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function openAssignModal(teacher: User) {
    setAssignTeacher(teacher);
    setSelectedClasses(getAssignedClassIds(teacher).map((id) => String(id)));
    setIsAssignOpen(true);
  }

  async function handleAssignSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!assignTeacher) return;

    try {
      setLoading(true);
      setError('');
      setStatus('');
      const classIds = selectedClasses.map((value) => Number(value)).filter(Boolean);
      await assignTeacherClasses(assignTeacher.id, classIds);
      setStatus('Classes assigned successfully.');
      setIsAssignOpen(false);
      setAssignTeacher(null);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const totalTeachers = teachers.length;

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div className="mb-4 flex gap-2 border-b border-slate-100 pb-3 text-sm">
          <Link href="/dashboard/students" className="rounded-full px-3 py-1 text-slate-500 hover:bg-slate-50">Students</Link>
          <span className="rounded-full bg-brand-sky/10 px-3 py-1 font-medium text-brand-sky">Teachers ({teachers.length})</span>
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-semibold text-brand-ink">Teachers</h1>
            <p className="mt-1 text-sm text-slate-500">Manage your teaching staff and assign them to classes.</p>
          </div>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white hover:bg-sky-600"
          >
            Add teacher
          </button>
        </div>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {status && <p className="mt-4 text-sm text-emerald-600">{status}</p>}
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-base font-semibold text-brand-ink">Staff roster</h2>
            <p className="text-sm text-slate-500">View all teachers and the classes they are assigned to.</p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{totalTeachers} teachers</span>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Name</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Email</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Phone</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Assigned classes</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Subjects</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-700">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {teachers.map((teacher) => (
                <tr key={teacher.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-brand-ink">{teacher.full_name || teacher.email}</td>
                  <td className="px-4 py-3 text-slate-600">{teacher.email}</td>
                  <td className="px-4 py-3 text-slate-600">{teacher.phone || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {teacher.homerooms?.length
                      ? teacher.homerooms.map(item => `${item.grade} ${item.class_name}`).join(', ')
                      : teacher.classes?.length ? teacher.classes.map((item) => getClassLabel(item)).join(', ') : 'None'}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{teacher.subjects?.join(', ') || '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => {
                          setEditingTeacher(teacher);
                          setEditForm({
                            full_name: teacher.full_name || '',
                            phone: teacher.phone || '',
                          });
                          setIsEditOpen(true);
                        }}
                        className="text-sm text-brand-sky"
                      >
                        Edit
                      </button>
                      <button onClick={() => openAssignModal(teacher)} className="text-sm text-slate-700">
                        Assign classes
                      </button>
                      <button onClick={() => handleDelete(teacher.id)} className="text-sm text-red-600">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-brand-ink">Add teacher</h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-sm text-slate-500">Close</button>
            </div>

            <form onSubmit={handleCreate} className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Full name
                <input
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  required
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Email
                <input
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                  type="email"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Password
                <input
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                  type="password"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Phone
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <div className="md:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="rounded-full border border-slate-200 px-4 py-2 text-sm">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {loading ? 'Creating…' : 'Create teacher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isEditOpen && editingTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-brand-ink">Edit teacher</h3>
              <button
                onClick={() => {
                  setIsEditOpen(false);
                  setEditingTeacher(null);
                  setEditForm(initialEditForm);
                }}
                className="text-sm text-slate-500"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleUpdate} className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Full name
                <input
                  value={editForm.full_name}
                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                  required
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Phone
                <input
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <div className="md:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => { setIsEditOpen(false); setEditingTeacher(null); setEditForm(initialEditForm); }} className="rounded-full border border-slate-200 px-4 py-2 text-sm">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {loading ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAssignOpen && assignTeacher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-brand-ink">Assign classes</h3>
                <p className="text-sm text-slate-500">Choose classes that {assignTeacher.full_name || assignTeacher.email} should teach.</p>
              </div>
              <button
                onClick={() => {
                  setIsAssignOpen(false);
                  setAssignTeacher(null);
                  setSelectedClasses([]);
                }}
                className="text-sm text-slate-500"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="mt-6 space-y-4">
              <label className="text-sm font-medium text-slate-700 block">
                Classes
                <select
                  multiple
                  value={selectedClasses.map((value) => String(value))}
                  onChange={(event) => {
                    const values = Array.from(event.target.selectedOptions).map((option) => option.value);
                    setSelectedClasses(values);
                  }}
                  className="mt-1 min-h-[180px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {classes.map((item) => (
                    <option key={item.id} value={String(item.id)}>
                      {getClassLabel(item)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setIsAssignOpen(false); setAssignTeacher(null); setSelectedClasses([]); }} className="rounded-full border border-slate-200 px-4 py-2 text-sm">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {loading ? 'Saving…' : 'Save assignments'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
