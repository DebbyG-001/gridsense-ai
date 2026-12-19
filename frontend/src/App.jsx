import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import RequireAuth from './components/RequireAuth'
import { ToastProvider } from './components/Toast'
import { AuthProvider } from './hooks/useAuth'
import { OverviewProvider } from './hooks/useOverview'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import Overview from './pages/Overview'
import LiveMonitoring from './pages/LiveMonitoring'
import Devices from './pages/Devices'
import DeviceDetail from './pages/DeviceDetail'
import Anomalies from './pages/Anomalies'
import Maintenance from './pages/Maintenance'
import Alerts from './pages/Alerts'
import Analytics from './pages/Analytics'
import Settings from './pages/Settings'
import Assistant from './pages/Assistant'
import { EmptyState } from './components/ui'

function Protected() {
  return (
    <RequireAuth>
      <OverviewProvider>
        <Layout />
      </OverviewProvider>
    </RequireAuth>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          {/* public */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          {/* signed-in app */}
          <Route element={<Protected />}>
            <Route path="dashboard" element={<Overview />} />
            <Route path="live" element={<LiveMonitoring />} />
            <Route path="devices" element={<Devices />} />
            <Route path="devices/:deviceId" element={<DeviceDetail />} />
            <Route path="anomalies" element={<Anomalies />} />
            <Route path="maintenance" element={<Maintenance />} />
            <Route path="alerts" element={<Alerts />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="assistant" element={<Assistant />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<EmptyState title="Page not found" hint="Use the menu to navigate." />} />
          </Route>
        </Routes>
      </AuthProvider>
    </ToastProvider>
  )
}
