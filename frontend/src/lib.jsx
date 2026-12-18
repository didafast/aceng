import axios from 'axios'
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react'
import { ChevronLeft, ChevronRight, Inbox, RefreshCw, X } from 'lucide-react'
export const Session = createContext(null)
export const useSession = () => useContext(Session)
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'X-STTC': '1' },
  withCredentials: true,
  timeout: 15000,
})
export const errorText = (e) =>
  e.response?.data?.message || 'Server tidak dapat dihubungi. Coba lagi.'
export const labels = {
  pending: 'Menunggu Pengambilan',
  confirmed: 'Dipinjam',
  returned: 'Dikembalikan',
  expired: 'Kedaluwarsa',
  cancelled: 'Dibatalkan',
}
export const when = (value) =>
  new Date(value).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' WIB'
export const clock = (h) => String(h).padStart(2, '0') + '.00'
export const day = (d) => new Date(+d + 25200000).toISOString().slice(0, 10)
export function query(values) {
  return new URLSearchParams(
    Object.entries(values).filter(([, v]) => v !== '' && v != null),
  ).toString()
}
export function useData(url, interval = 0) {
  const [version, setVersion] = useState(0)
  const [state, set] = useState({})
  const reload = useCallback(() => setVersion((n) => n + 1), [])
  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    let pending = false
    async function read() {
      if (pending) return
      pending = true
      try {
        const { data } = await api.get(url, { signal: controller.signal })
        set({ data, url })
      } catch (e) {
        if (!axios.isCancel(e)) set({ error: errorText(e), url })
      } finally {
        pending = false
      }
    }
    read()
    if (interval) window.addEventListener('focus', read)
    const timer =
      interval &&
      setInterval(() => {
        if (!document.hidden) read()
      }, interval)
    return () => {
      controller.abort()
      clearInterval(timer)
      window.removeEventListener('focus', read)
    }
  }, [url, version, interval])
  return { ...(url === state.url ? state : {}), reload }
}
export function Load({ state, children }) {
  if (state.error)
    return (
      <div className="empty" role="alert">
        {state.error}
        <button className="outline" onClick={state.reload}>
          <RefreshCw />
          Coba lagi
        </button>
      </div>
    )
  if (state.data == null)
    return <div className="skeleton" aria-label="Memuat data" role="status" />
  return children(state.data)
}
export function Empty({ children }) {
  return (
    <div className="empty">
      <Inbox size={32} />
      {children}
    </div>
  )
}
export function Badge({ status }) {
  return <span className={'badge ' + status}>{labels[status]}</span>
}
export function FilterTabs({ label, options, value, onChange }) {
  return (
    <>
      <select
        className="filterSelect"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
      <div className="tabs filterTabs" role="group" aria-label={label}>
        {options.map(([key, text]) => (
          <button
            key={key}
            aria-pressed={value === key}
            className={value === key ? 'chosen' : ''}
            onClick={() => onChange(key)}
          >
            {text}
          </button>
        ))}
      </div>
    </>
  )
}
export function Pager({ data, onPage }) {
  const pages = Math.ceil(data.total / data.limit)
  if (pages <= 1 && data.page === 1) return null
  return (
    <div className="flex justify-center gap-4 items-center mt-6">
      <button
        className="outline"
        aria-label="Sebelumnya"
        disabled={data.page <= 1}
        onClick={() => onPage(data.page - 1)}
      >
        <ChevronLeft />
      </button>
      {data.page} / {pages}
      <button
        className="outline"
        aria-label="Berikutnya"
        disabled={data.page >= pages}
        onClick={() => onPage(data.page + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  )
}
export function Modal({ title, close, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
      <div className="row mb-5">
        <h2>{title}</h2>
        <button
          type="button"
          className="icon"
          aria-label="Tutup"
          onClick={close}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function useAction() {
  const { toast } = useSession()
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function run(task, message) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await task()
      if (message) toast(message)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return {
    busy,
    run,
    alert: error ? (
      <div role="alert" className="error">
        {error}
      </div>
    ) : null,
  }
}
