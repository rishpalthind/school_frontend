'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  createEvent,
  deleteEvent,
  listEvents,
  updateEvent,
  type SchoolEvent,
  type SchoolEventPayload,
} from '@/lib/api';

const emptyForm = { title: '', description: '', eventDate: '', location: '' };

function toLocalDateTime(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function currentLocalDateTime() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function EventsPage() {
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [role, setRole] = useState('');
  const [userId, setUserId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  async function loadEvents() {
    try {
      setLoading(true);
      setError('');
      setEvents(await listEvents());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const user = storedUser ? JSON.parse(storedUser) : {};
    const roles: string[] = user.roles || [];
    setRole(roles.includes('school_admin') ? 'school_admin' : roles.includes('teacher') ? 'teacher' : '');
    setUserId(Number(user.id) || null);
    void loadEvents();
  }, []);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function canManage(event: SchoolEvent) {
    return role === 'school_admin' || (role === 'teacher' && event.created_by === userId);
  }

  function editEvent(event: SchoolEvent) {
    setEditingId(event.id);
    setForm({
      title: event.title,
      description: event.description || '',
      eventDate: toLocalDateTime(event.event_date),
      location: event.location || '',
    });
    setError('');
    setStatus('');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const payload: SchoolEventPayload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      eventDate: new Date(form.eventDate).toISOString(),
      location: form.location.trim() || null,
    };
    try {
      setSaving(true);
      setError('');
      setStatus('');
      if (editingId !== null) {
        await updateEvent(editingId, payload);
        setStatus('Event updated.');
      } else {
        await createEvent(payload);
        setStatus('Event created.');
      }
      resetForm();
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save event');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(event: SchoolEvent) {
    if (!window.confirm(`Delete "${event.title}"?`)) return;
    try {
      setError('');
      setStatus('');
      await deleteEvent(event.id);
      setStatus('Event deleted.');
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event');
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h1 className="text-xl font-semibold text-brand-ink">Events</h1>
        <p className="mt-1 text-sm text-slate-500">See upcoming school events and their details.</p>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {status && <p className="mt-4 text-sm text-emerald-600">{status}</p>}
      </div>

      {(role === 'school_admin' || role === 'teacher') && (
        <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <h2 className="text-base font-semibold text-brand-ink">{editingId !== null ? 'Edit event' : 'Add event'}</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Title
              <input required maxLength={200} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Date and time
              <input required min={currentLocalDateTime()} type="datetime-local" value={form.eventDate} onChange={event => setForm({ ...form, eventDate: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Location
              <input maxLength={200} value={form.location} onChange={event => setForm({ ...form, location: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">
              Description
              <textarea rows={3} maxLength={5000} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            {editingId !== null && <button type="button" onClick={resetForm} className="rounded-full border border-slate-200 px-4 py-2 text-sm">Cancel</button>}
            <button type="submit" disabled={saving} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
              {saving ? 'Saving…' : editingId !== null ? 'Save changes' : 'Add event'}
            </button>
          </div>
        </form>
      )}

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-base font-semibold text-brand-ink">Upcoming events</h2>
        {loading ? <p className="mt-4 text-sm text-slate-500">Loading events…</p> : events.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No upcoming events.</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {events.map(item => (
              <article key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-medium text-brand-ink">{item.title}</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {new Date(item.event_date).toLocaleString()}
                    {item.location ? ` · ${item.location}` : ''}
                  </p>
                  {item.description && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{item.description}</p>}
                </div>
                {canManage(item) && (
                  <div className="flex shrink-0 gap-3 text-sm">
                    <button onClick={() => editEvent(item)} className="text-brand-sky">Edit</button>
                    <button onClick={() => void handleDelete(item)} className="text-red-600">Delete</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
