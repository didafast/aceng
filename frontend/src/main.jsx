import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  Outlet,
  Navigate,
  useLocation,
} from 'react-router-dom'
import { useEffect, useState, useRef, lazy, Suspense } from 'react'
import {
  House,
  LibraryBig,
  TicketCheck,
  BookOpen,
  LayoutDashboard,
  LogIn,
  UserRound,
  LogOut,
  CheckCircle2,
} from 'lucide-react'
import { api, Session, useSession, useData, clock } from './lib'
import { Home, Catalog, Detail, Guide } from './pages/Catalog'
import { Booking, Ticket, Orders } from './pages/Student'
import { Login, Profile } from './pages/Account'
import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/plus-jakarta-sans/index.css'
import './style.css'
const Admin = lazy(() => import('./pages/Admin'))

export function Brand() {
  return (
    <Link to="/" className="brand">
      <img src="/sttc.png" alt="Logo STT Cipasung" width="46" height="46" />
      <span>
        Perpustakaan<small>STT Cipasung</small>
      </span>
    </Link>
  )
}
function Layout() {
  const { user, logout } = useSession()
  const admin = user?.role === 'admin'
  const { data: rules } = useData('/settings')
  return (
    <>
      <header>
        <div className="wrap navbar">
          <Brand />
          <nav aria-label="Navigasi utama">
            <NavLink to="/">
              <House />
              Beranda
            </NavLink>
            <NavLink to="/katalog">
              <LibraryBig />
              <span>
                Katalog<span className="navExtra"> Buku</span>
              </span>
            </NavLink>
            <NavLink to={admin ? '/admin' : '/reservasi'}>
              {admin ? (
                <>
                  <LayoutDashboard />
                  Dashboard
                </>
              ) : (
                <>
                  <TicketCheck />
                  <span>
                    Reservasi<span className="navExtra"> Saya</span>
                  </span>
                </>
              )}
            </NavLink>
            <NavLink to="/panduan">
              <BookOpen />
              Panduan
            </NavLink>
          </nav>
          <div className="flex gap-2 items-center">
            {user ? (
              <>
                <Link
                  className="outline accountLink"
                  aria-label="Profil saya"
                  to="/profil"
                >
                  <UserRound />
                  <span>
                    {user.full_name === 'Mahasiswa ' + user.nim_nip
                      ? user.nim_nip
                      : user.full_name.split(' ')[0]}
                  </span>
                </Link>
                <button
                  aria-label="Keluar"
                  className="icon desktop"
                  onClick={logout}
                >
                  <LogOut />
                </button>
              </>
            ) : (
              <>
                <Link className="outline signupLink" to="/daftar">
                  Daftar
                </Link>
                <Link className="btn" to="/masuk">
                  <LogIn />
                  Masuk
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        <Outlet />
      </main>
      <footer>
        <div className="wrap row flex-wrap gap-4">
          <div>
            <strong>Perpustakaan STT Cipasung</strong>
            <p>Sekolah Tinggi Teknologi Cipasung • Tasikmalaya</p>
          </div>
          {rules && (
            <span>
              Pengambilan setiap hari, {clock(rules.open)}–{clock(rules.close)}{' '}
              WIB
            </span>
          )}
        </div>
      </footer>
    </>
  )
}
function Guard({ role }) {
  const { user } = useSession()
  const { pathname, search } = useLocation()
  if (!user)
    return <Navigate to="/masuk" state={{ next: pathname + search }} replace />
  if (role && user.role !== role)
    return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />
  return <Outlet />
}
function App() {
  const [user, setUser] = useState(undefined),
    [notice, notify] = useState('')
  const timer = useRef(),
    location = useLocation()
  useEffect(() => {
    if (!notice) return
    const dismiss = () => notify('')
    window.addEventListener('pointerdown', dismiss)
    window.addEventListener('keydown', dismiss)
    return () => {
      window.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('keydown', dismiss)
    }
  }, [notice])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname, location.search])
  function toast(msg) {
    clearTimeout(timer.current)
    notify(msg)
    timer.current = setTimeout(() => notify(''), 3500)
  }
  useEffect(() => {
    const id = api.interceptors.response.use(
      (r) => r,
      (e) => {
        if (e.response?.status === 401 && e.config.url !== '/login')
          setUser(null)
        return Promise.reject(e)
      },
    )
    api
      .get('/me')
      .then((r) => setUser(r.data))
      .catch(() => setUser(null))
    return () => api.interceptors.response.eject(id)
  }, [])
  async function logout() {
    try {
      await api.post('/logout')
      window.location.replace('/')
    } catch {
      toast('Gagal keluar. Coba lagi.')
    }
  }
  if (user === undefined) return <div className="wrap skeleton" />
  return (
    <Session.Provider value={{ user, setUser, toast, logout }}>
      <Suspense fallback={<div className="wrap skeleton" />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="katalog" element={<Catalog />} />
            <Route path="buku/:id" element={<Detail />} />
            <Route path="panduan" element={<Guide />} />
            <Route path="masuk" element={<Login key="login" />} />
            <Route path="daftar" element={<Login key="register" register />} />
            <Route element={<Guard />}>
              <Route path="profil" element={<Profile />} />
            </Route>
            <Route element={<Guard role="mahasiswa" />}>
              <Route path="pesan/:id" element={<Booking />} />
              <Route path="tiket/:code" element={<Ticket />} />
              <Route path="reservasi" element={<Orders />} />
            </Route>
            <Route
              path="*"
              element={
                <div className="empty">
                  Halaman tidak ditemukan.
                  <Link className="btn" to="/">
                    Kembali ke beranda
                  </Link>
                </div>
              }
            />
          </Route>
          <Route element={<Guard role="admin" />}>
            <Route path="/admin/*" element={<Admin />} />
          </Route>
        </Routes>
      </Suspense>
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 />
          {notice}
        </div>
      )}
    </Session.Provider>
  )
}
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
