'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  createUser,
  deleteUser,
  listClasses,
  listStudentsWithEnrollments,
  updateUser,
  type ClassItem,
  type User,
} from '@/lib/api';

const initialForm = {
  email: '',
  password: '',
  fullName: '',
  role: 'student',
  phone: '',
  classId: '',
  fatherName: '',
  fatherPhone: '',
  motherName: '',
  motherPhone: '',
  aadhaarNumber: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
};

export default function StudentsPage() {
  const [students, setStudents] = useState<User[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedClass, setSelectedClass] = useState('all');
  const [search, setSearch] = useState('');
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userClass, setUserClass] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [form, setForm] = useState(initialForm);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    fatherName: '',
    fatherPhone: '',
    motherName: '',
    motherPhone: '',
    aadhaarNumber: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
  });

  async function loadData() {
    try {
      const [allStudents, classList] = await Promise.all([listStudentsWithEnrollments(), listClasses()]);
      setStudents(allStudents);
      setClasses(classList);
    } catch (err: any) {
      setError(err.message);
    }
  }

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        const roles = Array.isArray(parsedUser?.roles) ? parsedUser.roles : [];
        const role = roles[0] || parsedUser?.role || 'teacher';
        const classValue = parsedUser?.classId || parsedUser?.class_id || parsedUser?.class?.id || null;
        setUserRole(role);
        setUserClass(classValue ? String(classValue) : null);
        setSelectedClass(classValue ? String(classValue) : 'all');
      } catch {
        setUserRole('teacher');
        setUserClass(null);
      }
    }

    loadData();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(''); setStatus('');
    try {
      await createUser({
        email: form.email,
        password: form.password,
        fullName: form.fullName,
        role: form.role,
        phone: form.phone || undefined,
        classId: form.classId || undefined,
        fatherName: form.fatherName || undefined,
        fatherPhone: form.fatherPhone || undefined,
        motherName: form.motherName || undefined,
        motherPhone: form.motherPhone || undefined,
        aadhaarNumber: form.aadhaarNumber || undefined,
        emergencyContactName: form.emergencyContactName || undefined,
        emergencyContactPhone: form.emergencyContactPhone || undefined,
      });
      setForm(initialForm);
      setIsCreateOpen(false);
      setStatus('Student created successfully.');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStudent) return;

    try {
      setLoading(true); setError(''); setStatus('');
      await updateUser(editingStudent.id, {
        fullName: editForm.fullName || undefined,
        phone: editForm.phone || undefined,
        fatherName: editForm.fatherName || undefined,
        fatherPhone: editForm.fatherPhone || undefined,
        motherName: editForm.motherName || undefined,
        motherPhone: editForm.motherPhone || undefined,
        aadhaarNumber: editForm.aadhaarNumber || undefined,
        emergencyContactName: editForm.emergencyContactName || undefined,
        emergencyContactPhone: editForm.emergencyContactPhone || undefined,
      });
      setIsEditOpen(false);
      setEditingStudent(null);
      setEditForm({
        fullName: '',
        phone: '',
        fatherName: '',
        fatherPhone: '',
        motherName: '',
        motherPhone: '',
        aadhaarNumber: '',
        emergencyContactName: '',
        emergencyContactPhone: '',
      });
      setStatus('Student updated successfully.');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Soft delete this student?')) return;
    try {
      setLoading(true); setError(''); setStatus('');
      await deleteUser(id);
      setStatus('Student removed successfully.');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const filteredStudents = useMemo(() => {
    const scopedStudents = students.filter((student) => {
      const classValue = student.enrollments?.[0]?.class_id ?? student.enrollments?.[0]?.classId;
      if (userRole === 'teacher' && userClass) {
        return String(classValue ?? '') === userClass;
      }
      return true;
    });

    const classFiltered = selectedClass === 'all' ? scopedStudents : scopedStudents.filter((student) => {
      const classValue = student.enrollments?.[0]?.class_id ?? student.enrollments?.[0]?.classId;
      return String(classValue ?? '') === selectedClass;
    });
    const query = search.trim().toLocaleLowerCase();
    if (!query) return classFiltered;
    return classFiltered.filter(student => (
      (student.full_name || student.fullName || '').toLocaleLowerCase().includes(query)
      || student.email.toLocaleLowerCase().includes(query)
      || student.enrollments?.some(enrollment => String(enrollment.roll_number || '').toLocaleLowerCase().includes(query))
    ));
  }, [search, selectedClass, students, userClass, userRole]);

  const classOptions = useMemo(() => {
    const values = students
      .flatMap((student) => student.enrollments || [])
      .map((enrollment) => String(enrollment.class_id ?? enrollment.classId ?? ''))
      .filter(Boolean);

    return Array.from(new Set(values));
  }, [students]);

  const summary = useMemo(() => ({
    totalStudents: filteredStudents.length,
  }), [filteredStudents]);

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div className="mb-4 flex gap-2 border-b border-slate-100 pb-3 text-sm">
          <span className="rounded-full bg-brand-sky/10 px-3 py-1 font-medium text-brand-sky">Students ({students.length})</span>
          <Link href="/dashboard/teachers" className="rounded-full px-3 py-1 text-slate-500 hover:bg-slate-50">Teachers</Link>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-brand-ink">Students</h1>
            <p className="mt-1 text-sm text-slate-500">Manage the students in your class roster with add, edit, and delete actions.</p>
          </div>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white hover:bg-sky-600"
          >
            Add student
          </button>
        </div>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {status && <p className="mt-4 text-sm text-emerald-600">{status}</p>}
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h2 className="text-base font-semibold text-brand-ink">Class roster</h2>
          <div className="flex flex-wrap items-center gap-3">
            {(userRole !== 'teacher' || !userClass) && (
              <label className="text-sm font-medium text-slate-700">
                Filter by class
                <select
                  value={selectedClass}
                  onChange={(event) => setSelectedClass(event.target.value)}
                  className="ml-2 rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option value="all">All classes</option>
                  {classOptions.map((classOption) => (
                    <option key={classOption} value={classOption}>
                      Class {classOption}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{summary.totalStudents} students</span>
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
          <label className="block border-b border-slate-100 p-3">
            <span className="sr-only">Search students</span>
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search name or roll number"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Name</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Email</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Phone</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Enrollments</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-700">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredStudents.map((student) => (
                <tr key={student.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-brand-ink">
                    <Link href={`/dashboard/students/${student.id}`} className="hover:text-brand-sky">
                      {student.full_name || student.fullName || student.email}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{student.email}</td>
                  <td className="px-4 py-3 text-slate-600">{student.phone || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{student.enrollments?.length || 0}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => {
                          setEditingStudent(student);
                          setEditForm({
                            fullName: student.fullName || student.email,
                            phone: student.phone || '',
                            fatherName: '',
                            fatherPhone: '',
                            motherName: '',
                            motherPhone: '',
                            aadhaarNumber: '',
                            emergencyContactName: '',
                            emergencyContactPhone: '',
                          });
                          setIsEditOpen(true);
                        }}
                        className="text-sm text-brand-sky"
                      >
                        Edit
                      </button>
                      <button onClick={() => handleDelete(student.id)} className="text-sm text-red-600">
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
              <h3 className="text-lg font-semibold text-brand-ink">Add student</h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-sm text-slate-500">Close</button>
            </div>

            <form onSubmit={handleCreate} className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Full name
                <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Email
                <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required type="email" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Password
                <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required type="password" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Phone
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700 md:col-span-2">
                Role
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value, classId: '' })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2">
                  <option value="student">student</option>
                  <option value="teacher">teacher</option>
                  <option value="school_admin">admin</option>
                </select>
              </label>
              {form.role === 'student' && (
                <label className="text-sm font-medium text-slate-700 md:col-span-2">
                  Assign class
                  <select
                    required
                    value={form.classId}
                    onChange={(event) => setForm({ ...form, classId: event.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <option value="">Select a class</option>
                    {classes.map((classItem) => (
                      <option key={classItem.id} value={String(classItem.id)}>
                        Grade {classItem.grade} · {classItem.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="text-sm font-medium text-slate-700">
                Father name
                <input value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Father phone
                <input value={form.fatherPhone} onChange={(e) => setForm({ ...form, fatherPhone: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Mother name
                <input value={form.motherName} onChange={(e) => setForm({ ...form, motherName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Mother phone
                <input value={form.motherPhone} onChange={(e) => setForm({ ...form, motherPhone: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Aadhaar number
                <input value={form.aadhaarNumber} onChange={(e) => setForm({ ...form, aadhaarNumber: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Emergency contact name
                <input value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Emergency contact phone
                <input value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <div className="md:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="rounded-full border border-slate-200 px-4 py-2 text-sm">Cancel</button>
                <button disabled={loading} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {loading ? 'Working…' : 'Create student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isEditOpen && editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-brand-ink">Edit student</h3>
              <button onClick={() => { setIsEditOpen(false); setEditingStudent(null); setEditForm({ fullName: '', phone: '', fatherName: '', fatherPhone: '', motherName: '', motherPhone: '', aadhaarNumber: '', emergencyContactName: '', emergencyContactPhone: '' }); }} className="text-sm text-slate-500">Close</button>
            </div>

            <form onSubmit={handleUpdate} className="mt-6 space-y-4">
              <label className="text-sm font-medium text-slate-700">
                Full name
                <input value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Phone
                <input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Father name
                <input value={editForm.fatherName} onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Father phone
                <input value={editForm.fatherPhone} onChange={(e) => setEditForm({ ...editForm, fatherPhone: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Mother name
                <input value={editForm.motherName} onChange={(e) => setEditForm({ ...editForm, motherName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Mother phone
                <input value={editForm.motherPhone} onChange={(e) => setEditForm({ ...editForm, motherPhone: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Aadhaar number
                <input value={editForm.aadhaarNumber} onChange={(e) => setEditForm({ ...editForm, aadhaarNumber: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Emergency contact name
                <input value={editForm.emergencyContactName} onChange={(e) => setEditForm({ ...editForm, emergencyContactName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Emergency contact phone
                <input value={editForm.emergencyContactPhone} onChange={(e) => setEditForm({ ...editForm, emergencyContactPhone: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setIsEditOpen(false); setEditingStudent(null); setEditForm({ fullName: '', phone: '', fatherName: '', fatherPhone: '', motherName: '', motherPhone: '', aadhaarNumber: '', emergencyContactName: '', emergencyContactPhone: '' }); }} className="rounded-full border border-slate-200 px-4 py-2 text-sm">Cancel</button>
                <button disabled={loading} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {loading ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
