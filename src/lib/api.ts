const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

export async function api<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers || {}),
    },
  });

  const text = await res.text();
  let data: any = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    throw new Error((data && (data.error || data.message)) || res.statusText || 'Request failed');
  }

  return (data as T) ?? ({} as T);
}

export interface ClassItem {
  id: string | number;
  grade: string;
  name: string;
  academic_year?: string | null;
  sections?: Array<{ id: string | number; name: string }>;
  student_count?: number;
}

export interface ClassDetail extends ClassItem {
  student_count: number;
  sections: Array<{
    id: number;
    name: string;
    homeroom_teacher: { id: number; full_name: string } | null;
  }>;
  students: Array<{
    id: number;
    full_name: string;
    email: string;
    section_id: number | null;
    section_name: string | null;
    roll_number: string | null;
  }>;
  attendance: { date: string; present: number; absent: number; recorded: number };
  timetable: Array<{
    id: number;
    weekday: number;
    subject: string;
    start_minute: number;
    end_minute: number;
    teacher: string;
    section: string | null;
  }>;
  fee_structures: FeeStructure[];
}

export interface SubjectItem {
  id: string | number;
  name: string;
  code?: string | null;
}

export interface FeeStructure {
  id: number;
  class_id: number;
  term: string;
  amount: string | number;
  due_date?: string | null;
  description?: string | null;
  classes?: { grade: string; name: string };
}

export interface FeeInvoice {
  id: number;
  student_id: number;
  amount: string | number;
  paid_amount: string | number;
  balance: string | number;
  status: string;
  due_date?: string | null;
  student_name?: string;
  term?: string | null;
  fee_payments?: Array<{ id: number; amount: string | number; paid_at: string; provider?: string | null }>;
}

export interface ParentFeeChild {
  studentId: number;
  studentName: string;
  invoices: FeeInvoice[];
}

export interface Announcement {
  id: number;
  title: string;
  body?: string | null;
  audience: 'all' | 'teachers' | 'students' | 'parents';
  created_by?: number | null;
  created_at: string;
  author_name?: string | null;
}

export interface SchoolEvent {
  id: number;
  title: string;
  description?: string | null;
  event_date: string;
  location?: string | null;
  created_by?: number | null;
}

export interface AnnouncementPayload {
  title: string;
  body?: string | null;
  audience: Announcement['audience'];
}

export interface SchoolEventPayload {
  title: string;
  description?: string | null;
  eventDate: string;
  location?: string | null;
}

export interface ClassPayload {
  grade: string;
  name: string;
  academicYear?: string | null;
}

export interface TimetableEntry {
  id: number;
  class_id: number;
  section_id: number | null;
  teacher_id: number;
  subject: string;
  weekday: number;
  start_minute: number;
  end_minute: number;
  class_name: string;
  section_name: string | null;
  teacher_name: string;
}

export interface TimetableEntryPayload {
  classId: string | number;
  sectionId: string | number | null;
  teacherId: string | number;
  subject: string;
  weekday: number;
  startMinute: number;
  endMinute: number;
}

export interface User {
  id: string;
  email: string;
  fullName?: string | null;
  full_name?: string | null;
  role?: string;
  roles?: string[];
  phone?: string | null;
  deletedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  enrollments?: Array<Record<string, any>>;
  classId?: string | number | null;
  class_id?: string | number | null;
  classes?: ClassItem[];
  subjects?: string[];
  homerooms?: Array<{ section_id: number; class_id: number; grade: string; class_name: string }>;
}

export interface StudentDetail extends User {
  profile: {
    father_name: string | null;
    father_phone: string | null;
    mother_name: string | null;
    mother_phone: string | null;
    aadhaar_number: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
  };
  enrollments: Array<{
    id: number;
    class_id: number;
    section_id: number | null;
    class: { id: number; grade: string; name: string };
    section: { id: number; name: string } | null;
    roll_number: string | null;
    enrolled_at: string | null;
  }>;
  guardians: Array<{ id: number; full_name: string; phone: string | null; email: string; relation: string | null }>;
}

export interface StudentUser extends User {
  full_name?: string | null;
}

export interface ParentChild extends StudentUser {
  enrollments?: Array<{
    id: number;
    class_id: number;
    section_id: number | null;
    class: string;
    section: string | null;
    roll_number: string | null;
  }>;
}

export interface HomeworkSubmission {
  id: number;
  student_id: number;
  student_name: string;
  content: string | null;
  submitted_at: string | null;
  grade: string | null;
  feedback: string | null;
  graded_at: string | null;
}

export interface HomeworkItem {
  id: number;
  class_id: number;
  class_name: string;
  teacher_id: number;
  teacher_name: string;
  subject: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  created_at: string;
  submissions: HomeworkSubmission[];
  pending_students: Array<{ id: number; name: string }>;
}

export interface HomeworkPayload {
  classId: string | number;
  subject?: string | null;
  title: string;
  description?: string | null;
  dueDate?: string | null;
}

export type AttendanceStatus = 'present' | 'absent';

export interface AttendanceStudent {
  id: string | number;
  email: string;
  full_name: string;
  class_id: number;
  section_id: number | null;
  section_name: string | null;
  roll_number: string | null;
}

export interface AttendanceEntryPayload {
  studentId: string;
  status: AttendanceStatus;
}

export interface AttendancePayload {
  classId: string;
  date: string;
  entries: AttendanceEntryPayload[];
}

export interface AttendanceRecord {
  id?: string | number;
  student_id?: string | number;
  studentId?: string | number;
  status?: string;
  full_name?: string | null;
  fullName?: string | null;
  date?: string;
  class_id?: string | number;
  classId?: string | number;
}

export interface AttendanceClassSummary {
  id: number;
  grade: string;
  name: string;
  homeroomTeacher: string | null;
  studentCount: number;
  status: 'pending' | 'partial' | 'marked';
  present: number;
  absent: number;
  recorded: number;
  attendanceRate: number | null;
}

export interface AttendanceSummary {
  date: string;
  totalClasses: number;
  markedClasses: number;
  unmarkedClasses: number;
  attendanceRate: number | null;
  classes: AttendanceClassSummary[];
}

export interface Exam {
  id: number;
  name: string;
  exam_date?: string | null;
  term?: string | null;
}

export interface StudentResult {
  exam: string;
  exam_date?: string | null;
  term?: string | null;
  subject: string;
  marks: string | number;
  max_marks: string | number;
  feedback?: string | null;
}

export interface CreateUserPayload {
  email: string;
  password: string;
  fullName: string;
  role?: string;
  phone?: string;
  classId?: string;
  fatherName?: string;
  fatherPhone?: string;
  motherName?: string;
  motherPhone?: string;
  aadhaarNumber?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

export interface UpdateUserPayload {
  fullName?: string;
  phone?: string;
  password?: string;
  fatherName?: string;
  fatherPhone?: string;
  motherName?: string;
  motherPhone?: string;
  aadhaarNumber?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

export async function createUser(payload: CreateUserPayload) {
  return api<User>('/api/users', { method: 'POST', body: JSON.stringify(payload) });
}

export async function listUsers() {
  return api<User[]>('/api/users');
}

export async function listTeachers() {
  return api<User[]>('/api/users?role=teacher');
}

export async function listClasses() {
  return api<ClassItem[]>('/api/classes');
}

export async function getClassDetail(id: string | number, date?: string) {
  const query = date ? `?date=${encodeURIComponent(date)}` : '';
  return api<ClassDetail>(`/api/classes/${id}${query}`);
}

export async function getStudentDetail(id: string | number) {
  return api<StudentDetail>(`/api/users/${id}`);
}

export async function createClass(payload: ClassPayload) {
  return api<ClassItem>('/api/classes', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateClass(id: string | number, payload: ClassPayload) {
  return api<ClassItem>(`/api/classes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function deleteClass(id: string | number) {
  return api<void>(`/api/classes/${id}`, { method: 'DELETE' });
}

export async function createSection(classId: string | number, name: string) {
  return api(`/api/classes/${classId}/sections`, {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export async function deleteSection(id: string | number) {
  return api<void>(`/api/classes/sections/${id}`, { method: 'DELETE' });
}

export async function listSubjects() {
  return api<SubjectItem[]>('/api/subjects');
}

export async function createSubject(payload: Omit<SubjectItem, 'id'>) {
  return api<SubjectItem>('/api/subjects', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateSubject(id: string | number, payload: Omit<SubjectItem, 'id'>) {
  return api<SubjectItem>(`/api/subjects/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function deleteSubject(id: string | number) {
  return api<void>(`/api/subjects/${id}`, { method: 'DELETE' });
}

export async function listFeeStructures() {
  return api<FeeStructure[]>('/api/fees/structures');
}

export async function createFeeStructure(payload: {
  classId: string | number;
  term: string;
  amount: number;
  dueDate?: string | null;
  description?: string | null;
}) {
  return api<FeeStructure>('/api/fees/structures', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateFeeStructure(id: number, payload: Partial<{
  classId: string | number;
  term: string;
  amount: number;
  dueDate: string | null;
  description: string | null;
}>) {
  return api<FeeStructure>(`/api/fees/structures/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function deleteFeeStructure(id: number) {
  return api<void>(`/api/fees/structures/${id}`, { method: 'DELETE' });
}

export async function generateInvoices(structureId: number) {
  return api<{ generated: number }>(`/api/fees/structures/${structureId}/generate-invoices`, { method: 'POST' });
}

export async function listFeeInvoices() {
  return api<FeeInvoice[]>('/api/fees/invoices');
}

export async function listMyFeeInvoices() {
  return api<FeeInvoice[]>('/api/fees/invoices/my');
}

export async function listChildrenFeeInvoices() {
  return api<ParentFeeChild[]>('/api/fees/invoices/children');
}

export async function recordFeePayment(invoiceId: number, payload: {
  amount: number;
  providerRef?: string;
}) {
  return api(`/api/fees/invoices/${invoiceId}/payments`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function listAnnouncements() {
  return api<Announcement[]>('/api/announcements');
}

export async function createAnnouncement(payload: AnnouncementPayload) {
  return api<Announcement>('/api/announcements', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateAnnouncement(id: number, payload: AnnouncementPayload) {
  return api<Announcement>(`/api/announcements/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function deleteAnnouncement(id: number) {
  return api<void>(`/api/announcements/${id}`, { method: 'DELETE' });
}

export async function listEvents() {
  return api<SchoolEvent[]>('/api/events');
}

export async function createEvent(payload: SchoolEventPayload) {
  return api<SchoolEvent>('/api/events', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateEvent(id: number, payload: SchoolEventPayload) {
  return api<SchoolEvent>(`/api/events/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function deleteEvent(id: number) {
  return api<void>(`/api/events/${id}`, { method: 'DELETE' });
}

export async function listTimetable(classId?: string | number) {
  const query = classId ? `?classId=${encodeURIComponent(String(classId))}` : '';
  return api<TimetableEntry[]>(`/api/timetable${query}`);
}

export async function getTodayLessons(date: string) {
  return api<TimetableEntry[]>(`/api/timetable/today?date=${encodeURIComponent(date)}`);
}

export async function createTimetableEntry(payload: TimetableEntryPayload) {
  return api<TimetableEntry>('/api/timetable', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateTimetableEntry(id: number, payload: TimetableEntryPayload) {
  return api<TimetableEntry>(`/api/timetable/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteTimetableEntry(id: number) {
  return api<void>(`/api/timetable/${id}`, { method: 'DELETE' });
}

export async function getTeacherClasses(teacherId: string | number) {
  return api<ClassItem[]>(`/api/users/teachers/${teacherId}/classes`);
}

export async function assignTeacherClasses(teacherId: string | number, classIds: Array<string | number>) {
  return api<{ message: string; classIds: Array<string | number> }>(`/api/users/teachers/${teacherId}/classes`, {
    method: 'POST',
    body: JSON.stringify({ classIds }),
  });
}

export async function listStudentsWithEnrollments() {
  return api<StudentUser[]>('/api/users/students');
}

export async function listAttendanceForClass(classId: string, date: string) {
  return api<AttendanceRecord[]>(`/api/attendance/class/${classId}?date=${date}`);
}

export async function getAttendanceSummary(date: string) {
  return api<AttendanceSummary>(`/api/attendance/summary?date=${encodeURIComponent(date)}`);
}

export async function listAttendanceClasses() {
  return api<ClassItem[]>('/api/attendance/classes');
}

export async function listAttendanceStudents(classId: string | number) {
  return api<AttendanceStudent[]>(`/api/attendance/class/${classId}/students`);
}

export async function markAttendance(payload: AttendancePayload) {
  return api<AttendanceRecord[]>('/api/attendance', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getMyAttendance() {
  return api<Array<{ date: string; status: string }>>('/api/attendance/student/me');
}

export async function getStudentAttendance(studentId: string | number) {
  return api<Array<{ date: string; status: string }>>(`/api/attendance/student/${studentId}`);
}

export async function listMyChildren() {
  return api<ParentChild[]>('/api/users/children');
}

export async function listHomework(studentId?: string | number) {
  const query = studentId ? `?studentId=${encodeURIComponent(String(studentId))}` : '';
  return api<HomeworkItem[]>(`/api/homework${query}`);
}

export async function createHomework(payload: HomeworkPayload) {
  return api<HomeworkItem>('/api/homework', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateHomework(id: number, payload: Partial<HomeworkPayload>) {
  return api<HomeworkItem>(`/api/homework/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function deleteHomework(id: number) {
  return api<void>(`/api/homework/${id}`, { method: 'DELETE' });
}

export async function submitHomework(id: number, content: string) {
  return api<HomeworkSubmission>(`/api/homework/${id}/submit`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export async function gradeHomeworkSubmission(id: number, payload: { grade: string; feedback: string }) {
  return api<HomeworkSubmission>(`/api/homework/submissions/${id}/grade`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function listExams() {
  return api<Exam[]>('/api/report-cards/exams');
}

export async function createExam(payload: { name: string; examDate?: string | null; term?: string | null }) {
  return api<Exam>('/api/report-cards/exams', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateExam(id: number, payload: { name: string; examDate?: string | null; term?: string | null }) {
  return api<Exam>(`/api/report-cards/exams/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function deleteExam(id: number) {
  return api<void>(`/api/report-cards/exams/${id}`, { method: 'DELETE' });
}

export async function enterStudentMark(payload: {
  classId: string | number;
  studentId: string | number;
  examId: string | number;
  subject: string;
  marks: number;
  maxMarks: number;
  feedback?: string;
}) {
  return api<StudentResult>('/api/report-cards/marks', { method: 'POST', body: JSON.stringify(payload) });
}

export async function getMyResults() {
  return api<StudentResult[]>('/api/report-cards/student/me');
}

export async function getStudentResults(studentId: string | number) {
  return api<StudentResult[]>(`/api/report-cards/student/${studentId}`);
}

export async function updateUser(id: string, payload: UpdateUserPayload) {
  return api<User>(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
}

export async function deleteUser(id: string) {
  return api<void>(`/api/users/${id}`, { method: 'DELETE' });
}
