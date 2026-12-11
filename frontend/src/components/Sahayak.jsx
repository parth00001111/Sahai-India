import { useEffect, useRef, useState } from 'react'
import { assistedDraft, visitorAnswer } from '../services/sahayak.js'

const panel = 'rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-slate-800'
const button = 'rounded-lg bg-teal-800 px-4 py-2 font-bold text-white disabled:opacity-50'

export function VisitorSahayak({ fileComplaint }) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  return <details className={panel}><summary className="cursor-pointer font-bold">Ask Sahai Sahayak</summary>
    <form className="mt-3 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); setAnswer(visitorAnswer(question)) }}>
      <label className="grow">How can I help?<input className="mt-1 block w-full rounded-lg border bg-white p-2" value={question} maxLength={500} placeholder="How do I report missed garbage collection?" onChange={e => setQuestion(e.target.value)} /></label>
      <button className={button + ' self-end'} disabled={!question.trim()}>Ask</button>
    </form><p className="mt-2" role="status">{answer}</p>
    <button type="button" className="mt-2 font-bold text-teal-800 underline" onClick={fileComplaint}>Sign in to file a complaint</button>
  </details>
}

export function DraftSahayak({ form, labels, apply }) {
  const [draft, setDraft] = useState(null)
  const [detail, setDetail] = useState('')
  const [notice, setNotice] = useState('')
  const [working, setWorking] = useState(false)
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])
  async function prepare() {
    if (form.description.trim().length < 2) {
      setNotice('Describe the issue above in Hindi, English or Hinglish to get started.')
      document.querySelector('textarea[name="description"]')?.focus()
      return
    }
    setDetail(''); setNotice(''); setDraft(null); setWorking(true)
    const controller = new AbortController()
    request.current = controller
    const suggestion = await assistedDraft(form.description, form.category, controller.signal)
    if (!controller.signal.aborted) { setDraft(suggestion); setWorking(false) }
  }
  return <div className={panel+' sm:col-span-2'}>
    <p className="mb-2 font-bold">Sahai Sahayak</p>
    <button className={button} type="button" disabled={working} onClick={prepare}>{working ? 'Preparing draft…' : 'Help me write this complaint'}</button>
    {draft && <div className="mt-3 space-y-2">
      <p><strong>Suggested title</strong> · {draft.title}</p>
      <p><strong>Category</strong> · {labels[draft.category] || 'Please choose a category in the form.'}</p>
      <p>{draft.description}</p>
      <label className="block">{draft.question} <span>(optional)</span><input value={detail} maxLength={250} onChange={e => setDetail(e.target.value)} className="mt-1 block w-full rounded-lg border bg-white p-2" /></label>
      <button type="button" className={button} onClick={() => {
        const description = [draft.description, detail.trim()].filter(Boolean).join('\n')
        if (description.length > 3000) { setNotice('Shorten the description or extra detail to fit 3,000 characters.'); return }
        apply({ title: draft.title, description, category: draft.category }); setDraft(null); setNotice('Draft applied. Review the fields before submitting.')
      }}>Use this draft</button>
    </div>}
    {notice && <p className="mt-2" role="status">{notice}</p>}
  </div>
}
