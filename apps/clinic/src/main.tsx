import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { LIVE, type Saved } from './desk.ts'
import { OpenSlots } from './OpenSlots.tsx'
import { PatientPage } from './PatientPage.tsx'
import '@thirdturn/ui/styles.css'

const hot = (window as unknown as { claude?: { hot?: { ready?: (f: (d: Saved) => void) => void; data?: Saved } } }).claude?.hot
const start = (saved?: Saved) => createRoot(document.getElementById('root')!).render(<App saved={saved} />)
// Links from before the homepage existed still open the screen they name.
if (LIVE && location.pathname === '/' && location.hash.startsWith('#/')) history.replaceState(null, '', '/app' + location.hash)
if (hot?.ready) hot.ready(start)
else if (LIVE && location.pathname === '/patient') createRoot(document.getElementById('root')!).render(<PatientPage />)
else if (LIVE && location.pathname === '/open-slots') createRoot(document.getElementById('root')!).render(<OpenSlots />)
else start(hot?.data)
