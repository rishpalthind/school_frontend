'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  createHomework,
  deleteHomework,
  gradeHomeworkSubmission,
  listAttendanceClasses,
  listHomework,
  listMyChildren,
  submitHomework,
  updateHomework,
  type ClassItem,
  type HomeworkItem,
  type ParentChild,
} from '@/lib/api';

const emptyForm = { classId: '', subject: '', title: '', description: '', dueDate: '' };

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString() : 'No due date';
}

function dateInputValue(value: string | null) {
  return value ? value.slice(0, 10) : '';
}

export default function HomeworkPage() {
  const [role, setRole] = useState('');
  const [userId, setUserId] = useState<number | null>(null);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [children, setChildren] = useState<ParentChild[]>([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [items, setItems] = useState<HomeworkItem[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submissionDrafts, setSubmissionDrafts] = useState<Record<number, string>>({});
  const [gradeDrafts, setGradeDrafts] = useState<Record<number, { grade: string; feedback: string }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const user = storedUser ? JSON.parse(storedUser) : {};
    setUserId(Number(user.id) || null);
    const roles: string[] = user.roles || [];
    const currentRole = roles.includes('school_admin')
      ? 'school_admin'
      : roles.includes('teacher')
        ? 'teacher'
        : roles.includes('parent')
          ? 'parent'
          : roles.includes('student')
            ? 'student'
            : '';
    setRole(currentRole);
    if (currentRole === 'school_admin' || currentRole === 'teacher') void loadStaffData();
    else if (currentRole === 'student') void loadStudentHomework();
    else if (currentRole === 'parent') void loadParentChildren();
    else setLoading(false);
  }, []);

  useEffect(() => {
    if (role === 'parent' && selectedChildId) void loadParentHomework(selectedChildId);
  }, [role, selectedChildId]);

  async function loadStaffData() {
    try {
      setLoading(true);
      setError('');
      const [classList, homeworkList] = await Promise.all([listAttendanceClasses(), listHomework()]);
      setClasses(classList);
      setItems(homeworkList);
      setForm(current => ({
        ...current,
        classId: classList.some(classItem => String(classItem.id) === current.classId)
          ? current.classId
          : String(classList[0]?.id || ''),
      }));
      setSubmissionDrafts(Object.fromEntries(homeworkList.flatMap(item =>
        item.submissions.map(submission => [submission.id, submission.content || '']),
      )));
      setGradeDrafts(Object.fromEntries(homeworkList.flatMap(item =>
        item.submissions.map(submission => [submission.id, {
          grade: submission.grade || '',
          feedback: submission.feedback || '',
        }]),
      )));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load homework');
    } finally {
      setLoading(false);
    }
  }

  async function loadStudentHomework() {
    try {
      setLoading(true);
      setError('');
      const homeworkList = await listHomework();
      setItems(homeworkList);
      setSubmissionDrafts(Object.fromEntries(homeworkList.flatMap(item =>
        item.submissions.map(submission => [submission.id, submission.content || '']),
      )));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load homework');
    } finally {
      setLoading(false);
    }
  }

  async function loadParentChildren() {
    try {
      setLoading(true);
      setError('');
      const childList = await listMyChildren();
      setChildren(childList);
      setSelectedChildId(current =>
        childList.some(child => String(child.id) === current) ? current : String(childList[0]?.id || ''),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load linked children');
      setLoading(false);
    } finally {
      setLoading(false);
    }
  }

  async function loadParentHomework(studentId: string) {
    try {
      setLoading(true);
      setError('');
      setItems(await listHomework(studentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load child homework');
    } finally {
      setLoading(false);
    }
  }

  async function handleAssignmentSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      setSaving(true);
      setError('');
      setStatus('');
      const payload = {
        classId: form.classId,
        subject: form.subject.trim() || null,
        title: form.title.trim(),
        description: form.description.trim() || null,
        dueDate: form.dueDate || null,
      };
      if (editingId) {
        await updateHomework(editingId, payload);
        setStatus('Homework updated.');
      } else {
        await createHomework(payload);
        setStatus('Homework assigned.');
      }
      setForm(current => ({ ...emptyForm, classId: current.classId }));
      setEditingId(null);
      await loadStaffData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save homework');
    } finally {
      setSaving(false);
    }
  }

  function startEditing(item: HomeworkItem) {
    setEditingId(item.id);
    setForm({
      classId: String(item.class_id),
      subject: item.subject || '',
      title: item.title,
      description: item.description || '',
      dueDate: dateInputValue(item.due_date),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDelete(item: HomeworkItem) {
    if (!window.confirm(`Delete "${item.title}" and its submissions?`)) return;
    try {
      setError('');
      setStatus('');
      await deleteHomework(item.id);
      setStatus('Homework deleted.');
      await loadStaffData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete homework');
    }
  }

  async function handleSubmission(item: HomeworkItem) {
    const content = submissionDrafts[item.id]?.trim();
    if (!content) {
      setError('Enter your homework response before submitting.');
      return;
    }
    try {
      setSaving(true);
      setError('');
      setStatus('');
      await submitHomework(item.id, content);
      setStatus('Homework submitted.');
      await loadStudentHomework();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit homework');
    } finally {
      setSaving(false);
    }
  }

  async function handleGrade(item: HomeworkItem, submissionId: number) {
    const draft = gradeDrafts[submissionId] || { grade: '', feedback: '' };
    try {
      setSaving(true);
      setError('');
      setStatus('');
      await gradeHomeworkSubmission(submissionId, draft);
      setStatus(`Feedback saved for ${item.title}.`);
      await loadStaffData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save feedback');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-sm text-slate-500">Loading homework…</p>;

  if (role !== 'school_admin' && role !== 'teacher' && role !== 'student' && role !== 'parent') {
    return <p className="text-sm text-slate-600">Homework is available to school admins, teachers, students, and parents.</p>;
  }

  const selectedChild = children.find(child => String(child.id) === selectedChildId);

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-brand-ink">Homework</h1>
            <p className="mt-1 text-sm text-slate-500">
              {role === 'teacher' || role === 'school_admin'
                ? 'Assign work, review student submissions, and leave grades or feedback.'
                : role === 'parent'
                  ? 'Review your child’s assignments, submitted work, and teacher feedback.'
                  : 'View assignments, submit your work, and review teacher feedback.'}
            </p>
          </div>
          {role === 'parent' && children.length > 0 && (
            <label className="text-sm font-medium text-slate-700">
              Child
              <select value={selectedChildId} onChange={event => setSelectedChildId(event.target.value)} className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2">
                {children.map(child => <option key={child.id} value={String(child.id)}>{child.full_name || child.email}</option>)}
              </select>
            </label>
          )}
        </div>
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
        {status && <p role="status" className="mt-4 text-sm text-emerald-600">{status}</p>}
      </div>

      {(role === 'school_admin' || role === 'teacher') && (
        <form onSubmit={handleAssignmentSubmit} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <h2 className="text-base font-semibold text-brand-ink">{editingId ? 'Edit homework' : 'Assign homework'}</h2>
          {classes.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No classes are assigned to your account.</p>
          ) : (
            <>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Class
                  <select required value={form.classId} onChange={event => setForm({ ...form, classId: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
                    {classes.map(classItem => <option key={classItem.id} value={String(classItem.id)}>Grade {classItem.grade} · {classItem.name}</option>)}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Subject
                  <input maxLength={100} value={form.subject} onChange={event => setForm({ ...form, subject: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Title
                  <input required maxLength={200} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Due date
                  <input type="date" value={form.dueDate} onChange={event => setForm({ ...form, dueDate: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
                </label>
                <label className="text-sm font-medium text-slate-700 md:col-span-2">
                  Instructions
                  <textarea rows={3} maxLength={5000} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
                </label>
              </div>
              <div className="mt-4 flex justify-end gap-3">
                {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(current => ({ ...emptyForm, classId: current.classId })); }} className="rounded-full border border-slate-200 px-4 py-2 text-sm">Cancel</button>}
                <button type="submit" disabled={saving} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{saving ? 'Saving…' : editingId ? 'Save changes' : 'Assign homework'}</button>
              </div>
            </>
          )}
        </form>
      )}

      {role === 'parent' && children.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-100">No linked children were found.</p>
      ) : items.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-100">No homework has been assigned for this view.</p>
      ) : (
        <div className="space-y-4">
          {items.map(item => {
            const ownSubmission = item.submissions[0];
            return (
              <article key={item.id} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-brand-sky">{item.subject || 'Homework'} · {item.class_name}</p>
                    <h2 className="mt-1 text-lg font-semibold text-brand-ink">{item.title}</h2>
                    <p className="mt-1 text-sm text-slate-500">Due {formatDate(item.due_date)} · Assigned by {item.teacher_name}</p>
                  </div>
                  {(role === 'teacher' || role === 'school_admin') && (role === 'school_admin' || item.teacher_id === userId) && (
                    <div className="flex gap-3 text-sm">
                      <button type="button" onClick={() => startEditing(item)} className="text-brand-sky hover:underline">Edit</button>
                      <button type="button" onClick={() => void handleDelete(item)} className="text-red-600 hover:underline">Delete</button>
                    </div>
                  )}
                </div>
                {item.description && <p className="mt-4 whitespace-pre-wrap text-sm text-slate-700">{item.description}</p>}

                {role === 'student' && (
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <label className="block text-sm font-medium text-slate-700">
                      Your submission
                      <textarea rows={4} maxLength={10000} value={submissionDrafts[item.id] || ''} onChange={event => setSubmissionDrafts({ ...submissionDrafts, [item.id]: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" placeholder="Type your response here…" />
                    </label>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-slate-500">{ownSubmission?.submitted_at ? `Last submitted ${new Date(ownSubmission.submitted_at).toLocaleString()}` : 'Not submitted yet'}</p>
                      <button type="button" disabled={saving} onClick={() => void handleSubmission(item)} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{saving ? 'Submitting…' : ownSubmission ? 'Update submission' : 'Submit homework'}</button>
                    </div>
                    {ownSubmission?.grade && <p className="mt-3 text-sm font-medium text-brand-ink">Grade: {ownSubmission.grade}</p>}
                    {ownSubmission?.feedback && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">Teacher feedback: {ownSubmission.feedback}</p>}
                  </div>
                )}

                {role === 'parent' && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    {ownSubmission ? (
                      <>
                        <p className="text-sm font-medium text-slate-700">{selectedChild?.full_name || 'Student'} · {ownSubmission.submitted_at ? `Submitted ${new Date(ownSubmission.submitted_at).toLocaleString()}` : 'Not submitted'}</p>
                        {ownSubmission.content && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{ownSubmission.content}</p>}
                        {ownSubmission.grade && <p className="mt-2 text-sm font-medium text-brand-ink">Grade: {ownSubmission.grade}</p>}
                        {ownSubmission.feedback && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">Teacher feedback: {ownSubmission.feedback}</p>}
                      </>
                    ) : <p className="text-sm text-slate-500">No submission has been recorded for this homework.</p>}
                  </div>
                )}

                {(role === 'teacher' || role === 'school_admin') && (
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <h3 className="text-sm font-semibold text-slate-700">Submissions ({item.submissions.length})</h3>
                    {item.submissions.length === 0 ? <p className="mt-2 text-sm text-slate-500">No submissions yet.</p> : (
                      <div className="mt-3 space-y-4">
                        {item.submissions.map(submission => {
                          const draft = gradeDrafts[submission.id] || { grade: '', feedback: '' };
                          return (
                            <div key={submission.id} className="rounded-xl bg-slate-50 p-4">
                              <div className="flex flex-wrap justify-between gap-2">
                                <p className="text-sm font-medium text-brand-ink">{submission.student_name}</p>
                                <p className="text-xs text-slate-500">{submission.submitted_at ? new Date(submission.submitted_at).toLocaleString() : 'Not submitted'}</p>
                              </div>
                              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{submission.content || 'No written response.'}</p>
                              <div className="mt-3 grid gap-3 md:grid-cols-[180px_1fr_auto]">
                                <label className="text-xs font-medium text-slate-600">
                                  Grade
                                  <input maxLength={50} value={draft.grade} onChange={event => setGradeDrafts({ ...gradeDrafts, [submission.id]: { ...draft, grade: event.target.value } })} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
                                </label>
                                <label className="text-xs font-medium text-slate-600">
                                  Feedback
                                  <input maxLength={2000} value={draft.feedback} onChange={event => setGradeDrafts({ ...gradeDrafts, [submission.id]: { ...draft, feedback: event.target.value } })} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
                                </label>
                                <button type="button" disabled={saving} onClick={() => void handleGrade(item, submission.id)} className="self-end rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-brand-ink disabled:opacity-60">{saving ? 'Saving…' : 'Save review'}</button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {item.pending_students.length > 0 && (
                      <p className="mt-3 text-xs text-slate-500">
                        Not submitted ({item.pending_students.length}): {item.pending_students.map(student => student.name).join(', ')}
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
