'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  api,
  createFeeStructure,
  deleteFeeStructure,
  generateInvoices,
  listChildrenFeeInvoices,
  listClasses,
  listFeeInvoices,
  listFeeStructures,
  listMyFeeInvoices,
  recordFeePayment,
  updateFeeStructure,
  type ClassItem,
  type FeeInvoice,
  type FeeStructure,
  type ParentFeeChild,
} from '@/lib/api';

const emptyStructureForm = {
  classId: '',
  term: '',
  amount: '',
  dueDate: '',
  description: '',
};

function formatAmount(value: string | number) {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(value);
}

function dateForInput(value?: string | null) {
  return value ? value.slice(0, 10) : '';
}

export default function FeesPage() {
  const [role, setRole] = useState('');
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [structures, setStructures] = useState<FeeStructure[]>([]);
  const [invoices, setInvoices] = useState<FeeInvoice[]>([]);
  const [feeSummary, setFeeSummary] = useState<{
    invoiceCount: number;
    unpaidInvoices: number;
    overdueInvoices: number;
    invoicedAmount: string;
    collectedAmount: string;
    outstandingAmount: string;
    overdueAmount: string;
  } | null>(null);
  const [children, setChildren] = useState<ParentFeeChild[]>([]);
  const [selectedChildId, setSelectedChildId] = useState('');
  const [structureForm, setStructureForm] = useState(emptyStructureForm);
  const [editingStructureId, setEditingStructureId] = useState<number | null>(null);
  const [paymentInvoice, setPaymentInvoice] = useState<FeeInvoice | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const roles: string[] = storedUser ? JSON.parse(storedUser).roles || [] : [];
    const currentRole = roles.includes('school_admin')
      ? 'school_admin'
      : roles.includes('parent')
        ? 'parent'
        : roles.includes('student')
          ? 'student'
          : '';
    setRole(currentRole);
    if (currentRole === 'school_admin') void loadAdminData();
    else if (currentRole === 'parent') void loadParentFees();
    else if (currentRole === 'student') void loadStudentFees();
    else setLoading(false);
  }, []);

  async function loadAdminData() {
    try {
      setLoading(true);
      setError('');
      const [classList, structureList, invoiceList, summary] = await Promise.all([
        listClasses(),
        listFeeStructures(),
        listFeeInvoices(),
        api<typeof feeSummary>('/api/fees/summary'),
      ]);
      setClasses(classList);
      setStructures(structureList);
      setInvoices(invoiceList);
      setFeeSummary(summary);
      setStructureForm(current => ({
        ...current,
        classId: current.classId || String(classList[0]?.id || ''),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load fee data');
    } finally {
      setLoading(false);
    }
  }

  async function loadStudentFees() {
    try {
      setLoading(true);
      setError('');
      setInvoices(await listMyFeeInvoices());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load your invoices');
    } finally {
      setLoading(false);
    }
  }

  async function loadParentFees() {
    try {
      setLoading(true);
      setError('');
      const childFees = await listChildrenFeeInvoices();
      setChildren(childFees);
      setSelectedChildId(current =>
        childFees.some(child => String(child.studentId) === current)
          ? current
          : String(childFees[0]?.studentId || ''),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load children’s invoices');
    } finally {
      setLoading(false);
    }
  }

  async function handleStructureSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      setSaving(true);
      setError('');
      setStatus('');
      const payload = {
        classId: structureForm.classId,
        term: structureForm.term.trim(),
        amount: Number(structureForm.amount),
        dueDate: structureForm.dueDate || null,
        description: structureForm.description.trim() || null,
      };
      if (editingStructureId !== null) {
        await updateFeeStructure(editingStructureId, payload);
        setStatus('Fee structure updated.');
      } else {
        await createFeeStructure(payload);
        setStatus('Fee structure created.');
      }
      setStructureForm({ ...emptyStructureForm, classId: structureForm.classId });
      setEditingStructureId(null);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save fee structure');
    } finally {
      setSaving(false);
    }
  }

  function editStructure(structure: FeeStructure) {
    setEditingStructureId(structure.id);
    setStructureForm({
      classId: String(structure.class_id),
      term: structure.term,
      amount: String(structure.amount),
      dueDate: dateForInput(structure.due_date),
      description: structure.description || '',
    });
    setError('');
    setStatus('');
  }

  async function handleStructureDelete(structure: FeeStructure) {
    if (!window.confirm(`Delete fee structure "${structure.term}"?`)) return;
    try {
      setError('');
      setStatus('');
      await deleteFeeStructure(structure.id);
      setStatus('Fee structure deleted.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete fee structure');
    }
  }

  async function handleGenerate(structure: FeeStructure) {
    if (!window.confirm(`Generate invoices for ${structure.term}? Already generated invoices will be left unchanged.`)) return;
    try {
      setError('');
      setStatus('');
      const result = await generateInvoices(structure.id);
      setStatus(`${result.generated} invoice${result.generated === 1 ? '' : 's'} generated.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate invoices');
    }
  }

  async function handlePaymentSubmit(event: FormEvent) {
    event.preventDefault();
    if (!paymentInvoice) return;
    try {
      setSaving(true);
      setError('');
      setStatus('');
      await recordFeePayment(paymentInvoice.id, {
        amount: Number(paymentAmount),
        providerRef: paymentReference.trim() || undefined,
      });
      setStatus('Payment recorded.');
      setPaymentInvoice(null);
      setPaymentAmount('');
      setPaymentReference('');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  }

  const selectedChild = children.find(child => String(child.studentId) === selectedChildId);
  const readOnlyInvoices = role === 'parent' ? selectedChild?.invoices || [] : invoices;
  const outstandingTotal = useMemo(
    () => readOnlyInvoices.reduce((total, invoice) => total + Number(invoice.balance || 0), 0),
    [readOnlyInvoices],
  );

  if (loading) return <p className="text-sm text-slate-500">Loading fee information…</p>;

  if (role === 'parent' || role === 'student') {
    return (
      <section className="space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-brand-ink">Fees</h1>
              <p className="mt-1 text-sm text-slate-500">View invoice balances and payment history. Fee records are read-only.</p>
            </div>
            {role === 'parent' && (
              <label className="text-sm font-medium text-slate-700">
                Child
                <select value={selectedChildId} onChange={event => setSelectedChildId(event.target.value)} className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2">
                  {children.map(child => <option key={child.studentId} value={String(child.studentId)}>{child.studentName}</option>)}
                </select>
              </label>
            )}
          </div>
          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
          {status && <p className="mt-4 text-sm text-emerald-600">{status}</p>}
          <p className="mt-4 text-sm text-slate-600">Outstanding balance: <span className="font-semibold text-brand-ink">{formatAmount(outstandingTotal)}</span></p>
        </div>
        {role === 'parent' && children.length === 0 ? (
          <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-100">No linked children were found.</p>
        ) : readOnlyInvoices.length === 0 ? (
          <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-100">No invoices found.</p>
        ) : (
          <InvoiceTable invoices={readOnlyInvoices} />
        )}
      </section>
    );
  }

  if (role !== 'school_admin') {
    return <p className="text-sm text-slate-600">Fee records are available to school admins, students, and parents.</p>;
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h1 className="text-xl font-semibold text-brand-ink">Fees</h1>
        <p className="mt-1 text-sm text-slate-500">Set class fee structures, generate invoices, and record payments.</p>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {status && <p className="mt-4 text-sm text-emerald-600">{status}</p>}
      </div>

      {feeSummary && (
        <div className="grid grid-cols-2 gap-3">
          <FeeMetric label="Collected" value={formatCurrency(feeSummary.collectedAmount)} detail={`${feeSummary.invoiceCount} invoices`} tone="green" />
          <FeeMetric label="Outstanding" value={formatCurrency(feeSummary.outstandingAmount)} detail={`${feeSummary.overdueInvoices} overdue invoices`} tone="red" />
        </div>
      )}

      <form onSubmit={handleStructureSubmit} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-base font-semibold text-brand-ink">{editingStructureId ? 'Edit fee structure' : 'Add fee structure'}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-sm font-medium text-slate-700">
            Class
            <select required value={structureForm.classId} onChange={event => setStructureForm({ ...structureForm, classId: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2">
              <option value="">Select a class</option>
              {classes.map(classItem => <option key={classItem.id} value={String(classItem.id)}>Grade {classItem.grade} · {classItem.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Term
            <input required maxLength={100} value={structureForm.term} onChange={event => setStructureForm({ ...structureForm, term: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Amount
            <input required min="0.01" step="0.01" type="number" value={structureForm.amount} onChange={event => setStructureForm({ ...structureForm, amount: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Due date
            <input type="date" value={structureForm.dueDate} onChange={event => setStructureForm({ ...structureForm, dueDate: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Description
            <input maxLength={500} value={structureForm.description} onChange={event => setStructureForm({ ...structureForm, description: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
          </label>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          {editingStructureId !== null && <button type="button" onClick={() => { setEditingStructureId(null); setStructureForm(emptyStructureForm); }} className="rounded-full border border-slate-200 px-4 py-2 text-sm">Cancel</button>}
          <button type="submit" disabled={saving || classes.length === 0} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
            {saving ? 'Saving…' : editingStructureId !== null ? 'Save changes' : 'Add structure'}
          </button>
        </div>
      </form>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-base font-semibold text-brand-ink">Fee structures</h2>
        {structures.length === 0 ? <p className="mt-4 text-sm text-slate-500">No fee structures have been created.</p> : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-slate-700">
                <tr>
                  <th className="px-4 py-3 font-semibold">Class</th>
                  <th className="px-4 py-3 font-semibold">Term</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Due</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {structures.map(structure => (
                  <tr key={structure.id}>
                    <td className="px-4 py-3 text-slate-600">{structure.classes ? `Grade ${structure.classes.grade} · ${structure.classes.name}` : structure.class_id}</td>
                    <td className="px-4 py-3 font-medium text-brand-ink">{structure.term}</td>
                    <td className="px-4 py-3 text-slate-600">{formatAmount(structure.amount)}</td>
                    <td className="px-4 py-3 text-slate-600">{dateForInput(structure.due_date) || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button onClick={() => void handleGenerate(structure)} className="mr-3 text-emerald-700">Generate invoices</button>
                      <button onClick={() => editStructure(structure)} className="mr-3 text-brand-sky">Edit</button>
                      <button onClick={() => void handleStructureDelete(structure)} className="text-red-600">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-base font-semibold text-brand-ink">Invoices</h2>
        {invoices.length === 0 ? <p className="mt-4 text-sm text-slate-500">No invoices have been generated.</p> : (
          <InvoiceTable
            invoices={invoices}
            onRecordPayment={invoice => {
              setPaymentInvoice(invoice);
              setPaymentAmount(String(invoice.balance));
              setPaymentReference('');
            }}
          />
        )}
      </section>

      {paymentInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form onSubmit={handlePaymentSubmit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-brand-ink">Record payment</h2>
                <p className="mt-1 text-sm text-slate-500">{paymentInvoice.student_name} · Balance {formatAmount(paymentInvoice.balance)}</p>
              </div>
              <button type="button" onClick={() => setPaymentInvoice(null)} className="text-sm text-slate-500">Close</button>
            </div>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Amount received
              <input required min="0.01" max={Number(paymentInvoice.balance)} step="0.01" type="number" value={paymentAmount} onChange={event => setPaymentAmount(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Receipt / reference (optional)
              <input maxLength={100} value={paymentReference} onChange={event => setPaymentReference(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <div className="mt-5 flex justify-end">
              <button type="submit" disabled={saving} className="rounded-full bg-brand-sky px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                {saving ? 'Recording…' : 'Record payment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

function InvoiceTable({ invoices, onRecordPayment }: { invoices: FeeInvoice[]; onRecordPayment?: (invoice: FeeInvoice) => void }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50 text-left text-slate-700">
          <tr>
            {onRecordPayment && <th className="px-4 py-3 font-semibold">Student</th>}
            <th className="px-4 py-3 font-semibold">Term</th>
            <th className="px-4 py-3 font-semibold">Amount</th>
            <th className="px-4 py-3 font-semibold">Paid</th>
            <th className="px-4 py-3 font-semibold">Balance</th>
            <th className="px-4 py-3 font-semibold">Status</th>
            <th className="px-4 py-3 font-semibold">Due</th>
            {onRecordPayment && <th className="px-4 py-3 text-right font-semibold">Action</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {invoices.map(invoice => (
            <tr key={invoice.id}>
              {onRecordPayment && <td className="px-4 py-3 font-medium text-brand-ink">{invoice.student_name}</td>}
              <td className="px-4 py-3 text-slate-600">{invoice.term || '—'}</td>
              <td className="px-4 py-3 text-slate-600">{formatAmount(invoice.amount)}</td>
              <td className="px-4 py-3 text-slate-600">{formatAmount(invoice.paid_amount)}</td>
              <td className="px-4 py-3 text-slate-600">{formatAmount(invoice.balance)}</td>
              <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-700">{invoice.status}</span></td>
              <td className="px-4 py-3 text-slate-600">{dateForInput(invoice.due_date) || '—'}</td>
              {onRecordPayment && (
                <td className="px-4 py-3 text-right">
                  {Number(invoice.balance) > 0 && <button onClick={() => onRecordPayment(invoice)} className="text-brand-sky">Record payment</button>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatCurrency(value: string | number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function FeeMetric({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  tone: 'green' | 'red';
}) {
  return (
    <section className={`rounded-2xl border-l-4 ${tone === 'green' ? 'border-l-emerald-500' : 'border-l-rose-500'} bg-white p-3 shadow-sm ring-1 ring-slate-100`}>
      <p className="text-lg font-semibold text-brand-ink">{value}</p>
      <p className="text-xs font-medium text-brand-ink">{label}</p>
      <p className="text-[11px] text-slate-500">{detail}</p>
    </section>
  );
}
