export function SubjectPageHeader({ title, description }) {
  return (
    <header className="tw-mb-7 tw-border-0 tw-border-b tw-border-solid tw-border-slate-200 tw-pb-6">
      <p className="tw-mb-2 tw-text-xs tw-font-bold tw-uppercase tw-tracking-widest tw-text-violet-700">
        Subject workspace
      </p>
      <h1 className="tw-mb-2 tw-text-3xl tw-font-bold tw-tracking-tight tw-text-slate-900 sm:tw-text-4xl">
        {title}
      </h1>
      <p className="tw-mb-0 tw-text-base tw-text-slate-500">{description}</p>
    </header>
  );
}

// Reuse Reports' existing card treatment without modifying that page.
export function SubjectStatCard({ label, value, description }) {
  return (
    <section className="card reports-card h-100">
      <div className="card-body">
        <h2 className="report-kpi-label">{label}</h2>
        <p className="report-kpi-value">{value}</p>
        <p className="tw-mb-0 tw-mt-2 tw-text-sm tw-text-slate-500">
          {description}
        </p>
      </div>
    </section>
  );
}
