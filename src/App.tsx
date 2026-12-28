import { Link, NavLink, Route, Routes } from 'react-router'
import { DataPage } from './pages/DataPage.tsx'
import { DeviceFormPage } from './pages/DeviceFormPage.tsx'
import { DevicePage } from './pages/DevicePage.tsx'
import { EventFormPage } from './pages/EventFormPage.tsx'
import { GroupPage } from './pages/GroupPage.tsx'
import { NotFound } from './pages/NotFound.tsx'
import { OverviewPage } from './pages/OverviewPage.tsx'

export function App() {
  return (
    <>
      <header className="app-header">
        <Link to="/" className="brand">
          ChargeTracker
        </Link>
        <nav>
          <NavLink to="/" end>
            Geräte
          </NavLink>
          <NavLink to="/daten">Daten</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/neu" element={<DeviceFormPage />} />
          <Route path="/geraet/:deviceId" element={<DevicePage />} />
          <Route path="/geraet/:deviceId/bearbeiten" element={<DeviceFormPage />} />
          <Route path="/geraet/:parentId/verbrauchsmaterial/neu" element={<DeviceFormPage />} />
          <Route path="/geraet/:deviceId/neu/:type" element={<EventFormPage />} />
          <Route path="/geraet/:deviceId/ereignis/:eventId" element={<EventFormPage />} />
          <Route path="/gruppe/:name" element={<GroupPage />} />
          <Route path="/daten" element={<DataPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  )
}
