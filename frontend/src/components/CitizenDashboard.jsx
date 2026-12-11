import { useCallback, useEffect, useState } from 'react'
import { getPublicServices, getVerifiedOrganisations } from '../services/citizenApi.js'

const shortcuts = [
  { key: 'organisations', icon: '⌕', title: 'Find an organisation', text: 'Browse verified support partners and community organisations.', action: 'Browse organisations' },
  { key: 'services', icon: '♡', title: 'Explore support', text: 'See active services offered by verified organisations.', action: 'Browse services' },
]

function CitizenDashboard({ user, onSignOut }) {
  const [catalogue, setCatalogue] = useState({ organisations: [], services: [] })
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState({})
  const [activeView, setActiveView] = useState('organisations')
  const email = user?.email || 'Citizen account'

  const loadCatalogue = useCallback(async () => {
    const results = await Promise.allSettled([
      getVerifiedOrganisations(),
      getPublicServices(),
    ])
    const [organisations, services] = results
    setCatalogue({
      organisations: organisations.status === 'fulfilled' ? organisations.value : [],
      services: services.status === 'fulfilled' ? services.value : [],
    })
    setErrors({
      ...(organisations.status === 'rejected' ? { organisations: organisations.reason.message } : {}),
      ...(services.status === 'rejected' ? { services: services.reason.message } : {}),
    })
    setLoading(false)
  }, [])

  useEffect(() => { loadCatalogue() }, [loadCatalogue])
  const retryCatalogue = () => {
    setLoading(true)
    setErrors({})
    loadCatalogue()
  }

  return <main className="min-h-screen bg-[#f7f9fc] text-slate-900">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-orange-100 to-green-100 font-serif font-black text-navy">S</span>
          <div><p className="text-xs font-extrabold uppercase tracking-[.16em] text-green-700">Sahai India</p><h1 className="text-sm font-bold text-navy sm:text-base">Citizen dashboard</h1></div>
        </div>
        <button onClick={onSignOut} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-navy transition hover:bg-slate-50 sm:px-4">Sign out</button>
      </div>
    </header>

    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <section className="relative overflow-hidden rounded-3xl bg-[#071d43] p-6 text-white shadow-lg sm:p-10">
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full border-[36px] border-white/[.06]" />
        <div className="relative max-w-2xl">
          <p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-300">Your Sahai India account</p>
          <h2 className="mt-3 font-serif text-3xl font-bold sm:text-4xl">Welcome back</h2>
          <p className="mt-3 break-all text-blue-100">Signed in as <strong className="text-white">{email}</strong></p>
          <p className="mt-5 max-w-xl text-sm leading-6 text-blue-100">Find trusted organisations and discover useful support and services for your community.</p>
        </div>
      </section>

      <section className="mt-8" aria-labelledby="quick-actions-title">
        <div className="mb-4"><p className="text-xs font-extrabold uppercase tracking-[.18em] text-orange-700">Get started</p><h2 id="quick-actions-title" className="mt-1 font-serif text-2xl font-bold text-navy">What would you like to do?</h2></div>
        <div className="grid gap-4 md:grid-cols-2">
          {shortcuts.map((item) => <article key={item.key} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-xl bg-orange-50 text-2xl text-orange-700">{item.icon}</span>
            <h3 className="mt-4 text-lg font-extrabold text-navy">{item.title}</h3>
            <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">{item.text}</p>
            <button onClick={() => setActiveView(item.key)} className="mt-4 rounded-lg bg-navy px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-950">{item.action} →</button>
          </article>)}
        </div>
      </section>

      <section className="mt-8" aria-live="polite">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-extrabold uppercase tracking-[.16em] text-green-700">Directory</p><h2 className="mt-1 font-serif text-2xl font-bold text-navy">{activeView === 'organisations' ? 'Verified organisations' : 'Available services'}</h2></div>
          <div className="flex gap-2" role="tablist" aria-label="Directory type">
            {shortcuts.map((item) => <button key={item.key} role="tab" aria-selected={activeView === item.key} onClick={() => setActiveView(item.key)} className={`rounded-lg px-3 py-2 text-sm font-bold ${activeView === item.key ? 'bg-navy text-white' : 'border border-slate-300 bg-white text-navy'}`}>{item.key === 'organisations' ? 'Organisations' : 'Services'}</button>)}
          </div>
        </div>
        {loading ? <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">Loading verified organisations and services…</div>
          : errors[activeView] ? <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"><p>{errors[activeView]}</p><button onClick={retryCatalogue} className="mt-3 rounded-lg bg-navy px-4 py-2 font-bold text-white">Try again</button></div>
            : activeView === 'organisations' ? <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{catalogue.organisations.length ? catalogue.organisations.map((org) => <article key={org.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-extrabold text-navy">{org.name}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{org.description || 'Verified Sahai India partner organisation.'}</p><p className="mt-3 text-xs font-semibold text-slate-500">{[org.city, org.state].filter(Boolean).join(', ') || 'Location not listed'}</p>{org.website && <a href={org.website} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-bold text-blue-800 underline">Organisation website ↗</a>}</article>) : <EmptyDirectory label="No verified organisations are listed yet." />}</div>
              : <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{catalogue.services.length ? catalogue.services.map((service) => <article key={service.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><h3 className="font-extrabold text-navy">{service.name}</h3><span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-bold text-green-800">{service.category?.name || 'Support'}</span></div><p className="mt-2 text-sm leading-6 text-slate-600">{service.description}</p><p className="mt-3 text-sm font-semibold text-slate-700">{service.organization?.name}</p><p className="mt-1 text-xs text-slate-500">{[service.organization?.city, service.organization?.state].filter(Boolean).join(', ') || service.serviceArea}</p>{service.contactPhone && <a href={`tel:${service.contactPhone}`} className="mt-3 inline-block text-sm font-bold text-blue-800 underline">Contact service</a>}</article>) : <EmptyDirectory label="No active services are listed yet." />}</div>}
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 sm:flex sm:items-center sm:justify-between sm:gap-8">
        <div><p className="text-xs font-extrabold uppercase tracking-[.16em] text-green-700">Account details</p><h2 className="mt-2 font-bold text-navy">Citizen account</h2><p className="mt-1 break-all text-sm text-slate-600">{email}</p></div>
        <p className="mt-4 max-w-xl text-sm leading-6 text-slate-500 sm:mt-0">Your account is ready. Use the options above to explore the Sahai India network.</p>
      </section>
    </div>
  </main>
}

function EmptyDirectory({ label }) {
  return <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">{label}</div>
}

export default CitizenDashboard
