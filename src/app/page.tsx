import Link from 'next/link';

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-24">
      <div className="rounded-3xl bg-white p-12 shadow-sm ring-1 ring-slate-100">
        <p className="text-sm font-medium text-brand-sky">Schoolwave</p>
        <h1 className="mt-2 text-5xl font-semibold tracking-tight text-brand-ink">
          One warm home for every classroom.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-600">
          Attendance, homework, report cards, fees, events and gallery — for admins,
          teachers, students and parents.
        </p>
        <Link href="/login" className="mt-8 inline-block rounded-full bg-brand-sky px-6 py-3 text-white shadow hover:bg-sky-600">
          Sign in
        </Link>
      </div>
    </main>
  );
}
