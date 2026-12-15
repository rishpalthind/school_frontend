'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { billDate, payBill, rupees, statusLabels, type Bill, type Billing } from '@/lib/billing';

const card = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100';

export default function BillingPage() {
  const [data, setData] = useState<Billing | null>(null);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState<number | null>(null);

  useEffect(() => {
    api<Billing>('/api/billing').then(setData).catch((err: Error) => setError(err.message));
  }, []);

  async function pay(bill: Bill) {
    setPaying(bill.id); setError('');
    try {
      // Reload the whole page: paying can unlock the rest of the dashboard.
      if (await payBill(bill)) { window.location.reload(); return; }
    } catch (err) { setError(err instanceof Error ? err.message : 'Payment failed'); }
    setPaying(null);
  }

  const alert = error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>;
  if (!data) return alert || <p className="py-8 text-center text-sm text-slate-600">Loading billing…</p>;
  const unpaid = data.invoices.filter(bill => bill.status === 'due' || bill.status === 'overdue');

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-lg font-semibold text-brand-ink">Billing</h1>
      {data.access !== 'full' && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
          {data.access === 'blocked'
            ? 'Your school is blocked because a bill is unpaid. Teachers, parents and students cannot use the app. Everything opens again as soon as you pay.'
            : `A bill is overdue, so only this page is open to you. Teachers, parents and students are not affected until ${billDate(unpaid.map(bill => bill.blockOn).sort()[0])}.`}
        </p>
      )}
      {alert}

      {data.enabled ? (
        <section className={card}>
          {data.trial && <p className="mb-2 text-sm font-medium text-emerald-700">Free trial. Billing starts on {billDate(data.billingStartsOn)}.</p>}
          <p className="text-sm text-slate-600">Students now</p>
          <p className="text-2xl font-semibold text-brand-ink">{data.studentCount} × {rupees(data.priceMinor)} a month</p>
          <p className="mt-2 text-sm text-slate-600">
            {data.minimumMinor > 0 && `The minimum bill is ${rupees(data.minimumMinor)} a month. `}
            {data.nextPriceMinor !== data.priceMinor && `The price per student changes to ${rupees(data.nextPriceMinor)} from ${billDate(data.nextPriceOn)}.`}
          </p>
          <p className="mt-2 text-sm text-slate-600">
            Next month’s bill uses the number of students on the 25th. We count again on the 15th and add or take off the difference on the next bill.
          </p>
        </section>
      ) : <p className={`${card} text-sm text-slate-600`}>Billing is not turned on for your school.</p>}

      {data.enabled && unpaid.length > 0 && !data.onlinePayment && (
        <section className={card}>
          <h2 className="font-semibold text-brand-ink">How to pay</h2>
          <p className="mt-2 whitespace-pre-line text-sm">{data.paymentInstructions || 'Online payment is not available yet. Please contact us to pay.'}</p>
        </section>
      )}

      <section className={card}>
        <h2 className="font-semibold text-brand-ink">Bills</h2>
        {data.invoices.length === 0 && <p className="mt-2 text-sm text-slate-600">No bills yet.</p>}
        <ul className="divide-y divide-slate-100">
          {data.invoices.map(bill => (
            <li key={bill.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
              <div>
                <p className="font-medium text-brand-ink">
                  {rupees(bill.totalMinor)} · <span className={bill.status === 'overdue' ? 'text-red-700' : bill.status === 'paid' ? 'text-emerald-700' : 'text-slate-600'}>{statusLabels[bill.status]}</span>
                </p>
                <p className="text-slate-600">{billDate(bill.periodStart)} to {billDate(bill.periodEnd)} · due {billDate(bill.dueOn)}</p>
                <Link href={`/dashboard/billing/${bill.id}`} className="text-sky-700 hover:underline">{bill.number}: view or print</Link>
              </div>
              {data.enabled && data.onlinePayment && unpaid.includes(bill) && (
                <button onClick={() => void pay(bill)} disabled={paying !== null}
                  className="rounded-full bg-sky-700 px-5 py-2.5 font-medium text-white hover:bg-sky-800 disabled:opacity-60">
                  {paying === bill.id ? 'Please wait…' : `Pay ${rupees(bill.totalMinor)}`}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
