import { api } from './api';

// The school's bills from the platform (not the fees students pay the school). Amounts are in paise.
export type Access = 'full' | 'restricted' | 'blocked';

export type Bill = {
  id: number; number: string; periodStart: string; periodEnd: string; issuedOn: string;
  dueOn: string; limitOn: string; blockOn: string; studentCount: number;
  lines: Array<{ label: string; amountMinor: number }>;
  subtotalMinor: number; gstPercent: number; gstMinor: number; totalMinor: number;
  status: 'due' | 'overdue' | 'paid' | 'cancelled';
};

export type BillDetail = Bill & {
  schoolName: string;
  seller: { name: string; details: string };
  students: Array<{ id: number; fullName: string }>;
  payments: Array<{ amountMinor: number; method: string; reference: string | null; paidOn: string }>;
};

export type Billing = { access: Access; invoices: Bill[] } & ({ enabled: false } | {
  enabled: true; trial: boolean; billingStartsOn: string; studentCount: number;
  priceMinor: number; minimumMinor: number; nextPriceMinor: number; nextPriceOn: string;
  onlinePayment: boolean; paymentInstructions: string;
});

export const rupees = (minor: number) =>
  (minor / 100).toLocaleString('en-IN', {
    style: 'currency', currency: 'INR', minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2,
  });

export const billDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const statusLabels = { due: 'Unpaid', overdue: 'Overdue', paid: 'Paid', cancelled: 'Cancelled' } as const;

type Order = {
  orderId: string; amount: number; currency: string; keyId: string; description: string;
  prefill: { name: string; email: string; contact: string };
};
type CheckoutResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayConstructor = new (options: Record<string, unknown>) => { open(): void };

function loadCheckout(): Promise<RazorpayConstructor> {
  const loaded = () => (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
  const existing = loaded();
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    const fail = () => { script.remove(); reject(new Error('Could not open the payment page. Check your connection and try again.')); };
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => { const checkout = loaded(); if (checkout) resolve(checkout); else fail(); };
    script.onerror = fail;
    document.body.appendChild(script);
  });
}

/** Opens Razorpay for a bill. Resolves to true once the server has confirmed the payment, false if closed. */
export async function payBill(bill: Bill): Promise<boolean> {
  const [Razorpay, order] = await Promise.all([
    loadCheckout(),
    api<Order>(`/api/billing/invoices/${bill.id}/pay`, { method: 'POST', body: '{}' }),
  ]);
  const result = await new Promise<CheckoutResult | null>(resolve => {
    new Razorpay({
      key: order.keyId, amount: order.amount, currency: order.currency, order_id: order.orderId,
      name: 'Schoolwave', description: order.description, prefill: order.prefill,
      handler: resolve,
      modal: { ondismiss: () => resolve(null) },
    }).open();
  });
  if (!result) return false;
  try {
    await api(`/api/billing/invoices/${bill.id}/verify`, {
      method: 'POST',
      body: JSON.stringify({
        orderId: result.razorpay_order_id, paymentId: result.razorpay_payment_id, signature: result.razorpay_signature,
      }),
    });
  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message : 'Could not confirm the payment'}. If money left your account, it is recorded automatically within a few minutes. Do not pay again before then.`);
  }
  return true;
}
