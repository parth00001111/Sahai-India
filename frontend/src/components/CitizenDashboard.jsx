const shortcuts = [
  { icon: '⌕', title: 'Find an organisation', text: 'Browse support partners and community organisations.', target: 'organisations', action: 'Browse organisations' },
  { icon: '♡', title: 'Explore support', text: 'Learn how Sahai India connects people with help.', target: 'about', action: 'Explore Sahai India' },
]

function CitizenDashboard({ user, onExplore, onSignOut }) {
  const email = user?.email || 'Citizen account'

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
          {shortcuts.map((item) => <article key={item.target} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-xl bg-orange-50 text-2xl text-orange-700">{item.icon}</span>
            <h3 className="mt-4 text-lg font-extrabold text-navy">{item.title}</h3>
            <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">{item.text}</p>
            <button onClick={() => onExplore(item.target)} className="mt-4 rounded-lg bg-navy px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-950">{item.action} →</button>
          </article>)}
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 sm:flex sm:items-center sm:justify-between sm:gap-8">
        <div><p className="text-xs font-extrabold uppercase tracking-[.16em] text-green-700">Account details</p><h2 className="mt-2 font-bold text-navy">Citizen account</h2><p className="mt-1 break-all text-sm text-slate-600">{email}</p></div>
        <p className="mt-4 max-w-xl text-sm leading-6 text-slate-500 sm:mt-0">Your account is ready. Use the options above to explore the Sahai India network.</p>
      </section>
    </div>
  </main>
}

export default CitizenDashboard
