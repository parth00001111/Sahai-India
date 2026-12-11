import { detailQuestion } from '../services/sahayak.js'
import { useRef, useState } from 'react'
import apiClient, { apiErrorMessage } from '../services/apiClient.js'

const field = 'mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm'
const button = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-navy disabled:opacity-50'

export function CitizenQuestion({ reportId, question, canReply }) {
  const [text, setText] = useState('')
  const [sent, setSent] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function reply(event) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const { data } = await apiClient.post(`/citizen/complaints/${reportId}/questions/${question.id}/answer`, { answer: text })
      setSent(data.data.answer)
    } catch (err) { setError(apiErrorMessage(err)) }
    finally { setBusy(false) }
  }
  const answer = question.answer || sent
  return <div className="mt-3 rounded-lg border border-slate-200 p-3">
    <p className="text-xs font-bold text-navy">{question.organization.name} asked</p>
    <p className="mt-1 whitespace-pre-wrap text-sm">{question.question}</p>
    {answer ? <p className="mt-2 whitespace-pre-wrap text-sm"><strong>Your reply</strong> · {answer}</p>
      : canReply && <form onSubmit={reply} className="mt-3">
        <label className="block text-xs font-semibold">Private reply to {question.organization.name}<textarea maxLength={2000} required rows="2" className={field} value={text} onChange={e => setText(e.target.value)} /></label>
        <button className={button} disabled={busy || !text.trim()}>Send reply</button>
      </form>}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </div>
}

export function InboxActions({ item, organisation, refresh }) {
  const [question, setQuestion] = useState('')
  const requestId = useRef(null)
  const [asking, setAsking] = useState(false)
  const [taskDescription, setTaskDescription] = useState('')
  const [selected, setSelected] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const open = !['resolved', 'closed'].includes(item.status)
  const admin = organisation?.currentUserRole === 'admin'
  const assigned = item.tasks || []
  const staff = (organisation?.members || []).filter(member => member.role === 'staff' && !assigned.some(task => task.assignedToId === member.user.id))
  async function submit(action, body) {
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await apiClient.post(`/organizations/complaints/${item.id}/${action}`, body)
      setNotice(data.data.message)
      if (action === 'questions') { setAsking(false); setQuestion(''); requestId.current = null }
      if (action === 'assign') setSelected([])
      refresh()
    } catch (err) { setError(apiErrorMessage(err)); if (err.response?.status === 409) refresh() }
    finally { setBusy(false) }
  }
  return <div className="mt-4 space-y-3 border-t border-slate-200 pt-3">
    <details className="rounded-xl bg-teal-50 p-3 text-sm"><summary className="cursor-pointer font-bold text-teal-900">Sahai Sahayak · Investigation brief</summary>
      <p className="mt-2">{item.reference} · {item.district} · {item.status}</p>
      <p className="my-2">{item.description?.split(/(?<=[.!?।])\s/)[0]?.slice(0, 320) || item.title}</p>
      {open && <button type="button" className={button} onClick={() => { setQuestion(detailQuestion(item.description || item.title)); requestId.current = null; setAsking(true) }}>Draft a follow-up question</button>}
    </details>
    {item.accepted && <p className="text-xs font-bold text-green-800">Accepted by your organisation</p>}
    {item.questions?.map(q => <div key={q.id} className="rounded-lg bg-slate-50 p-3 text-sm">
      <p className="whitespace-pre-wrap"><strong>Question</strong> · {q.question}</p>
      <p className="mt-1 whitespace-pre-wrap">{q.answer ? <><strong>Citizen reply</strong> · {q.answer}</> : 'Awaiting citizen reply'}</p>
    </div>)}
    {assigned.map(task => <p className="text-sm" key={task.assignedToId}>{task.assignedTo.email} · {task.status.replaceAll('_', ' ')}</p>)}
    {open && <div className="flex flex-wrap gap-2">
      <button type="button" className={button} onClick={() => setAsking(!asking)}>{asking ? 'Hide question form' : 'Ask for more details'}</button>
      {admin && !item.accepted && <button type="button" disabled={busy} className={button} onClick={() => submit('accept', {})}>Accept complaint</button>}
    </div>}
    {open && asking && <form onSubmit={event => {
      event.preventDefault()
      requestId.current ??= crypto.randomUUID()
      submit('questions', { question, requestId: requestId.current })
    }}><label className="block text-xs font-semibold">Private question for the citizen<textarea className={field} required maxLength={2000} rows="2" value={question} onChange={e => { setQuestion(e.target.value); requestId.current = null }} /></label>
      <button className={button} disabled={busy || !question.trim()}>Send question</button></form>}
    {open && admin && item.accepted && <fieldset disabled={busy}><legend className="text-sm font-bold">Assign investigation team</legend>
      <button type="button" className={button} onClick={() => setTaskDescription('Visit the reported location in '+item.district+' for '+item.reference+'. Investigate “'+item.title+'”, record findings and update the complaint.')}>Suggest task description</button>
      {taskDescription && <label className="block text-sm">Task description<textarea className={field} maxLength={2000} value={taskDescription} onChange={e => setTaskDescription(e.target.value)} /></label>}
      {staff.map(member => <label key={member.user.id} className="my-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={selected.includes(member.user.id)} onChange={e => setSelected(e.target.checked ? [...selected, member.user.id] : selected.filter(id => id !== member.user.id))} />{member.user.profile?.fullName || member.user.email}</label>)}
      {staff.length ? <button type="button" className={button} disabled={!selected.length} onClick={() => submit('assign', { staffIds: selected, description: taskDescription.trim() || undefined })}>Assign selected staff</button>
        : <p className="text-sm text-slate-600">{assigned.length ? 'All available staff have been assigned.' : 'Add a staff member in Team to assign this complaint.'}</p>}
    </fieldset>}
    {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </div>
}
