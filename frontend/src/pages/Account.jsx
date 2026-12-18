import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Eye, EyeOff, LogOut, KeyRound, Pencil, UserRound } from 'lucide-react'
import { api, useSession, useAction, Modal } from '../lib'

function Password({ name, label, isNew = false, placeholder }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="password">
      <label htmlFor={name}>{label}</label>
      <div className="relative">
        <input
          id={name}
          name={name}
          required
          autoComplete={isNew ? 'new-password' : 'current-password'}
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
        />
        <button
          type="button"
          className="icon absolute right-0 top-0"
          aria-label={
            (visible ? 'Sembunyikan ' : 'Tampilkan ') + label.toLowerCase()
          }
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  )
}

export function Login({ register = false }) {
  const { user, setUser } = useSession()
  const { state } = useLocation()
  const action = useAction()
  const [nim, setNim] = useState('')
  const [error, setError] = useState('')
  if (user)
    return (
      <Navigate
        replace
        to={user.role === 'admin' ? '/admin' : state?.next || '/'}
      />
    )
  function submit(event) {
    event.preventDefault()
    if (register && !/^[0-9]{6}$/.test(nim)) {
      setError('NIM harus tepat 6 angka.')
      event.currentTarget.elements.nim_nip.focus()
      return
    }
    const data = Object.fromEntries(new FormData(event.currentTarget))
    action.run(
      async () => {
        const response = await api.post(register ? '/register' : '/login', data)
        setUser(response.data)
      },
      register ? 'Akun berhasil dibuat. Anda sudah masuk.' : 'Berhasil masuk.',
    )
  }
  return (
    <form className="panel stack narrow auth" onSubmit={submit}>
      <img className="mx-auto" width="58" src="/sttc.png" alt="STT Cipasung" />
      <div className="text-center">
        <h1>{register ? 'Daftar Mahasiswa' : 'Masuk Perpustakaan'}</h1>
        <p>
          {register
            ? 'Cukup gunakan NIM dan kata sandi untuk mulai memesan buku.'
            : 'Gunakan akun mahasiswa atau pustakawan STT Cipasung.'}
        </p>
      </div>
      <label>
        {register ? 'NIM' : 'NIM atau NIP'}
        <input
          required
          name="nim_nip"
          autoComplete="username"
          value={nim}
          inputMode={register ? 'numeric' : 'text'}
          maxLength={register ? undefined : 20}
          placeholder={register ? 'Masukkan 6 angka' : 'Masukkan nomor induk'}
          aria-invalid={Boolean(error)}
          aria-describedby={register ? 'nimInfo' : undefined}
          onChange={(e) => {
            setNim(e.target.value)
            setError('')
          }}
        />
        {register && (
          <small
            id="nimInfo"
            className={error ? 'danger' : ''}
            role={error ? 'alert' : undefined}
          >
            {error || 'Gunakan 6 angka, termasuk angka nol di awal.'}
          </small>
        )}
      </label>
      <Password
        name="password"
        label="Kata sandi"
        isNew={register}
        placeholder={register ? 'Buat kata sandi' : 'Masukkan kata sandi'}
      />
      {action.alert}
      <button className="btn" disabled={action.busy}>
        {action.busy ? 'Memproses…' : register ? 'Daftar' : 'Masuk'}
      </button>
      <div className="auth-switch">
        {register ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
        <Link
          className="textlink"
          replace
          state={state}
          to={register ? '/masuk' : '/daftar'}
        >
          {register ? 'Masuk' : 'Daftar'}
        </Link>
      </div>
      <Link className="textlink self-center" to="/katalog">
        Lihat katalog tanpa masuk
      </Link>
    </form>
  )
}

function AccountDialog({ mode, close }) {
  const { user, setUser } = useSession()
  const action = useAction()
  const password = mode === 'password'
  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(form))
    action.run(
      async () => {
        const response = password
          ? await api.put('/me/password', data)
          : await api.patch('/me', data)
        setUser(response.data)
        close()
      },
      password
        ? 'Kata sandi diubah. Sesi di perangkat lain telah berakhir.'
        : 'Nama berhasil diperbarui.',
    )
  }
  return (
    <Modal title={password ? 'Ganti kata sandi' : 'Ubah nama'} close={close}>
      <form className="stack" onSubmit={submit}>
        {password ? (
          <>
            <input type="hidden" autoComplete="username" value={user.nim_nip} />
            <Password
              name="current_password"
              label="Kata sandi lama"
              placeholder="Masukkan kata sandi saat ini"
            />
            <Password
              name="new_password"
              label="Kata sandi baru"
              placeholder="Masukkan kata sandi baru"
              isNew
            />
            <p>Setelah disimpan, perangkat lain perlu masuk lagi.</p>
          </>
        ) : (
          <label>
            Nama lengkap
            <input
              required
              name="full_name"
              autoComplete="name"
              maxLength={100}
              defaultValue={user.full_name}
            />
          </label>
        )}
        {action.alert}
        <button className="btn" disabled={action.busy}>
          {action.busy ? 'Menyimpan…' : 'Simpan perubahan'}
        </button>
      </form>
    </Modal>
  )
}
export function Profile() {
  const { user, logout } = useSession()
  const [mode, setMode] = useState(null)
  const admin = user.role === 'admin'
  return (
    <div className="panel stack narrow profile">
      <h1>Profil Saya</h1>
      <div className="identity">
        <span className="tile tone3">
          <UserRound />
        </span>
        <div>
          <h3>{user.full_name}</h3>
          <p>{admin ? 'Pustakawan' : 'Mahasiswa'}</p>
        </div>
        <button
          className="icon"
          aria-label="Ubah nama"
          onClick={() => setMode('name')}
        >
          <Pencil />
        </button>
      </div>
      <dl>
        {[
          [admin ? 'NIP' : 'NIM', user.nim_nip],
          ['Email', user.email],
          ['Telepon', user.phone_number],
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      <Link className="btn" to={admin ? '/admin' : '/reservasi'}>
        {admin ? 'Dashboard' : 'Reservasi Saya'}
      </Link>
      <button className="outline" onClick={() => setMode('password')}>
        <KeyRound />
        Ganti kata sandi
      </button>
      <button className="outline danger" onClick={logout}>
        <LogOut />
        Keluar
      </button>
      {mode && <AccountDialog mode={mode} close={() => setMode(null)} />}
    </div>
  )
}
