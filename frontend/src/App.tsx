import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Layout } from './components/layout/Layout'
import { Dashboard } from './pages/Dashboard'
import { Views } from './pages/Views'
import { Integrations } from './pages/Integrations'
import { Tenants } from './pages/Tenants'
import { Schedules } from './pages/Schedules'
import { Executions } from './pages/Executions'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 5_000 },
  },
})

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/views" element={<Views />} />
            <Route path="/integrations" element={<Integrations />} />
            <Route path="/tenants" element={<Tenants />} />
            <Route path="/schedules" element={<Schedules />} />
            <Route path="/executions" element={<Executions />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
