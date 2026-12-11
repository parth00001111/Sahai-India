import ComplaintPhotoLink from './ComplaintPhotoLink.jsx'
import { useEffect, useState } from 'react'
import { InboxActions } from './ComplaintFollowUp.jsx'
import apiClient, { apiErrorMessage } from '../services/apiClient.js'

export default function ComplaintBoard({ inbox = false, featured = false, organisation }) {
  const [revision, setRevision] = useState(0)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function load() {
      try {
        const url = inbox ? '/organizations/complaints' : '/complaints/public'
        const { data } = await apiClient.get(url, { params: { page }, signal: controller.signal })
        if (!controller.signal.aborted) {
          setResult({ ...data.data, page })
          setError('')
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setResult(null)
          setError(apiErrorMessage(requestError))
        }
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(load, 30000)
      }
    }
    load()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [inbox, page, revision])

  const current = result?.page === page ? result : null
  const items = featured ? current?.items.slice(0, 3) : current?.items
  return <section>
    <h2 className="text-2xl font-extrabold text-navy">{inbox ? 'Department inbox' : featured ? 'Featured complaints' : 'Public complaints'}</h2>
    <p className="mt-2 text-sm text-slate-600">{inbox
      ? 'Reports in your service categories from your PIN code or within 25 km of your registered location.'
      : 'Follow civic issues by reference, location and status.'}</p>
    {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
    {!error && !current && <p role="status" className="mt-4">Loading complaints…</p>}
    {current?.items.length === 0 && <p className="mt-4">{inbox ? 'No matching complaints yet.' : 'No complaints have been shared yet.'}</p>}
    <ul className={`mt-5 grid gap-3 sm:grid-cols-2 ${featured ? 'lg:grid-cols-3' : ''}`}>{items?.map(item =>
      <li key={item.reference} className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-xs font-bold text-slate-600">{item.reference} · {new Date(item.createdAt).toLocaleDateString('en-IN')}</p>
        <h3 className="mt-2 font-bold text-navy">{inbox ? item.title : item.publicTitle}</h3>
        {inbox && <p className="mt-2 whitespace-pre-wrap text-sm">{item.description}</p>}
        <p className="mt-2 text-sm">{item.district}, {item.state} · PIN {item.pincode}</p>
        <p className="mt-1 text-sm capitalize">{item.category} · {item.status}</p>
        {inbox && <ComplaintPhotoLink report={item} workspace="organizations" />}
    {inbox && <InboxActions item={item} organisation={organisation} refresh={() => setRevision(n => n + 1)} />}
      </li>)}</ul>
    {!featured && (page > 1 || current?.hasMore) && <div className="mt-4 flex items-center gap-4 text-sm font-semibold">
      <button disabled={page === 1} onClick={() => setPage(page - 1)} className="disabled:opacity-40">Previous</button>
      <span>Page {page}</span>
      <button disabled={!current?.hasMore} onClick={() => setPage(page + 1)} className="disabled:opacity-40">Next</button>
    </div>}
  </section>
}
