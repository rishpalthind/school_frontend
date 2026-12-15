'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  updateAnnouncement,
  type Announcement,
  type AnnouncementPayload,
} from '@/lib/api';

const emptyForm = { title: '', body: '', audience: 'all' as Announcement['audience'] };

export default function NoticesPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [role, setRole] = useState('');
  const [userId, setUserId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  async function loadNotices() {
    try {
      setLoading(true);
      setError('');
      setAnnouncements(await listAnnouncements());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notices');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const user = storedUser ? JSON.parse(storedUser) : {};
    const roles: string[] = user.roles || [];
    const currentRole = roles.includes('school_admin') ? 'school_admin' : roles.includes('teacher') ? 'teacher' : '';
    setRole(currentRole);
    setForm({ ...emptyForm, audience: currentRole === 'teacher' ? 'students' : 'all' });
    setUserId(Number(user.id) || null);
    void loadNotices();
  }, []);

  function resetForm() {
    setForm({ ...emptyForm, audience: role === 'teacher' ? 'students' : 'all' });
    setEditingId(null);
  }

  function canManage(notice: Announcement) {
    return role === 'school_admin' || (role === 'teacher' && notice.created_by === userId);
  }

  function editNotice(notice: Announcement) {
    setEditingId(notice.id);
    setForm({
      title: notice.title,
      body: notice.body || '',
      audience: notice.audience,
    });
    setError('');
    setStatus('');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const payload: AnnouncementPayload = {
      title: form.title.trim(),
      body: form.body.trim() || null,
      audience: form.audience,
    };
    try {
      setSaving(true);
      setError('');
      setStatus('');
      if (editingId !== null) {
        await updateAnnouncement(editingId, payload);
        setStatus('Notice updated.');
      } else {
        await createAnnouncement(payload);
        setStatus('Notice posted.');
      }
      resetForm();
      await loadNotices();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save notice');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(notice: Announcement) {
    if (!window.confirm(`Delete "${notice.title}"?`)) return;
    try {
      setError('');
      setStatus('');
      await deleteAnnouncement(notice.id);
      setStatus('Notice deleted.');
      await loadNotices();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete notice');
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h1 className="text-xl font-semibold text-brand-ink">Notices</h1>
        <p className="mt-1 text-sm text-slate-500">School notices are shown to their selected audience.</p>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {status && <p className="mt-4 text-sm text-emerald-600">{status}</p>}
      </div>

      {(role === 'school_admin' || role === 'teacher') && (
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <h2 className="text-base font-semibold text-brand-ink">{editingId !== null ? 'Edit notice' : 'Post a notice'}</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Title
              <input required maxLength={200} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Audience
              <select value={form.audience} onChange={event => setForm({ ...form, audience: event.target.value as Announcement['audience'] })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
                {role === 'school_admin' && <option value="all">Everyone</option>}
                {role === 'school_admin' && <option value="teachers">Teachers</option>}
                <option value="students">Students</option>
                <option value="parents">Parents</option>
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Message
              <textarea maxLength={5000} rows={4} value={form.body} onChange={event => setForm({ ...form, body: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            {editingId !== null && <button type="button" onClick={resetForm} className="rounded-full border border-slate-200 px-4 py-2 text-sm">Cancel</button>}
            <button type="submit" disabled={saving} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
              {saving ? 'Saving…' : editingId !== null ? 'Save changes' : 'Post notice'}
            </button>
          </div>
        </form>
      )}

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-base font-semibold text-brand-ink">Recent notices</h2>
        {loading ? <p className="mt-4 text-sm text-slate-500">Loading notices…</p> : announcements.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No notices to display.</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {announcements.map(notice => (
              <article key={notice.id} className="py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-medium text-brand-ink">{notice.title}</h3>
                    <p className="mt-1 text-xs capitalize text-slate-500">
                      {notice.audience} · {notice.author_name || 'School'} · {new Date(notice.created_at).toLocaleString()}
                    </p>
                  </div>
                  {canManage(notice) && (
                    <div className="flex gap-3 text-sm">
                      <button onClick={() => editNotice(notice)} className="text-brand-sky">Edit</button>
                      <button onClick={() => void handleDelete(notice)} className="text-red-600">Delete</button>
                    </div>
                  )}
                </div>
                {notice.body && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">{notice.body}</p>}
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
