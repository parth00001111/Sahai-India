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
  return <span className="sahayak-model" aria-hidden="true" ref={host} />
}

const prompts = ['How do I file a complaint?', 'Which photo can I use?', 'How do I track progress?']

const shortcuts = {
  citizen: ['File a complaint', 'file'],
  organisation: ['Open department inbox', 'inbox'],
  staff: ['Open my tasks', 'tasks'],
  admin: ['Review complaints', 'complaints'],
}

export function VisitorSahayak({ fileComplaint, workspace = 'visitor', onNavigate }) {
  const [open, setOpen] = useState(false)
  const launcher = useRef(null)
  const closeButton = useRef(null)
  useEffect(() => {
    if (!open) return
    closeButton.current?.focus({ preventScroll: true })
    const dismiss = event => {
      if (event.key === 'Escape') {
        setOpen(false)
        launcher.current?.focus({ preventScroll: true })
      }
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [open])
  const shortcut = shortcuts[workspace]
  const [question, setQuestion] = useState('')
  const [reply, setReply] = useState(null)
  function ask(text) {
    if (!text.trim()) return
    setReply({ question: text.trim(), answer: visitorAnswer(text) })
    setQuestion('')
  }
  return <div id="sahayak" className="sahayak-dock" data-workspace={workspace}>
    <button type="button" ref={launcher} className="sahayak-launcher" aria-expanded={open} aria-controls="sahayak-chat"
      aria-label={open ? 'Close Sahai Sahayak' : 'Open Sahai Sahayak'} title="Sahai Sahayak" onClick={() => setOpen(!open)}>
      <RobotPortrait />
    </button>
    <section hidden={!open} id="sahayak-chat" className="sahayak-chat" aria-labelledby="sahayak-heading">
      <header className="flex items-center justify-between gap-2">
        <h2 id="sahayak-heading" className="text-xl font-extrabold text-navy">Ask Sahai Sahayak</h2>
        <button ref={closeButton} type="button" aria-label="Close chat" className="h-10 w-10 rounded-full text-xl hover:bg-slate-100" onClick={() => { setOpen(false); launcher.current?.focus() }}>×</button>
      </header>
      <p className="mt-2 text-sm leading-6 text-slate-600">Get help filing a complaint, choosing photo proof, or following your report.</p>
      <div className="my-4 flex flex-wrap gap-2">{prompts.map(prompt => <button className="sahayak-chip" type="button" key={prompt} onClick={() => ask(prompt)}>{prompt}</button>)}</div>
      <div aria-live="polite">{reply && <div className="mb-4 rounded-xl border-l-4 border-teal-600 bg-teal-50 px-4 py-3 text-sm leading-6 text-slate-800"><strong>{reply.question}</strong><p>{reply.answer}</p></div>}</div>
      <form className="flex gap-2 rounded-xl border border-slate-300 bg-white p-1.5 focus-within:ring-2 focus-within:ring-teal-700" onSubmit={e => { e.preventDefault(); ask(question) }}>
        <input aria-label="Your question for Sahai Sahayak" className="min-w-0 flex-1 rounded-lg px-2 text-base outline-none" value={question} maxLength={500} placeholder="Ask your question…" onChange={e => setQuestion(e.target.value)} />
        <button className={button} disabled={!question.trim()}>Ask</button>
      </form>
      {(shortcut || workspace === 'visitor') && <button type="button" className="mt-4 text-sm font-bold text-teal-800 underline underline-offset-4" onClick={() => {
        setOpen(false)
        if (shortcut) { onNavigate(shortcut[1]); launcher.current?.focus() }
        else fileComplaint()
      }}>{shortcut?.[0] || 'Sign in to file a complaint'} →</button>}
    </section>
  </div>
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
