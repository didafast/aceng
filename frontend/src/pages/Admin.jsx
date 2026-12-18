import { useState, useEffect, useRef } from 'react'
import {
  NavLink,
  Routes,
  Route,
  Navigate,
  Link,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import {
  LayoutDashboard,
  Library,
  Tags,
  CalendarDays,
  BookUp,
  BookDown,
  History,
  Settings,
  LogOut,
  Menu,
  ScanLine,
  Search,
  X,
} from 'lucide-react'
import { Brand } from '../main'
import {
  api,
  useAction,
  useData,
  Load,
  Empty,
  Pager,
  FilterTabs,
  useSession,
  Badge,
  labels,
  Modal,
  query,
  when,
} from '../lib'
import { Inventory, Preferences } from './Inventory'
import './admin.css'

const menu = [
  ['', 'Dashboard', LayoutDashboard],
  ['buku', 'Data Buku', Library],
  ['kategori', 'Kategori Buku', Tags],
  ['reservasi', 'Reservasi', CalendarDays],
  ['peminjaman', 'Peminjaman', BookUp],
  ['pengembalian', 'Pengembalian', BookDown],
  ['riwayat', 'Riwayat Sirkulasi', History],
  ['pengaturan', 'Pengaturan', Settings],
]
export default function Admin() {
  const { user, logout } = useSession(),
    [show, set] = useState(false)
  useEffect(() => {
    if (!show) return
    const desktop = window.matchMedia('(min-width: 941px)')
    const close = () => set(false)
    const escape = (event) => {
      if (event.key === 'Escape') close()
    }
    desktop.addEventListener('change', close)
    window.addEventListener('keydown', escape)
    return () => {
      desktop.removeEventListener('change', close)
      window.removeEventListener('keydown', escape)
    }
  }, [show])
  return (
    <div className="admin">
      {show && (
        <button
          aria-label="Tutup latar menu"
          tabIndex={-1}
          className="shade"
          onClick={() => set(false)}
        />
      )}
      <aside className={show ? 'visible' : ''}>
        <div className="row">
          <Brand />
          <button
            className="mobile icon"
            aria-label="Tutup menu"
            onClick={() => set(false)}
          >
            <X />
          </button>
        </div>
        <small>PUSTAKAWAN</small>
        {menu.map(([key, label, Icon]) => (
          <NavLink
            key={key}
            end
            to={'/admin' + (key ? '/' + key : '')}
            onClick={() => set(false)}
          >
            <Icon />
            {label}
          </NavLink>
        ))}
        <button className="sideLogout" onClick={logout}>
          <LogOut />
          Keluar
        </button>
      </aside>
      <main>
        <div className="row adminbar">
          <button
            className="mobile icon"
            aria-expanded={show}
            aria-label="Menu"
            onClick={() => set(!show)}
          >
            {show ? <X /> : <Menu />}
          </button>
          <Link to="/">Perpustakaan STT Cipasung</Link>
          <strong className="mobile">Pustakawan</strong>
          <Link to="/profil">{user.full_name}</Link>
        </div>
        <div className="content">
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="buku" element={<Inventory key="book" />} />
            <Route
              path="kategori"
              element={<Inventory key="cat" categories />}
            />
            {menu.slice(3, 7).map(([key, title]) => (
              <Route
                key={key}
                path={key}
                element={<Records key={key} mode={key} title={title} />}
              />
            ))}
            <Route path="pengaturan" element={<Preferences />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}
function Scanner({ onRead, close }) {
  const video = useRef(),
    [error, set] = useState(false)
  useEffect(() => {
    let stream,
      timer,
      done = false
    async function start() {
      try {
        const { default: jsQR } = await import('jsqr')
        if (done) return
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 720 },
          },
        })
        if (done) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const v = video.current
        v.srcObject = stream
        await v.play()
        if (done) return
        const c = document.createElement('canvas'),
          ctx = c.getContext('2d', { willReadFrequently: true })
        timer = setInterval(() => {
          if (!v.videoWidth) return
          c.width = v.videoWidth
          c.height = v.videoHeight
          ctx.drawImage(v, 0, 0)
          const qr = jsQR(
            ctx.getImageData(0, 0, c.width, c.height).data,
            c.width,
            c.height,
          )
          if (qr && /^RES-\d{6}-\d{3,9}$/.test(qr.data)) {
            clearInterval(timer)
            onRead(qr.data)
          }
        }, 250)
      } catch {
        set(true)
      }
    }
    start()
    return () => {
      done = true
      clearInterval(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])
  return (
    <Modal title="Pindai tiket" close={close}>
      {error ? (
        <p>
          Kamera tidak tersedia. Gunakan HTTPS atau localhost, izinkan akses
          kamera, atau ketik kode tiket.
        </p>
      ) : (
        <>
          <video ref={video} muted playsInline />
          <p>Arahkan kamera ke kode QR tiket.</p>
        </>
      )}
    </Modal>
  )
}
function Lookup({ submit, value = '', codeOnly = false }) {
  const [scan, set] = useState(false)
  return (
    <div className="lookup">
      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault()
          submit(e.target.q.value.trim())
        }}
      >
        <Search />
        <input
          name="q"
          key={value}
          required={codeOnly}
          maxLength={200}
          defaultValue={value}
          placeholder={codeOnly ? 'Kode booking' : 'Kode, NIM, nama, buku'}
          aria-label="Cari transaksi"
        />
        <button className="btn">Cari</button>
      </form>
      <button className="outline" onClick={() => set(true)}>
        <ScanLine />
        Pindai QR
      </button>
      {scan && (
        <Scanner
          close={() => set(false)}
          onRead={(code) => {
            set(false)
            submit(code)
          }}
        />
      )}
    </div>
  )
}
function Dashboard() {
  const nav = useNavigate(),
    dash = useData('/dashboard', 15000),
    stats = useData('/stats', 15000)
  return (
    <>
      <h1>Dashboard</h1>
      <Lookup
        codeOnly
        submit={(q) => nav('/admin/reservasi?' + query({ q }))}
      />
      <Load state={stats}>
        {(s) => (
          <Load state={dash}>
            {({ recent, counts, chart }) => {
              const max = Math.max(1, ...chart.flatMap((d) => d.values))
              return (
                <div className="stack">
                  <div className="metrics">
                    {[
                      ['Total judul', s.titles],
                      ['Total eksemplar', s.total],
                      ['Tersedia', s.stock],
                      ['Reservasi aktif', counts.pending],
                      ['Dipinjam', counts.confirmed],
                      ['Dikembalikan', counts.returned],
                      ['Kedaluwarsa', counts.expired],
                      ['Dibatalkan', counts.cancelled],
                    ].map(([k, v]) => (
                      <div key={k} className="metric">
                        {k}
                        <h2>{v || 0}</h2>
                      </div>
                    ))}
                  </div>
                  <section className="panel">
                    <h2>Sirkulasi 7 Hari Terakhir</h2>
                    <div className="legend">
                      {['Dipesan', 'Dipinjam', 'Dikembalikan'].map((t) => (
                        <span key={t}>{t}</span>
                      ))}
                    </div>
                    <div className="chart">
                      {chart.map((d) => (
                        <div key={d.day}>
                          <div>
                            {d.values.map((n, i) => (
                              <span
                                key={i}
                                style={{ height: (n / max) * 100 + 2 + 'px' }}
                              >
                                {n || ''}
                              </span>
                            ))}
                          </div>
                          {d.day.slice(8)}/{d.day.slice(5, 7)}
                        </div>
                      ))}
                    </div>
                  </section>
                  <div className="row">
                    <h2>Aktivitas Terbaru</h2>
                    <Link className="textlink" to="riwayat">
                      Lihat semua
                    </Link>
                  </div>
                  <Transactions rows={recent} reload={dash.reload} />
                </div>
              )
            }}
          </Load>
        )}
      </Load>
    </>
  )
}
function Records({ mode, title }) {
  const [params, set] = useSearchParams()
  const fixed = mode === 'pengembalian'
  const q = params.get('q') || '',
    page = params.get('page') || 1,
    status = fixed
      ? 'confirmed'
      : (params.get('status') ??
        (mode === 'peminjaman'
          ? 'active'
          : mode === 'reservasi' && !q
            ? 'pending'
            : ''))
  const entries = useData('/reservations?' + query({ status, q, page }), 10000)
  return (
    <>
      <h1>{title}</h1>
      <Lookup value={q} submit={(q) => set(query({ q }))} />
      {fixed ? (
        <p className="mb-4">
          Cari pinjaman aktif dan buka detail untuk mencatat pengembalian.
        </p>
      ) : (
        <FilterTabs
          label="Status transaksi"
          value={status}
          onChange={(status) => set({ q, status })}
          options={
            mode === 'peminjaman'
              ? [
                  ['active', 'Semua aktif'],
                  ['pending', 'Siap diserahkan'],
                  ['confirmed', 'Sedang dipinjam'],
                ]
              : [['', 'Semua'], ...Object.entries(labels)]
          }
        />
      )}
      <Load state={entries}>
        {(data) => (
          <>
            <Transactions rows={data.items} reload={entries.reload} />
            <Pager data={data} onPage={(page) => set({ q, status, page })} />
          </>
        )}
      </Load>
    </>
  )
}
function Transactions({ rows, reload }) {
  const [code, set] = useState('')
  return (
    <>
      {rows.length ? (
        <div className="tablebox circulation">
          <table>
            <thead>
              <tr>
                {[
                  'Kode booking',
                  'Pemesan',
                  'Buku',
                  'Jadwal',
                  'Status',
                  'Tindakan',
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.booking_code}>
                  <td data-label="Kode">{r.booking_code}</td>
                  <td data-label="Pemesan">
                    {r.user.full_name}
                    <small>{r.user.nim_nip}</small>
                  </td>
                  <td data-label="Buku">
                    {r.book.title}
                    <small>Rak {r.book.shelf_location}</small>
                  </td>
                  <td data-label="Jadwal">{when(r.pickup_at)}</td>
                  <td data-label="Status">
                    <Badge status={r.status} />
                  </td>
                  <td>
                    <button
                      className="textlink"
                      onClick={() => set(r.booking_code)}
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>Tidak ada transaksi yang sesuai. Periksa kode dan filter.</Empty>
      )}
      {code && (
        <Verify
          code={code}
          close={() => {
            set('')
            reload()
          }}
        />
      )}
    </>
  )
}
function Verify({ code, close }) {
  const item = useData('/reservations/' + code, 5000),
    action = useAction()
  return (
    <Modal title={code} close={close}>
      <Load state={item}>
        {(r) => {
          const confirm = r.status === 'pending'
          function submit(e) {
            e.preventDefault()
            const nim_nip = e.target.nim_nip?.value
            action.run(
              async () => {
                await api.post(
                  '/reservations/' + code + (confirm ? '/confirm' : '/return'),
                  { nim_nip },
                )
                close()
              },
              confirm ? 'Pengambilan dicatat.' : 'Buku dikembalikan.',
            )
          }
          return (
            <form className="stack" onSubmit={submit}>
              <h3>{r.book.title}</h3>
              <Badge status={r.status} />
              <dl>
                {[
                  ['Pemesan', r.user.full_name],
                  [
                    'NIM',
                    confirm
                      ? r.user.nim_nip.slice(0, 4) + '••••'
                      : r.user.nim_nip,
                  ],
                  ['Rak', r.book.shelf_location],
                  ['Dipesan', when(r.reserved_at)],
                  ['Jadwal', when(r.pickup_at)],
                  ['Tenggat', when(r.pickup_deadline)],
                  ['Diambil', r.confirmed_at && when(r.confirmed_at)],
                  ['Kembali', r.returned_at && when(r.returned_at)],
                  ['Catatan', r.notes],
                ]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
              </dl>
              {confirm && (
                <label>
                  NIM pada kartu mahasiswa
                  <input
                    required
                    name="nim_nip"
                    placeholder="Cocokkan identitas sebelum menyerahkan buku"
                  />
                </label>
              )}
              {action.alert}
              {(confirm || r.status === 'confirmed') && (
                <button className="btn" disabled={action.busy}>
                  {confirm
                    ? 'Konfirmasi pengambilan'
                    : 'Konfirmasi pengembalian'}
                </button>
              )}
            </form>
          )
        }}
      </Load>
    </Modal>
  )
}
