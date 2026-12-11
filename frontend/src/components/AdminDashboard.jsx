import { similarComplaints } from '../services/sahayak.js'
import ComplaintPhotoLink from './ComplaintPhotoLink.jsx'
import { useEffect, useImperativeHandle, useState } from 'react'
import logo from '../assets/sahai-india-logo.png'
import apiClient, { apiErrorMessage } from '../services/apiClient.js'
import { signOut } from '../services/authApi.js'

const sections = {
  organizations: { label: 'Organisation reviews', statuses: ['pending', 'verified', 'rejected'], hint: 'Name, registration number, district or PIN' },
  complaints: { label: 'Complaints', statuses: ['new', 'processing', 'resolved', 'closed'], hint: 'Title, reference, district or PIN' },
  services: { label: 'Services', statuses: ['active', 'inactive'], hint: 'Service name or area' },
  tasks: { label: 'Staff tasks', statuses: ['assigned', 'in_progress', 'completed'], hint: 'Task title, complaint reference or PIN' },
  users: { label: 'Users', statuses: ['citizen', 'org_staff', 'platform_admin'], hint: 'Email address' },
}
const documentFields = {
  registrationCertUrl: 'Registration certificate', panDocUrl: 'PAN document',
  addressProofUrl: 'Address proof', authLetterUrl: 'Authorisation letter',
}
const control = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy'
const readable = value => String(value || '').replaceAll('_', ' ')
const date = value => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

function Details({ fields }) {
  return <dl className="grid gap-4 sm:grid-cols-2">{fields.filter(([, value]) => value != null && value !== '').map(([label, value]) =>
    <div key={label}><dt className="text-xs font-semibold text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm text-navy">{value}</dd></div>)}</dl>
}

function RecordDetails({ section, item, save, busy }) {
  if (section === 'organizations') return <>
    <Details fields={[
      ['Registered name', item.name], ['Registration number', item.registrationNumber],
      ['Organisation type', readable(item.type)], ['Legal structure', readable(item.legalStructure)],
      ['Year established', item.yearEstablished], ['Contact', item.contactName], ['Email', item.email], ['Phone', item.contactPhone],
      ['Registered address', [item.address, item.district, item.state, item.pincode].filter(Boolean).join(', ')],
      ['Focus areas', item.focusAreas.join(', ')], ['About', item.description], ['Verified by', item.verifiedByUser?.email],
    ]} />
    <div className="mt-5"><h3 className="text-sm font-bold text-navy">Verification documents</h3>
      <div className="mt-2 flex flex-wrap gap-3">{Object.entries(documentFields).map(([field, label]) =>
        /^https?:\/\//i.test(item[field] || '') && <a key={field} className="text-sm font-semibold text-blue-800 underline" href={item[field]} target="_blank" rel="noreferrer">{label}</a>)}</div>
    </div>
    <div className="mt-5 flex flex-wrap gap-2">{sections.organizations.statuses.filter(status => status !== item.verificationStatus).map(status => {
      const action = { verified: 'Approve', rejected: 'Reject', pending: 'Return to review' }[status]
      return <button key={status} disabled={busy} className={status === 'verified' ? 'rounded-lg bg-india-green px-4 py-2 text-sm font-bold text-white' : control} onClick={() => {
        if (window.confirm(`${action} ${item.name}?`)) save({ status, previousStatus: item.verificationStatus })
      }}>{action}</button>
    })}</div>
  </>
  if (section === 'complaints') return <>
    <Details fields={[['Reference', item.reference], ['Category', item.category], ['Department', item.routedDepartment],
      ['Location', [item.district, item.pincode].filter(Boolean).join(', ')], ['Description', item.rawText]]} />
    <ComplaintPhotoLink report={item} workspace="admin" />
    <form key={item.status} className="mt-5 flex flex-wrap items-end gap-3" onSubmit={event => {
      event.preventDefault()
      const status = new FormData(event.currentTarget).get('status')
      if (status !== item.status) save({ status, previousStatus: item.status })
    }}><label className="grid gap-1 text-xs font-bold">Complaint status<select name="status" defaultValue={item.status} className={control}>
      {sections.complaints.statuses.map(s => <option key={s} value={s}>{readable(s)}</option>)}</select></label>
      <button className={control} disabled={busy}>Save status</button></form>
  </>
  if (section === 'services') return <>
    <Details fields={[['Organisation', item.organization?.name], ['Area', item.serviceArea], ['Availability', item.availability], ['Description', item.description]]} />
    <button className={`mt-4 ${control}`} disabled={busy} onClick={() => save({ isActive: !item.isActive })}>{item.isActive ? 'Deactivate service' : 'Activate service'}</button>
  </>
  if (section === 'tasks') return <Details fields={[['Organisation', item.organization?.name], ['Assigned to', item.assignedTo?.email], ['Priority', item.priority], ['Complaint reference', item.complaintReference]]} />
  return <Details fields={[['Name', item.profile?.fullName], ['Email', item.email], ['Account type', readable(item.userType)], ['Joined', date(item.createdAt)]]} />
}

function DuplicateReview({ items }) {
  const pairs = similarComplaints(items)
  if (!pairs.length) return <p className="mt-2">No similar titles found in the same category and PIN on this page.</p>
  return <ul className="mt-2 space-y-2">{pairs.map(([a,b]) => <li key={a.id+b.id}>{a.reference} · {a.title} / {b.reference} · {b.title} (PIN {a.pincode})</li>)}</ul>
}

function Directory({ section }) {
  const config = sections[section]
  const [status, setStatus] = useState(section === 'organizations' ? 'pending' : '')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [access, setAccess] = useState(0)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    apiClient.get(`/admin/${section}`, { params: { q: query, status, page }, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        if (page > Math.max(data.data.pages, 1)) setPage(Math.max(data.data.pages, 1))
        else setResult(data.data)
      })
      .catch(err => {
        if (controller.signal.aborted) return
        setAccess(err.response?.status || 0)
        setError(apiErrorMessage(err))
      })
    return () => controller.abort()
  }, [section, query, status, page, revision])
  function resetList() {
    setResult(null); setError(''); setAccess(0); setExpanded(null); setNotice('')
  }
  async function save(item, changes) {
    setBusy(true); setError(''); setNotice('')
    try {
      const path = section === 'organizations' ? `/organizations/${item.id}/verification` : `/admin/${section}/${item.id}`
      const { data } = await apiClient.patch(path, changes)
      resetList(); setNotice(data.message); setRevision(value => value + 1)
    } catch (err) {
      if (err.response?.status === 409) {
        setResult(null); setExpanded(null); setRevision(value => value + 1)
      }
      setError(apiErrorMessage(err))
      if ([401, 403].includes(err.response?.status)) { setAccess(err.response.status); setResult(null) }
    } finally { setBusy(false) }
  }
  return <section className="min-w-0 flex-1">
    <h1 className="font-serif text-3xl font-bold text-navy">{config.label}</h1>
    {access === 401 || access === 403 ? <div className="mt-6 rounded-xl border bg-white p-5">
      <p>{access === 401 ? 'Sign in with a platform administrator account.' : 'This account does not have platform administrator access.'}</p>
      <a className="mt-3 inline-block font-bold text-blue-800 underline" href="/?login=1">Go to sign in</a>
    </div> : <>
      <form className="mt-6 flex flex-wrap items-end gap-3" onSubmit={event => {
        event.preventDefault(); resetList(); setQuery(search.trim()); setPage(1); setRevision(value => value + 1)
      }}>
        <label className="grid flex-1 gap-1 text-xs font-bold">Search<input value={search} onChange={e => setSearch(e.target.value)} maxLength={160} placeholder={config.hint} className={control} /></label>
        <label className="grid gap-1 text-xs font-bold">{section === 'users' ? 'Account type' : 'Status'}<select className={control} value={status} onChange={e => {
          resetList(); setPage(1); setStatus(e.target.value)
        }}><option value="">All</option>{config.statuses.map(s => <option key={s} value={s}>{readable(s)}</option>)}</select></label>
        <button className={control}>Search</button>
      </form>
      {notice && <p role="status" className="mt-4 text-sm font-semibold text-green-800">{notice}</p>}
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      {!result && !error && <p role="status" className="mt-6 text-slate-600">Loading records…</p>}
      {result && <><p className="my-4 text-sm text-slate-600">{result.total} matching {result.total === 1 ? 'record' : 'records'}</p>
        {section === 'complaints' && <details className="mb-4 rounded-xl bg-teal-50 p-4 text-sm"><summary className="cursor-pointer font-bold">Sahai Sahayak · Check for possible duplicates on this page</summary>
          <DuplicateReview items={result.items} /></details>}
        {!result.items.length && <p className="rounded-xl border bg-white p-5">No records match these filters.</p>}
        <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">{result.items.map(item => {
          const label = item.name || item.title || item.reference || item.email || item.id
          const state = item.verificationStatus || item.status || item.userType || (item.isActive ? 'active' : 'inactive')
          return <article key={item.id}><button type="button" aria-expanded={expanded === item.id} onClick={() => setExpanded(expanded === item.id ? null : item.id)}
            className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50">
            <span className="min-w-0 break-words font-bold text-navy">{label}<small className="mt-1 block font-normal text-slate-500">{[item.district || item.organization?.name, date(item.createdAt)].filter(Boolean).join(' · ')}</small></span>
            <span className="text-xs font-bold capitalize text-slate-600">{readable(state)} {expanded === item.id ? '▴' : '▾'}</span>
          </button>{expanded === item.id && <div className="border-t bg-slate-50 p-5"><RecordDetails section={section} item={item} busy={busy} save={changes => save(item, changes)} /></div>}</article>
        })}</div>
        {result.pages > 1 && <div className="mt-5 flex items-center gap-3 text-sm"><button className={control} disabled={page === 1} onClick={() => { resetList(); setPage(page - 1) }}>Previous</button>Page {page} of {result.pages}<button className={control} disabled={page >= result.pages} onClick={() => { resetList(); setPage(page + 1) }}>Next</button></div>}
      </>}
    </>}
  </section>
}

export default function AdminDashboard({ navigationRef }) {
  const [section, setSection] = useState('organizations')
  useImperativeHandle(navigationRef, () => setSection, [])
  const [error, setError] = useState('')
  async function logout() {
    try {
      await signOut()
      sessionStorage.removeItem('sahai-user')
      window.location.assign('/')
    } catch (err) { setError(err.message) }
  }
  return <main className="min-h-screen bg-slate-50 text-slate-800">
    <header className="border-b border-slate-200 bg-white px-5 py-4"><div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
      <a href="/" className="flex items-center gap-3 font-bold text-navy"><img src={logo} alt="" className="h-11 w-11 object-contain" />Sahai India</a>
      <div className="flex items-center gap-4 text-sm"><a href="/">Website</a><button className={control} onClick={logout}>Sign out</button></div>
    </div></header>
    {error && <p role="alert" className="mx-auto max-w-7xl p-4 text-red-700">{error}</p>}
    <div className="mx-auto grid max-w-7xl gap-6 p-4 sm:p-7 lg:grid-cols-[230px_1fr]">
      <nav aria-label="Platform administration" className="h-fit rounded-2xl bg-navy p-4 text-white"><p className="px-3 py-3 font-bold">Platform administration</p>
        <div className="flex flex-wrap gap-1 lg:grid">{Object.entries(sections).map(([key, value]) =>
          <button key={key} aria-current={section === key ? 'page' : undefined} onClick={() => setSection(key)}
            className={`rounded-lg px-3 py-2 text-left text-sm font-semibold ${section === key ? 'bg-white text-navy' : 'hover:bg-white/10'}`}>{value.label}</button>)}</div>
      </nav><Directory key={section} section={section} />
    </div>
  </main>
}
