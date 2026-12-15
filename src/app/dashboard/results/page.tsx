'use client';

import { Fragment, useEffect, useState, type FormEvent } from 'react';
import {
  createExam,
  deleteExam,
  enterStudentMark,
  getMyResults,
  getStudentResults,
  listAttendanceClasses,
  listAttendanceStudents,
  listExams,
  listMyChildren,
  listSubjects,
  type AttendanceStudent,
  type ClassItem,
  type Exam,
  type ParentChild,
  type StudentResult,
  type SubjectItem,
} from '@/lib/api';

const emptyExam = { name: '', examDate: '', term: '' };
const emptyMark = { studentId: '', examId: '', subject: '', marks: '', maxMarks: '100', feedback: '' };

function showMarks(value: string | number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toLocaleString(undefined, { maximumFractionDigits: 2 }) : String(value);
}

export default function ResultsPage() {
  const [role, setRole] = useState('');
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [students, setStudents] = useState<AttendanceStudent[]>([]);
  const [children, setChildren] = useState<ParentChild[]>([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [results, setResults] = useState<StudentResult[]>([]);
  const [examForm, setExamForm] = useState(emptyExam);
  const [markForm, setMarkForm] = useState(emptyMark);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const user = storedUser ? JSON.parse(storedUser) : {};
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
    if (currentRole === 'school_admin') void loadAdminData();
    else if (currentRole === 'teacher') void loadTeacherData();
    else if (currentRole === 'student') void loadOwnResults();
    else if (currentRole === 'parent') void loadChildren();
    else setLoading(false);
  }, []);

  useEffect(() => {
    if (role === 'teacher' && selectedClassId) {
      void loadStudents(selectedClassId);
    }
  }, [role, selectedClassId]);

  useEffect(() => {
    if (role === 'parent' && selectedChildId) {
      void loadChildResults(selectedChildId);
    }
  }, [role, selectedChildId]);

  async function loadAdminData() {
    try {
      setLoading(true);
      setError('');
      setExams(await listExams());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load exams');
    } finally {
      setLoading(false);
    }
  }

  async function loadTeacherData() {
    try {
      setLoading(true);
      setError('');
      const [classList, examList, subjectList] = await Promise.all([
        listAttendanceClasses(),
        listExams(),
        listSubjects(),
      ]);
      setClasses(classList);
      setExams(examList);
      setSubjects(subjectList);
      setSelectedClassId(current =>
        classList.some(classItem => String(classItem.id) === current)
          ? current
          : String(classList[0]?.id || ''),
      );
      setMarkForm(current => ({
        ...current,
        examId: current.examId || String(examList[0]?.id || ''),
        subject: current.subject || subjectList[0]?.name || '',
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load mark-entry data');
    } finally {
      setLoading(false);
    }
  }

  async function loadStudents(classId: string) {
    try {
      setError('');
      setStudents(await listAttendanceStudents(classId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load class students');
    }
  }

  async function loadOwnResults() {
    try {
      setLoading(true);
      setError('');
      setResults(await getMyResults());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load your results');
    } finally {
      setLoading(false);
    }
  }

  async function loadChildren() {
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
    } finally {
      setLoading(false);
    }
  }

  async function loadChildResults(studentId: string) {
    try {
      setLoading(true);
      setError('');
      setResults(await getStudentResults(studentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load child results');
    } finally {
      setLoading(false);
    }
  }

  async function handleExamSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      setSaving(true);
      setError('');
      setStatus('');
      await createExam({
        name: examForm.name.trim(),
        examDate: examForm.examDate || null,
        term: examForm.term.trim() || null,
      });
      setExamForm(emptyExam);
      setStatus('Exam created.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create exam');
    } finally {
      setSaving(false);
    }
  }

  async function handleExamDelete(exam: Exam) {
    if (!window.confirm(`Delete "${exam.name}"? Exams with entered marks cannot be deleted.`)) return;
    try {
      setError('');
      setStatus('');
      await deleteExam(exam.id);
      setStatus('Exam deleted.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete exam');
    }
  }

  async function handleMarkSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      setSaving(true);
      setError('');
      setStatus('');
      await enterStudentMark({
        classId: selectedClassId,
        studentId: markForm.studentId,
        examId: markForm.examId,
        subject: markForm.subject,
        marks: Number(markForm.marks),
        maxMarks: Number(markForm.maxMarks),
        feedback: markForm.feedback.trim() || undefined,
      });
      setStatus('Marks saved.');
      setMarkForm(current => ({ ...current, marks: '', feedback: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save marks');
    } finally {
      setSaving(false);
    }
  }

  const selectedChild = children.find(child => String(child.id) === selectedChildId);

  if (loading) return <p className="text-sm text-slate-500">Loading results…</p>;

  if (role === 'student' || role === 'parent') {
    return (
      <section className="space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-brand-ink">Results and marks</h1>
              <p className="mt-1 text-sm text-slate-500">Marks are read-only.</p>
            </div>
            {role === 'parent' && (
              <label className="text-sm font-medium text-slate-700">
                Child
                <select value={selectedChildId} onChange={event => setSelectedChildId(event.target.value)} className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2">
                  {children.map(child => <option key={child.id} value={String(child.id)}>{child.full_name || child.email}</option>)}
                </select>
              </label>
            )}
          </div>
          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        </div>
        {role === 'parent' && children.length === 0 ? (
          <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-100">No linked children were found.</p>
        ) : results.length === 0 ? (
          <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-100">No marks have been entered yet.</p>
        ) : <ResultsTable results={results} studentName={role === 'parent' ? selectedChild?.full_name || undefined : undefined} />}
      </section>
    );
  }

  if (role === 'school_admin') {
    return (
      <section className="space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <h1 className="text-xl font-semibold text-brand-ink">Exams and results</h1>
          <p className="mt-1 text-sm text-slate-500">Create exams so teachers can enter student marks.</p>
          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
          {status && <p className="mt-4 text-sm text-emerald-600">{status}</p>}
        </div>
        <form onSubmit={handleExamSubmit} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <h2 className="text-base font-semibold text-brand-ink">Add exam</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <label className="text-sm font-medium text-slate-700">
              Exam name
              <input required maxLength={100} value={examForm.name} onChange={event => setExamForm({ ...examForm, name: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Term
              <input maxLength={100} value={examForm.term} onChange={event => setExamForm({ ...examForm, term: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Exam date
              <input type="date" value={examForm.examDate} onChange={event => setExamForm({ ...examForm, examDate: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
          </div>
          <div className="mt-4 flex justify-end">
            <button type="submit" disabled={saving} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{saving ? 'Saving…' : 'Create exam'}</button>
          </div>
        </form>
        <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <h2 className="text-base font-semibold text-brand-ink">Available exams</h2>
          {exams.length === 0 ? <p className="mt-4 text-sm text-slate-500">No exams have been created.</p> : (
            <div className="mt-3 divide-y divide-slate-100">
              {exams.map(exam => (
                <div key={exam.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-brand-ink">{exam.name}</p>
                    <p className="text-sm text-slate-500">{exam.term || 'No term'} · {exam.exam_date ? new Date(exam.exam_date).toLocaleDateString() : 'No date'}</p>
                  </div>
                  <button onClick={() => void handleExamDelete(exam)} className="text-sm text-red-600">Delete</button>
                </div>
              ))}
            </div>
          )}
        </section>
      </section>
    );
  }

  if (role !== 'teacher') {
    return <p className="text-sm text-slate-600">Results are available to school admins, teachers, students, and parents.</p>;
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h1 className="text-xl font-semibold text-brand-ink">Enter marks</h1>
        <p className="mt-1 text-sm text-slate-500">Enter marks for students in classes assigned to you.</p>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {status && <p className="mt-4 text-sm text-emerald-600">{status}</p>}
      </div>
      {classes.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-100">No classes are assigned to your account.</p>
      ) : exams.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-100">An admin needs to create an exam before marks can be entered.</p>
      ) : students.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-100">No students are enrolled in this class.</p>
      ) : subjects.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-100">An admin needs to add subjects before marks can be entered.</p>
      ) : (
        <form onSubmit={handleMarkSubmit} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm font-medium text-slate-700">
              Class
              <select value={selectedClassId} onChange={event => setSelectedClassId(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
                {classes.map(classItem => <option key={classItem.id} value={String(classItem.id)}>Grade {classItem.grade} · {classItem.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Student
              <select required value={markForm.studentId} onChange={event => setMarkForm({ ...markForm, studentId: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
                <option value="">Select a student</option>
                {students.map(student => <option key={student.id} value={String(student.id)}>{student.full_name}{student.roll_number ? ` · ${student.roll_number}` : ''}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Exam
              <select required value={markForm.examId} onChange={event => setMarkForm({ ...markForm, examId: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
                {exams.map(exam => <option key={exam.id} value={String(exam.id)}>{exam.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Subject
              <select required value={markForm.subject} onChange={event => setMarkForm({ ...markForm, subject: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
                {subjects.map(subject => <option key={subject.id} value={subject.name}>{subject.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Marks
              <input required min="0" step="0.01" type="number" value={markForm.marks} onChange={event => setMarkForm({ ...markForm, marks: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Maximum marks
              <input required min="0.01" step="0.01" type="number" value={markForm.maxMarks} onChange={event => setMarkForm({ ...markForm, maxMarks: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2 lg:col-span-3">
              Feedback (optional)
              <textarea maxLength={1000} rows={2} value={markForm.feedback} onChange={event => setMarkForm({ ...markForm, feedback: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
          </div>
          <div className="mt-4 flex justify-end">
            <button type="submit" disabled={saving} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{saving ? 'Saving…' : 'Save marks'}</button>
          </div>
        </form>
      )}
    </section>
  );
}

function ResultsTable({ results, studentName }: { results: StudentResult[]; studentName?: string }) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
      <h2 className="text-base font-semibold text-brand-ink">{studentName ? `${studentName}’s results` : 'My results'}</h2>
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-slate-700">
            <tr>
              <th className="px-4 py-3 font-semibold">Exam</th>
              <th className="px-4 py-3 font-semibold">Term</th>
              <th className="px-4 py-3 font-semibold">Subject</th>
              <th className="px-4 py-3 font-semibold">Marks</th>
              <th className="px-4 py-3 font-semibold">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {results.map((result, index) => (
              <Fragment key={`${result.exam}-${result.subject}-${index}`}>
                <tr>
                  <td className="px-4 py-3 font-medium text-brand-ink">{result.exam}</td>
                  <td className="px-4 py-3 text-slate-600">{result.term || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{result.subject}</td>
                  <td className="px-4 py-3 text-slate-600">{showMarks(result.marks)} / {showMarks(result.max_marks)}</td>
                  <td className="px-4 py-3 text-slate-600">{result.exam_date ? new Date(result.exam_date).toLocaleDateString() : '—'}</td>
                </tr>
                {result.feedback && (
                  <tr>
                    <td colSpan={5} className="px-4 pb-3 pt-0 text-sm text-slate-500">Feedback: {result.feedback}</td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
