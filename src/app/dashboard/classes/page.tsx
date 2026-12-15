'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import {
  createClass,
  createSection,
  createSubject,
  deleteClass,
  deleteSection,
  deleteSubject,
  listClasses,
  listSubjects,
  updateClass,
  updateSubject,
  type ClassItem,
  type SubjectItem,
} from '@/lib/api';

const emptyClassForm = { grade: '', name: '', academicYear: '' };
const emptySubjectForm = { name: '', code: '' };

export default function ClassesPage() {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [classForm, setClassForm] = useState(emptyClassForm);
  const [subjectForm, setSubjectForm] = useState(emptySubjectForm);
  const [editingClassId, setEditingClassId] = useState<string | number | null>(null);
  const [editingSubjectId, setEditingSubjectId] = useState<string | number | null>(null);
  const [sectionClassId, setSectionClassId] = useState<string | number | null>(null);
  const [sectionName, setSectionName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  async function loadData() {
    try {
      setLoading(true);
      setError('');
      const [classList, subjectList] = await Promise.all([listClasses(), listSubjects()]);
      setClasses(classList);
      setSubjects(subjectList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load classes and subjects');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  function resetClassForm() {
    setClassForm(emptyClassForm);
    setEditingClassId(null);
  }

  function resetSubjectForm() {
    setSubjectForm(emptySubjectForm);
    setEditingSubjectId(null);
  }

  async function handleClassSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      setSaving(true);
      setError('');
      setStatus('');
      const payload = {
        grade: classForm.grade.trim(),
        name: classForm.name.trim(),
        academicYear: classForm.academicYear.trim() || null,
      };
      if (editingClassId !== null) {
        await updateClass(editingClassId, payload);
        setStatus('Class updated.');
      } else {
        await createClass(payload);
        setStatus('Class created.');
      }
      resetClassForm();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save class');
    } finally {
      setSaving(false);
    }
  }

  async function handleClassDelete(id: string | number) {
    if (!window.confirm('Delete this class? Classes with student or school records cannot be deleted.')) return;
    try {
      setError('');
      setStatus('');
      await deleteClass(id);
      setStatus('Class deleted.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete class');
    }
  }

  async function handleSubjectSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      setSaving(true);
      setError('');
      setStatus('');
      const payload = {
        name: subjectForm.name.trim(),
        code: subjectForm.code.trim() || null,
      };
      if (editingSubjectId !== null) {
        await updateSubject(editingSubjectId, payload);
        setStatus('Subject updated.');
      } else {
        await createSubject(payload);
        setStatus('Subject created.');
      }
      resetSubjectForm();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save subject');
    } finally {
      setSaving(false);
    }
  }

  async function handleSubjectDelete(subject: SubjectItem) {
    if (!window.confirm(`Delete ${subject.name}? Subjects assigned to a teacher cannot be deleted.`)) return;
    try {
      setError('');
      setStatus('');
      await deleteSubject(subject.id);
      setStatus('Subject deleted.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete subject');
    }
  }

  async function handleSectionSubmit(event: FormEvent) {
    event.preventDefault();
    if (sectionClassId === null) return;
    try {
      setSaving(true);
      setError('');
      setStatus('');
      await createSection(sectionClassId, sectionName.trim());
      setSectionName('');
      setSectionClassId(null);
      setStatus('Section added.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add section');
    } finally {
      setSaving(false);
    }
  }

  async function handleSectionDelete(id: string | number) {
    if (!window.confirm('Delete this section? Sections with enrolled students or scheduled lessons cannot be deleted.')) return;
    try {
      setError('');
      setStatus('');
      await deleteSection(id);
      setStatus('Section deleted.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete section');
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h1 className="text-xl font-semibold text-brand-ink">Classes and subjects</h1>
        <p className="mt-1 text-sm text-slate-500">Manage school classes, class sections, and the subject catalogue.</p>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {status && <p className="mt-4 text-sm text-emerald-600">{status}</p>}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <form onSubmit={handleClassSubmit} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <h2 className="text-base font-semibold text-brand-ink">{editingClassId !== null ? 'Edit class' : 'Add class'}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Grade
              <input required maxLength={30} value={classForm.grade} onChange={event => setClassForm({ ...classForm, grade: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Class name
              <input required maxLength={100} value={classForm.name} onChange={event => setClassForm({ ...classForm, name: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Academic year
              <input maxLength={30} value={classForm.academicYear} onChange={event => setClassForm({ ...classForm, academicYear: event.target.value })} placeholder="e.g. 2026-2027" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            {editingClassId !== null && <button type="button" onClick={resetClassForm} className="rounded-full border border-slate-200 px-4 py-2 text-sm">Cancel</button>}
            <button type="submit" disabled={saving} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
              {saving ? 'Saving…' : editingClassId !== null ? 'Save changes' : 'Add class'}
            </button>
          </div>
        </form>

        <form onSubmit={handleSubjectSubmit} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <h2 className="text-base font-semibold text-brand-ink">{editingSubjectId !== null ? 'Edit subject' : 'Add subject'}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Subject name
              <input required maxLength={100} value={subjectForm.name} onChange={event => setSubjectForm({ ...subjectForm, name: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Subject code (optional)
              <input maxLength={20} value={subjectForm.code} onChange={event => setSubjectForm({ ...subjectForm, code: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            {editingSubjectId !== null && <button type="button" onClick={resetSubjectForm} className="rounded-full border border-slate-200 px-4 py-2 text-sm">Cancel</button>}
            <button type="submit" disabled={saving} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
              {saving ? 'Saving…' : editingSubjectId !== null ? 'Save changes' : 'Add subject'}
            </button>
          </div>
        </form>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <h2 className="text-base font-semibold text-brand-ink">Classes</h2>
          {loading ? <p className="mt-4 text-sm text-slate-500">Loading classes…</p> : classes.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No classes have been added.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {classes.map(classItem => (
                <article key={classItem.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Link href={`/dashboard/classes/${classItem.id}`} className="font-medium text-brand-ink hover:text-brand-sky">
                        Grade {classItem.grade} · {classItem.name}
                      </Link>
                      <p className="text-sm text-slate-500">{classItem.academic_year || 'No academic year set'}</p>
                    </div>
                    <div className="flex gap-3 text-sm">
                      <button
                        onClick={() => {
                          setEditingClassId(classItem.id);
                          setClassForm({
                            grade: classItem.grade,
                            name: classItem.name,
                            academicYear: classItem.academic_year || '',
                          });
                        }}
                        className="text-brand-sky"
                      >
                        Edit
                      </button>
                      <button onClick={() => void handleClassDelete(classItem.id)} className="text-red-600">Delete</button>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {classItem.sections?.map(section => (
                      <span key={section.id} className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                        {section.name}
                        <button type="button" aria-label={`Delete ${section.name}`} onClick={() => void handleSectionDelete(section.id)} className="text-red-600">×</button>
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setSectionClassId(classItem.id);
                        setSectionName('');
                      }}
                      className="rounded-full border border-dashed border-slate-300 px-3 py-1 text-xs text-slate-600"
                    >
                      Add section
                    </button>
                  </div>
                  {sectionClassId === classItem.id && (
                    <form onSubmit={handleSectionSubmit} className="mt-3 flex gap-2">
                      <input required maxLength={50} autoFocus value={sectionName} onChange={event => setSectionName(event.target.value)} placeholder="Section name" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                      <button type="button" onClick={() => setSectionClassId(null)} className="rounded-full border border-slate-200 px-3 py-2 text-sm">Cancel</button>
                      <button type="submit" disabled={saving} className="rounded-full bg-brand-sky px-3 py-2 text-sm text-white disabled:opacity-60">Save</button>
                    </form>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <h2 className="text-base font-semibold text-brand-ink">Subjects</h2>
          {loading ? <p className="mt-4 text-sm text-slate-500">Loading subjects…</p> : subjects.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No subjects have been added.</p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-slate-700">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjects.map(subject => (
                    <tr key={subject.id}>
                      <td className="px-4 py-3 font-medium text-brand-ink">{subject.name}</td>
                      <td className="px-4 py-3 text-slate-600">{subject.code || '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          onClick={() => {
                            setEditingSubjectId(subject.id);
                            setSubjectForm({ name: subject.name, code: subject.code || '' });
                          }}
                          className="mr-3 text-brand-sky"
                        >
                          Edit
                        </button>
                        <button onClick={() => void handleSubjectDelete(subject)} className="text-red-600">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
