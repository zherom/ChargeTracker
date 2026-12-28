import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import { App } from './App.tsx'
import { openIndexedDbStore } from './storage/indexedDbStore.ts'
import { TrackerProvider } from './TrackerContext.tsx'
import './styles.css'

// Bittet den Browser, die Daten bei knappem Speicherplatz nicht zu löschen.
void navigator.storage?.persist?.()

const openStore = () => openIndexedDbStore()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <TrackerProvider openStore={openStore}>
        <App />
      </TrackerProvider>
    </HashRouter>
  </StrictMode>,
)
