import { useEffect, useState } from 'react'
import { acceptTeamInvitation, getMyOrganisation, getMyTeamInvitations } from '../services/organisationApi.js'
import { apiErrorMessage } from '../services/apiClient.js'

export default function TeamInvitations({ invitation, onJoined }) {
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function load() {
      try {
        const invitations = await getMyTeamInvitations(controller.signal)
        if (!controller.signal.aborted) setItems(invitations)
      } catch (err) {
        if (!controller.signal.aborted) setError(apiErrorMessage(err, 'Unable to load team invitations.'))
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(load, 30000)
      }
    }
    load()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [])
  async function accept(token) {
    setBusy(true); setError('')
    try {
      await acceptTeamInvitation(token)
      const organisation = await getMyOrganisation()
      if (!organisation) throw new Error('Unable to open the team workspace. Sign in again to continue.')
      onJoined(organisation)
    } catch (err) { setError(apiErrorMessage(err, 'Unable to accept the invitation.')) }
    finally { setBusy(false) }
  }
  const invites = invitation && !items.some(item => item.token === invitation.token) ? [invitation, ...items] : items
  if (!invites.length && !error) return null
  return <section className="my-5 rounded-xl border border-blue-200 bg-blue-50 p-4 text-left">
    <h2 className="font-bold text-navy">Team invitations</h2>
    {invites.map(item => <div key={item.token} className="mt-3">
      <p className="text-sm"><strong>{item.organization.name}</strong> invited you to join as <strong>{item.role}</strong>.</p>
      <p className="mt-1 text-xs text-slate-600">Expires {new Date(item.expiresAt).toLocaleDateString('en-IN')}</p>
      <button type="button" disabled={busy} onClick={() => accept(item.token)} className="mt-2 rounded-lg bg-navy px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Accept invitation</button>
    </div>)}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </section>
}
