import { useCallback, useEffect, useState } from 'react'
import { Mark, Stuck } from '@thirdturn/ui/ui.tsx'
import { usePatient, type Tell } from './desk.ts'
import { Patient } from './views/Patient.tsx'
import './views/care.css'

// The private link's value sits after "#", which browsers do not send to servers. It moves to this tab's storage and out of the address bar.
const link = (() => {
  const given = location.hash.slice(1)
  if (/^[\w-]{20,64}$/.test(given)) { sessionStorage.setItem('tt-link', given); history.replaceState(null, '', '/patient') }
  return sessionStorage.getItem('tt-link')
})()
/** What a patient gets from their own link: one case, two answers, and a way to correct a detail. */
export function PatientPage() {
  const [note, setNote] = useState(''), tell: Tell = useCallback(t => setNote(t), []), [now, setNow] = useState(Date.now)
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])
  const p = usePatient(link, tell)
  if (!link || p.gone) return <div className="surface ca-patient"><main className="portal"><div><p className="from"><Mark />Demo clinic</p><h1>This link no longer works.</h1><p className="lead" role="status">Please contact the clinic for a new one. An old link never changes a booking.</p></div></main></div>
  if (!p.case) return note ? <Stuck text={note} /> : null // With nothing here, the page's own waiting screen shows.
  return <><Patient c={p.case} now={now} decide={d => p.decide(p.case!, d)} correct={w => p.correct(p.case!, w)} />{note && <div className="toast bad" role="alert"><p>{note}</p></div>}</>
}
