import { useEffect, useRef, useState } from 'react'
import { readPhotoLocation } from '../services/proofPhoto.js'

function PhotoIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
    <rect x="3" y="5" width="18" height="15" rx="3" /><circle cx="9" cy="10" r="1.5" /><path d="m5 17 4-4 3 3 4-5 5 6" />
  </svg>
}

const action = 'rounded-lg px-4 py-2.5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy'

export default function ProofPhotoPicker({ photo, onChange, distance, requiredError, disabled }) {
  const library = useRef(null)
  const camera = useRef(null)
  const version = useRef(0)
  const [dragging, setDragging] = useState(false)
  const [dropError, setDropError] = useState('')
  const preview = photo?.preview
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  useEffect(() => () => { version.current += 1 }, [])

  async function choose(file) {
    if (!file || disabled) return
    const current = ++version.current
    setDropError('')
    const next = { file, preview: null, checking: true }
    onChange(next)
    try {
      const location = await readPhotoLocation(file)
      if (current === version.current) onChange({ file, location, preview: URL.createObjectURL(file) })
    } catch (err) {
      if (current === version.current) onChange({ file, error: err.message || 'Unable to read this photo. Choose another original.' })
    }
  }
  function remove() {
    version.current += 1
    setDropError('')
    onChange(null)
  }
  function fromInput(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    choose(file)
  }
  const mismatch = distance != null && distance > 500
  const issue = dropError || photo?.error || (mismatch ? 'This photo is over 500 m from the map pin. Check the pin or replace the photo.' : (!photo?.location && requiredError))
  const status = photo?.checking ? 'Reading photo location…' : photo?.location && !mismatch
    ? (distance == null ? 'GPS tag found. Confirm the location on the map below.' : `GPS tag matches your pin · ${Math.round(distance)} m away`) : ''
  return <section id="complaint-proof" tabIndex={-1} aria-labelledby="proof-heading" className="min-w-0 scroll-mt-24 sm:col-span-2">
    <h3 id="proof-heading" className="text-base font-extrabold text-navy">Proof photo <span className="text-orange-700">*</span></h3>
    <p id="proof-help" className="mt-1 text-sm leading-5 text-slate-600">Choose an original camera photo taken within 500 m of the complaint location.</p>
    <div onDragOver={e => { e.preventDefault(); if (!disabled) setDragging(true) }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) }}
      onDrop={e => { e.preventDefault(); setDragging(false); if (disabled) return
        if (e.dataTransfer.files.length !== 1) { remove(); setDropError('Drop one photo at a time.'); return }
        choose(e.dataTransfer.files[0])
      }}
      className={`mt-3 flex flex-col gap-4 rounded-2xl border-2 border-dashed p-5 sm:flex-row sm:items-center ${dragging ? 'border-navy bg-blue-100' : 'border-slate-300 bg-slate-50'}`}>
      {preview ? <img src={preview} alt="Selected complaint proof" className="h-32 w-full rounded-xl bg-white object-contain sm:h-24 sm:w-32" />
        : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-navy shadow-sm"><PhotoIcon /></span>}
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-bold text-navy">{photo ? photo.file.name : 'Choose a photo or drop it here'}</p>
        <p className="mt-1 text-xs text-slate-600">{photo ? `${Math.max(1, Math.round(photo.file.size / 1024)).toLocaleString()} KB` : 'JPEG or PNG · Up to 10 MB'}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" aria-describedby="proof-help" className={`${action} bg-navy text-white`} onClick={() => library.current.click()}>{photo ? 'Replace photo' : 'Choose photo'}</button>
          <button type="button" className={`${action} border border-slate-300 bg-white text-navy [@media(pointer:fine)]:hidden`} onClick={() => camera.current.click()}>Take photo</button>
          {photo && <button type="button" className={`${action} text-slate-600`} onClick={remove}>Remove</button>}
        </div>
      </div>
      <input ref={library} type="file" hidden accept="image/jpeg,image/png" onChange={fromInput} />
      <input ref={camera} type="file" hidden accept="image/jpeg,image/png" capture="environment" onChange={fromInput} />
    </div>
    <div aria-live="polite">{status && <p className="mt-2 text-sm font-semibold text-navy">{status}</p>}</div>
    {issue && <p role="alert" className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">{issue}</p>}
    <p className="mt-2 text-xs text-slate-500">Visible to you, the reviewing department and platform admins.</p>
  </section>
}
