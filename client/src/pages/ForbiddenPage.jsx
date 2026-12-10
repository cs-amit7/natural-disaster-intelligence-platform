import { Link } from "react-router-dom";

export default function ForbiddenPage() {
  return (
    <section
      role="alert"
      className="mx-auto max-w-md rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm"
    >
      <p className="text-sm font-semibold uppercase tracking-wide text-red-700">403</p>
      <h1 className="mt-1 text-xl font-bold text-slate-900">Access denied</h1>
      <p className="mt-2 text-sm text-slate-600">
        You do not have permission to view this page.
      </p>
      <Link
        to="/"
        className="mt-5 inline-block rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
      >
        Back to map
      </Link>
    </section>
  );
}
