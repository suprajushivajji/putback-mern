import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { CircleCheck, CircleX, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const dismiss = useCallback((id) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])
  const notify = useCallback((message, type = 'success') => {
    const id = crypto.randomUUID()
    setItems((current) => [...current, { id, message, type }])
    window.setTimeout(() => dismiss(id), 4500)
  }, [dismiss])
  const value = useMemo(() => ({
    success: (message) => notify(message, 'success'),
    error: (message) => notify(message, 'error'),
    info: (message) => notify(message, 'info'),
  }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-relevant="additions removals">
        {items.map((item) => {
          const Icon = item.type === 'error' ? CircleX : item.type === 'info' ? Info : CircleCheck
          return (
            <div className={`toast toast-${item.type}`} key={item.id} role={item.type === 'error' ? 'alert' : 'status'}>
              <Icon size={17} aria-hidden="true" />
              <span>{item.message}</span>
              <button type="button" className="icon-button toast-close" aria-label="Dismiss notification" onClick={() => dismiss(item.id)}>
                <X size={15} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}
