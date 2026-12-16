import { BrowserRouter, Route, Routes } from 'react-router-dom'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="*"
          element={
            <main className="min-h-screen bg-graphite-950 px-6 py-16 text-center text-slate-100">
              <p className="font-mono text-sm text-emerald-400">PUTBACK</p>
              <h1 className="mt-4 text-3xl font-semibold">Environment ready</h1>
              <p className="mt-3 text-slate-400">
                Product screens are intentionally deferred to the next phase.
              </p>
            </main>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App
