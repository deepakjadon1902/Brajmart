import { Activity, BarChart3, CircleHelp, Database, Gauge, SearchCheck } from 'lucide-react';

const sources = [
  {
    title: 'Google Analytics 4',
    icon: BarChart3,
    status: 'Tracking code present; reporting not connected',
    detail: 'Consent gated browser events and server verified-purchase measurement are implemented. No GA4 reporting API import or account verification is available here.',
  },
  {
    title: 'Google Search Console',
    icon: SearchCheck,
    status: 'Not connected',
    detail: 'No authorized Search Console connection or imported Search Analytics export is available. Indexing and query metrics remain unavailable.',
  },
  {
    title: 'Merchant Center',
    icon: Database,
    status: 'Owner review required',
    detail: 'Feed preparation and readiness documents exist. Product eligibility and account diagnostics need confirmation in Merchant Center.',
  },
  {
    title: 'Core Web Vitals',
    icon: Gauge,
    status: 'No field data source',
    detail: 'Local route audits can provide lab measurements. CrUX or Search Console field data has not been connected or imported.',
  },
];

const AdminGrowthDashboard = () => (
  <section className="space-y-6 text-slate-100">
    <header>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-400">SEO & measurement</p>
      <h1 className="mt-1 text-2xl font-bold text-white">Growth reporting readiness</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
        This page reports connection status only. It does not contain live analytics, imported reports, or estimated business metrics.
      </p>
    </header>

    <div className="grid gap-4 md:grid-cols-2">
      {sources.map(({ title, icon: Icon, status, detail }) => (
        <article key={title} className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-start gap-3">
            <span className="rounded-xl border border-slate-700 bg-slate-950 p-2 text-amber-400"><Icon size={20} /></span>
            <div className="min-w-0">
              <h2 className="font-semibold text-white">{title}</h2>
              <p className="mt-1 text-xs font-semibold text-amber-300">{status}</p>
              <p className="mt-3 text-sm leading-6 text-slate-400">{detail}</p>
            </div>
          </div>
        </article>
      ))}
    </div>

    <div className="grid gap-4 lg:grid-cols-2">
      <article className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center gap-2"><Activity size={18} className="text-amber-400" /><h2 className="font-semibold text-white">Data freshness</h2></div>
        <p className="mt-3 text-sm leading-6 text-slate-400">No connected-account data has been imported. Last import: none. Source, reporting period, and verification status will be shown when a validated import workflow is added.</p>
      </article>
      <article className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center gap-2"><CircleHelp size={18} className="text-amber-400" /><h2 className="font-semibold text-white">Commerce analytics</h2></div>
        <p className="mt-3 text-sm leading-6 text-slate-400">The existing Analytics page contains store order reporting. GA4 acquisition and funnel reports are not available until an account connection or verified export workflow is configured.</p>
      </article>
    </div>

    <p className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-xs leading-5 text-slate-500">
      Access is inherited from the existing authenticated admin route. No customer-level data is displayed on this page.
    </p>
  </section>
);

export default AdminGrowthDashboard;
