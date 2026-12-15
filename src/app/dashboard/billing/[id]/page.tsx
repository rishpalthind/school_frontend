'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { billDate, rupees, statusLabels, type BillDetail } from '@/lib/billing';

export default function BillPage({ params }: { params: { id: string } }) {
  const [bill, setBill] = useState<BillDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<BillDetail>(`/api/billing/invoices/${encodeURIComponent(params.id)}`).then(setBill).catch((err: Error) => setError(err.message));
  }, [params.id]);

  if (!bill) {
    return error
      ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>
      : <p className="py-8 text-center text-sm text-slate-600">Loading bill…</p>;
  }
  const row = 'flex justify-between gap-4 py-2';

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex justify-between text-sm print:hidden">
        <Link href="/dashboard/billing" className="text-sky-700 hover:underline">Back to billing</Link>
        <button onClick={() => window.print()} className="text-sky-700 hover:underline">Print or save as PDF</button>
      </div>
      <article className="rounded-2xl bg-white p-6 text-sm shadow-sm ring-1 ring-slate-100 print:p-0 print:shadow-none print:ring-0">
        <header className="flex flex-wrap justify-between gap-4">
          <div>
            <p className="text-lg font-semibold text-brand-ink">{bill.seller.name || 'Schoolwave'}</p>
            <p className="whitespace-pre-line text-slate-600">{bill.seller.details}</p>
          </div>
          <div className="text-right">
            <h1 className="font-semibold text-brand-ink">{bill.number}</h1>
            <p>Sent {billDate(bill.issuedOn)}</p>
            <p>Due {billDate(bill.dueOn)}</p>
            <p className="font-medium">{statusLabels[bill.status]}</p>
          </div>
        </header>
        <p className="mt-6">Bill to: <b>{bill.schoolName}</b></p>
        <p className="text-slate-600">{billDate(bill.periodStart)} to {billDate(bill.periodEnd)}</p>
        <dl className="mt-4 divide-y divide-slate-100 border-y border-slate-200">
          {bill.lines.map((line, index) => <div key={index} className={row}><dt>{line.label}</dt><dd>{rupees(line.amountMinor)}</dd></div>)}
          {bill.gstPercent > 0 && <div className={row}><dt>GST {bill.gstPercent}%</dt><dd>{rupees(bill.gstMinor)}</dd></div>}
          <div className={`${row} text-base font-semibold`}><dt>Total</dt><dd>{rupees(bill.totalMinor)}</dd></div>
        </dl>
        {bill.payments.map((payment, index) => (
          <p key={index} className="mt-3 text-slate-600">
            Received {rupees(payment.amountMinor)} on {billDate(payment.paidOn)}{payment.reference && `, reference ${payment.reference}`}
          </p>
        ))}
      </article>
      <details className="rounded-2xl bg-white p-5 text-sm shadow-sm ring-1 ring-slate-100 print:hidden">
        <summary className="cursor-pointer font-medium">Students counted ({bill.studentCount})</summary>
        <ul className="mt-3 columns-2 gap-6 sm:columns-3">
          {bill.students.map(student => <li key={student.id}>{student.fullName}</li>)}
        </ul>
      </details>
    </div>
  );
}
