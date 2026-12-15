'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  getAttendanceSummary,
  getMyAttendance,
  getStudentAttendance,
  listAttendanceClasses,
  listAttendanceForClass,
  listAttendanceStudents,
  listMyChildren,
  markAttendance,
  type AttendanceRecord,
  type AttendanceSummary,
  type AttendanceStatus,
  type AttendanceStudent,
  type ClassItem,
  type ParentChild,
} from '@/lib/api';

function getTodayString() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

function studentName(student: AttendanceStudent) {
  return student.full_name || student.email || 'Unnamed student';
}

export default function AttendancePage() {
  const [role, setRole] = useState('');
  const [adminSummary, setAdminSummary] = useState<AttendanceSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [showClassDetail, setShowClassDetail] = useState(false);
  const [children, setChildren] = useState<ParentChild[]>([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [students, setStudents] = useState<AttendanceStudent[]>([]);
  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([]);
  const [personalRecords, setPersonalRecords] = useState<Array<{ date: string; status: string }>>([]);
  const [statusMap, setStatusMap] = useState<Record<string, AttendanceStatus>>({});
  const [selectedDate, setSelectedDate] = useState(getTodayString());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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

    if (currentRole === 'school_admin' || currentRole === 'teacher') {
      void loadClasses();
    } else if (currentRole === 'student') {
      void loadStudentRecords();
    } else if (currentRole === 'parent') {
      void loadChildren();
    } else {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if ((role === 'school_admin' || role === 'teacher') && selectedClassId) {
      if (role === 'teacher' || showClassDetail) {
        void loadClassData(selectedClassId, selectedDate);
      }
    }
  }, [role, selectedClassId, selectedDate, showClassDetail]);

  useEffect(() => {
    if (role === 'school_admin') void loadAdminSummary(selectedDate);
  }, [role, selectedDate]);

  useEffect(() => {
    if (role === 'parent' && selectedChildId) {
      void loadParentRecords(selectedChildId);
    }
  }, [role, selectedChildId]);

  async function loadClasses() {
    try {
      setError('');
      const classList = await listAttendanceClasses();
      setClasses(classList);
      setSelectedClassId(current =>
        classList.some(classItem => String(classItem.id) === current)
          ? current
          : String(classList[0]?.id || ''),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assigned classes');
    } finally {
      setLoading(false);
    }
  }

  async function loadAdminSummary(date: string) {
    try {
      setSummaryLoading(true);
      setError('');
      setAdminSummary(null);
      setAdminSummary(await getAttendanceSummary(date));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attendance summary');
    } finally {
      setSummaryLoading(false);
    }
  }

  async function loadClassData(classId: string, date: string) {
    try {
      setLoading(true);
      setError('');
      const [roster, records] = await Promise.all([
        listAttendanceStudents(classId),
        listAttendanceForClass(classId, date),
      ]);
      setStudents(roster);
      setAttendanceList(records);
      const nextStatusMap: Record<string, AttendanceStatus> = {};
      roster.forEach(student => { nextStatusMap[String(student.id)] = 'absent'; });
      records.forEach(record => {
        if (record.student_id !== undefined) {
          nextStatusMap[String(record.student_id)] = record.status === 'present' ? 'present' : 'absent';
        }
      });
      setStatusMap(nextStatusMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load class attendance');
    } finally {
      setLoading(false);
    }
  }

  async function loadStudentRecords() {
    try {
      setLoading(true);
      setError('');
      setPersonalRecords(await getMyAttendance());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load your attendance');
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

  async function loadParentRecords(studentId: string) {
    try {
      setLoading(true);
      setError('');
      setPersonalRecords(await getStudentAttendance(studentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load child attendance');
    } finally {
      setLoading(false);
    }
  }

  function handleStatusChange(studentId: string, status: AttendanceStatus) {
    setStatusMap(current => ({ ...current, [studentId]: status }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selectedClassId || !students.length) {
      setError('Choose a class with enrolled students before saving attendance.');
      return;
    }
    if (selectedDate !== getTodayString()) {
      setError('Attendance can only be saved for the current day.');
      return;
    }
    try {
      setSaving(true);
      setError('');
      setSuccess('');
      await markAttendance({
        classId: selectedClassId,
        date: selectedDate,
        entries: students.map(student => ({
          studentId: String(student.id),
          status: statusMap[String(student.id)] || 'absent',
        })),
      });
      setSuccess('Attendance saved successfully.');
      await loadClassData(selectedClassId, selectedDate);
      if (role === 'school_admin') await loadAdminSummary(selectedDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  }

  const presentCount = useMemo(
    () => students.filter(student => statusMap[String(student.id)] === 'present').length,
    [students, statusMap],
  );
  const absentCount = students.length - presentCount;
  const isManager = role === 'school_admin' || role === 'teacher';

  if (role === 'school_admin' && !showClassDetail) {
    const pendingClasses = adminSummary?.classes.filter(classItem => classItem.status === 'pending') || [];
    return (
      <section className="mx-auto max-w-3xl space-y-3 pb-6">
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-base font-semibold text-brand-ink">Attendance today</h1>
            <input
              aria-label="Attendance date"
              type="date"
              value={selectedDate}
              max={getTodayString()}
              onChange={event => setSelectedDate(event.target.value)}
              className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
            />
          </div>
          <p className="mt-4 text-xs text-slate-500">
            {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </p>
          {summaryLoading && !adminSummary ? (
            <p className="mt-2 text-sm text-slate-500">Loading attendance…</p>
          ) : adminSummary ? (
            <>
              <p className="mt-2 text-lg font-semibold leading-tight text-brand-ink">
                {adminSummary.markedClasses} of {adminSummary.totalClasses} classes have taken attendance
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{
                    width: `${adminSummary.totalClasses
                      ? (adminSummary.markedClasses / adminSummary.totalClasses) * 100
                      : 0}%`,
                  }}
                />
              </div>
            </>
          ) : null}
          {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
        </div>

        {adminSummary && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <SummaryMetric
                label="Attendance rate"
                value={adminSummary.attendanceRate === null ? '—' : `${adminSummary.attendanceRate}%`}
                detail={adminSummary.attendanceRate === null ? 'Not marked yet' : `${adminSummary.markedClasses} classes recorded`}
                tone="green"
              />
              <SummaryMetric
                label="Attendance not taken"
                value={adminSummary.unmarkedClasses}
                detail={`${adminSummary.unmarkedClasses} classes`}
                tone="amber"
              />
            </div>

            {pendingClasses.length > 0 && (
              <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-brand-ink">Attendance not taken</h2>
                    <p className="text-xs text-slate-500">Follow up with the homeroom teacher</p>
                  </div>
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                    {pendingClasses.length}
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {pendingClasses.map(classItem => (
                    <button
                      key={classItem.id}
                      type="button"
                      onClick={() => {
                        setSelectedClassId(String(classItem.id));
                        setShowClassDetail(true);
                      }}
                      className="flex w-full items-center justify-between gap-3 py-3 text-left"
                    >
                      <span>
                        <span className="block text-sm font-semibold text-brand-ink">{classTitle(classItem)}</span>
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {classItem.homeroomTeacher || 'No homeroom teacher'} · {classItem.studentCount} students
                        </span>
                      </span>
                      <span aria-hidden="true" className="text-lg text-slate-400">›</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
              <h2 className="text-sm font-semibold text-brand-ink">Attendance by class</h2>
              <p className="text-xs text-slate-500">
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </p>
              <div className="mt-2 divide-y divide-slate-100">
                {adminSummary.classes.map(classItem => (
                  <button
                    key={classItem.id}
                    type="button"
                    onClick={() => {
                      setSelectedClassId(String(classItem.id));
                      setShowClassDetail(true);
                    }}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left"
                  >
                    <span>
                      <span className="block text-sm font-semibold text-brand-ink">{classTitle(classItem)}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {classItem.status === 'pending'
                          ? 'Not marked'
                          : `${classItem.present} present · ${classItem.absent} absent`}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                        classItem.status === 'marked'
                          ? 'bg-emerald-50 text-emerald-700'
                          : classItem.status === 'partial'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-500'
                      }`}>
                        {classItem.status === 'marked' ? `${classItem.attendanceRate}%` : classItem.status}
                      </span>
                      <span aria-hidden="true" className="text-lg text-slate-400">›</span>
                    </span>
                  </button>
                ))}
                {adminSummary.classes.length === 0 && (
                  <p className="py-6 text-center text-sm text-slate-500">No classes found.</p>
                )}
              </div>
            </section>
          </>
        )}
      </section>
    );
  }

  if (loading) return <p className="text-sm text-slate-500">Loading attendance…</p>;

  if (!isManager) {
    const selectedChild = children.find(child => String(child.id) === selectedChildId);
    return (
      <section className="space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-brand-ink">Attendance</h1>
              <p className="mt-1 text-sm text-slate-500">Attendance records are read-only.</p>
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
        ) : personalRecords.length === 0 ? (
          <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-100">No attendance records found.</p>
        ) : (
          <AttendanceHistory records={personalRecords} studentName={role === 'parent' ? selectedChild?.full_name || undefined : undefined} />
        )}
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-brand-ink">Attendance</h1>
            <p className="mt-1 text-sm text-slate-500">Mark your assigned class roster. Past dates are read-only.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {role === 'school_admin' && (
              <button
                type="button"
                onClick={() => setShowClassDetail(false)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600"
              >
                Back to attendance summary
              </button>
            )}
            <label className="text-sm font-medium text-slate-700">
              Date
              <input type="date" value={selectedDate} max={getTodayString()} onChange={event => setSelectedDate(event.target.value)} className="mt-1 block rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Class
              <select value={selectedClassId} onChange={event => setSelectedClassId(event.target.value)} className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2">
                {classes.map(classItem => <option key={classItem.id} value={String(classItem.id)}>Grade {classItem.grade} · {classItem.name}</option>)}
              </select>
            </label>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3 text-sm text-slate-600">
          <span className="rounded-full bg-slate-100 px-3 py-1">Students: {students.length}</span>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">Present: {presentCount}</span>
          <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-700">Absent: {absentCount}</span>
        </div>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {success && <p className="mt-4 text-sm text-emerald-600">{success}</p>}
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-brand-ink">Class roster</h2>
          {selectedDate === getTodayString() ? (
            <button type="submit" disabled={saving || loading || students.length === 0} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
              {saving ? 'Saving…' : 'Save attendance'}
            </button>
          ) : <p className="text-sm italic text-slate-500">Viewing past records — editing disabled</p>}
        </div>
        {classes.length === 0 ? <p className="mt-4 text-sm text-slate-500">No classes are assigned to your account.</p> : students.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No students are enrolled in this class.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {students.map(student => {
              const id = String(student.id);
              const currentStatus = statusMap[id] || 'absent';
              return (
                <div key={id} className="flex flex-col gap-3 rounded-xl border border-slate-100 p-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="font-medium text-brand-ink">{studentName(student)}</p>
                    <p className="text-sm text-slate-500">
                      {student.roll_number ? `Roll ${student.roll_number} · ` : ''}{student.section_name || 'No section'} · {student.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => handleStatusChange(id, 'present')} disabled={selectedDate !== getTodayString()} className={`rounded-full px-3 py-1.5 text-sm font-medium ${currentStatus === 'present' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700'} disabled:cursor-not-allowed disabled:opacity-60`}>Present</button>
                    <button type="button" onClick={() => handleStatusChange(id, 'absent')} disabled={selectedDate !== getTodayString()} className={`rounded-full px-3 py-1.5 text-sm font-medium ${currentStatus === 'absent' ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700'} disabled:cursor-not-allowed disabled:opacity-60`}>Absent</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {attendanceList.length > 0 && (
          <div className="mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            <p className="font-medium text-slate-700">Existing records for {selectedDate}</p>
            <ul className="mt-2 space-y-1">
              {attendanceList.map(record => <li key={record.id}>{record.full_name}: <span className="font-medium capitalize">{record.status}</span></li>)}
            </ul>
          </div>
        )}
      </form>
    </section>
  );
}

function AttendanceHistory({ records, studentName: name }: { records: Array<{ date: string; status: string }>; studentName?: string }) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
      <h2 className="text-base font-semibold text-brand-ink">{name ? `${name}’s attendance` : 'My attendance'}</h2>
      <div className="mt-4 divide-y divide-slate-100">
        {records.map((record, index) => (
          <div key={`${record.date}-${index}`} className="flex items-center justify-between py-3 text-sm">
            <span className="text-slate-600">{new Date(record.date).toLocaleDateString()}</span>
            <span className={`rounded-full px-3 py-1 text-xs capitalize ${record.status === 'present' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{record.status}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function classTitle(classItem: { grade: string; name: string }) {
  if (classItem.grade === '0') return classItem.name;
  return classItem.name.toLowerCase().includes('grade')
    ? classItem.name
    : `Grade ${classItem.grade} ${classItem.name}`;
}

function SummaryMetric({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string | number;
  detail: string;
  tone: 'green' | 'amber';
}) {
  const toneClass = tone === 'green' ? 'border-l-emerald-500' : 'border-l-amber-500';
  return (
    <section className={`rounded-2xl border-l-4 ${toneClass} bg-white p-3 shadow-sm ring-1 ring-slate-100`}>
      <p className="text-xl font-semibold text-brand-ink">{value}</p>
      <p className="mt-1 text-xs font-semibold text-brand-ink">{label}</p>
      <p className="mt-0.5 text-[11px] text-slate-500">{detail}</p>
    </section>
  );
}
