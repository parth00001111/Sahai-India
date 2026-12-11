import { useEffect, useState } from 'react'
import apiClient, { apiErrorMessage } from '../services/apiClient.js'

export default function ComplaintDestination({ category, pincode, lat, lng }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    apiClient.get('/citizen/departments', { params: { category, pincode, lat, lng }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setItems(data.data) })
      .catch(err => { if (!controller.signal.aborted) setError(apiErrorMessage(err)) })
    return () => controller.abort()
  }, [category, pincode, lat, lng, attempt])
  if (items?.length === 0) return <p className="text-sm text-slate-600 sm:col-span-2">No verified department currently matches this category and location. Your complaint will be recorded and available to a matching local department when one joins.</p>
  return <div className="sm:col-span-2"><label className="block text-sm font-bold text-slate-700">Receiving department *
    <select key={items ? 'loaded' : 'loading'} name="targetOrgId" required defaultValue={items?.length === 1 ? items[0].id : ''}
      className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm">
      <option value="">{items ? 'Select the department to receive your complaint' : 'Looking up local departments…'}</option>
      {items?.map(item => <option key={item.id} value={item.id}>{item.name} · {item.district} · {item.pincode}</option>)}
    </select></label>
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error} <button type="button" className="underline" onClick={() => { setError(''); setAttempt(n => n + 1) }}>Retry lookup</button></p>}
  </div>
}
