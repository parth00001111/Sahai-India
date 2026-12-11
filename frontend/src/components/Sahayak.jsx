import './sahayak.css'
import { useEffect, useRef, useState } from 'react'
import { assistedDraft, visitorAnswer } from '../services/sahayak.js'

const panel = 'rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-slate-800'
const button = 'rounded-lg bg-teal-800 px-4 py-2 font-bold text-white disabled:opacity-50'

function RobotPortrait() {
  const host = useRef(null)
  useEffect(() => {
    const element = host.current
    let dispose
    let active = true
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      import('./sahayakRobot.js').then(({ mountRobot }) => {
        if (active) dispose = mountRobot(element)
      }).catch(() => { /* The portrait stays visible when WebGL is unavailable. */ })
    }, { rootMargin: '200px' })
    observer.observe(element)
    return () => { active = false; observer.disconnect(); dispose?.() }
  }, [])
  return <div className="sahayak-stage" aria-hidden="true"><div className="sahayak-halo" /><div className="sahayak-shadow" /><div className="sahayak-model" ref={host} /></div>
}

const prompts = ['How do I file a complaint?', 'Which photo can I use?', 'How do I track progress?']

export function VisitorSahayak({ fileComplaint }) {
  const [question, setQuestion] = useState('')
  const [reply, setReply] = useState(null)
  function ask(text) {
    if (!text.trim()) return
    setReply({ question: text.trim(), answer: visitorAnswer(text) })
    setQuestion('')
  }
  return <section id="sahayak" aria-labelledby="sahayak-heading" className="sahayak-card scroll-mt-24">
    <RobotPortrait />
    <div className="min-w-0 self-center px-5 py-6 sm:p-8 lg:p-10">
      <h2 id="sahayak-heading" className="text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">Ask Sahai Sahayak</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">Get help filing a complaint, choosing photo proof, or following your report.</p>
      <div className="my-4 flex flex-wrap gap-2">{prompts.map(prompt => <button className="sahayak-chip" type="button" key={prompt} onClick={() => ask(prompt)}>{prompt}</button>)}</div>
      <div aria-live="polite">{reply && <div className="mb-4 rounded-xl border-l-4 border-teal-600 bg-teal-50 px-4 py-3 text-sm leading-6 text-slate-800"><strong>{reply.question}</strong><p>{reply.answer}</p></div>}</div>
      <form className="flex gap-2 rounded-xl border border-slate-300 bg-white p-1.5 focus-within:ring-2 focus-within:ring-teal-700" onSubmit={e => { e.preventDefault(); ask(question) }}>
        <input aria-label="Your question for Sahai Sahayak" className="min-w-0 flex-1 rounded-lg px-2 text-base outline-none" value={question} maxLength={500} placeholder="Ask your question…" onChange={e => setQuestion(e.target.value)} />
        <button className={button} disabled={!question.trim()}>Ask</button>
      </form>
      <button type="button" className="mt-4 text-sm font-bold text-teal-800 underline underline-offset-4" onClick={fileComplaint}>Sign in to file a complaint →</button>
    </div>
  </section>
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
