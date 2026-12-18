import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Printer, ArrowLeft, TicketCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import {
  api,
  useAction,
  Load,
  useData,
  Modal,
  Pager,
  Empty,
  when,
  day,
  clock,
  Badge,
} from '../lib'
import { Cover } from '../components/Books'
function Summary({ book }) {
  return (
    <div className="summary">
      <Cover book={book} />
      <div>
        <h3>{book.title}</h3>
        <p>{book.author}</p>
        <b>Rak {book.shelf_location}</b>
      </div>
    </div>
  )
}
export function Booking() {
  const { id } = useParams(),
    book = useData('/books/' + id, 10000),
    quota = useData('/quota', 10000)
  return (
    <Load state={book}>
      {(b) => (
        <Load state={quota}>{(r) => <BookingForm book={b} rules={r} />}</Load>
      )}
    </Load>
  )
}
function BookingForm({ book, rules }) {
  const nav = useNavigate(),
    action = useAction()
  const { open, close, quota, grace, used } = rules,
    remaining = Math.max(0, quota - used)
  const now = new Date(rules.now),
    today = day(now)
  const [date, setDate] = useState(day(new Date(+now + 86400000))),
    [hour, setHour] = useState('')
  const slots = Array.from({ length: close - open }, (_, i) => open + i).filter(
    (h) =>
      date &&
      new Date(date + 'T' + clock(h).replace('.', ':') + ':00+07:00') > now,
  )
  const valid = hour !== '' && slots.includes(+hour)
  const deadline = Math.min(close * 60, Number(hour) * 60 + grace)
  function submit(e) {
    e.preventDefault()
    const notes = e.target.notes.value
    action.run(async () => {
      const { data } = await api.post('/reservations', {
        book_id: book.book_id,
        date,
        hour: +hour,
        notes,
      })
      nav('/tiket/' + data.booking_code, { replace: true })
    }, 'Reservasi berhasil. Simpan tiketmu.')
  }
  return (
    <>
      <Link className="textlink mb-3" to={'/buku/' + book.book_id}>
        <ArrowLeft /> Detail buku
      </Link>
      <h1>Form Reservasi</h1>
      <form onSubmit={submit} className="split mt-6">
        <div className="stack panel">
          <Summary book={book} />
          <div className="info">
            <strong>
              Sisa kuota {remaining} dari {quota} buku
            </strong>
            <p>
              Setiap hari, {clock(open)}–{clock(close)} WIB
            </p>
          </div>
          <label>
            Tanggal pengambilan
            <input
              required
              type="date"
              min={today}
              value={date}
              onChange={(e) => {
                setDate(e.target.value)
                setHour('')
              }}
            />
          </label>
          <label>
            Jam pengambilan
            <select
              required
              value={hour}
              onChange={(e) => setHour(e.target.value)}
            >
              <option value="">Pilih jam ambil</option>
              {slots.map((h) => (
                <option key={h} value={h}>
                  {clock(h)} WIB
                </option>
              ))}
            </select>
          </label>
          {date && !slots.length && (
            <p className="amber">Tidak ada jam tersisa. Pilih tanggal lain.</p>
          )}
          <label>
            Catatan tambahan (opsional)
            <textarea name="notes" maxLength={500} />
          </label>
        </div>
        <div className="panel stack self-start">
          <h2>Ringkasan Reservasi</h2>
          <p>{book.title} · 1 eksemplar</p>
          <b>
            {valid
              ? when(date + 'T' + clock(+hour).replace('.', ':') + ':00+07:00')
              : 'Pilih jadwal pengambilan'}
          </b>
          {valid && (
            <p className="warning">
              Ambil sebelum pukul{' '}
              {String(Math.floor(deadline / 60)).padStart(2, '0')}.
              {String(deadline % 60).padStart(2, '0')} WIB pada hari yang sama.
            </p>
          )}
          {action.alert}
          <button
            className="btn"
            disabled={
              !remaining || !book.available_copies || !valid || action.busy
            }
          >
            {!remaining
              ? 'Kuota penuh'
              : !book.available_copies
                ? 'Stok habis'
                : 'Konfirmasi Reservasi'}
          </button>
        </div>
      </form>
    </>
  )
}
export function Ticket() {
  const { code } = useParams(),
    ticket = useData('/reservations/' + code, 10000)
  return (
    <Load state={ticket}>
      {(r) => (
        <div className="ticket stack panel text-center">
          <h1>E-Tiket Reservasi</h1>
          <Badge status={r.status} />
          <QRCodeSVG
            value={r.booking_code}
            level="M"
            marginSize={4}
            size={190}
            className="mx-auto"
          />
          <h2 className="tracking-wide code">{r.booking_code}</h2>
          <h3>{r.book.title}</h3>
          <dl className="text-left">
            {[
              ['Nama', r.user.full_name],
              ['NIM', r.user.nim_nip],
              ['Lokasi rak', r.book.shelf_location],
              ['Jadwal', when(r.pickup_at)],
              ['Batas ambil', when(r.pickup_deadline)],
              ['Diambil', r.confirmed_at && when(r.confirmed_at)],
              ['Dikembalikan', r.returned_at && when(r.returned_at)],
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
          {r.status === 'pending' ? (
            <p className="warning">
              Tunjukkan tiket dan kartu mahasiswa di meja layanan sebelum batas
              pengambilan. Buku baru tercatat dipinjam setelah diserahkan.
            </p>
          ) : r.status === 'confirmed' ? (
            <p className="info">
              Saat mengembalikan buku, tunjukkan kode ini kepada pustakawan.
            </p>
          ) : (
            <p>Tiket ini tidak berlaku lagi untuk pengambilan.</p>
          )}
          <button className="btn" onClick={() => window.print()}>
            <Printer />
            Cetak tiket / Simpan PDF
          </button>
          <Link className="textlink self-center" to="/reservasi">
            Reservasi Saya
          </Link>
        </div>
      )}
    </Load>
  )
}
export function Orders() {
  const [tab, setTab] = useState('active'),
    [page, setPage] = useState(1),
    [cancel, set] = useState(null)
  const orders = useData(
      '/reservations?status=' + tab + '&page=' + page,
      10000,
    ),
    action = useAction()
  return (
    <>
      <h1>Reservasi Saya</h1>
      <div className="tabs orderTabs">
        {[
          ['active', 'Aktif'],
          ['closed', 'Riwayat'],
        ].map(([key, label]) => (
          <button
            aria-pressed={tab === key}
            className={tab === key ? 'chosen' : ''}
            key={key}
            onClick={() => {
              setTab(key)
              setPage(1)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <Load state={orders}>
        {(data) => (
          <div className="stack">
            {!data.items.length && (
              <Empty>
                Belum ada transaksi di sini.
                <Link className="btn" to="/katalog">
                  Jelajahi katalog
                </Link>
              </Empty>
            )}
            {data.items.map((r) => (
              <article key={r.booking_code} className="panel orderCard">
                <Link to={'/buku/' + r.book_id}>
                  <Summary book={r.book} />
                </Link>
                <div className="orderDetails">
                  <div className="orderStatus">
                    <Badge status={r.status} />
                    <span>{r.booking_code}</span>
                  </div>
                  <dl>
                    <div>
                      <dt>Jadwal</dt>
                      <dd>{when(r.pickup_at)}</dd>
                    </div>
                    {r.confirmed_at && (
                      <div>
                        <dt>Diambil</dt>
                        <dd>{when(r.confirmed_at)}</dd>
                      </div>
                    )}
                    {r.returned_at && (
                      <div>
                        <dt>Kembali</dt>
                        <dd>{when(r.returned_at)}</dd>
                      </div>
                    )}
                    {!r.confirmed_at && r.status !== 'cancelled' && (
                      <div>
                        <dt>Batas ambil</dt>
                        <dd>{when(r.pickup_deadline)}</dd>
                      </div>
                    )}
                  </dl>
                  {r.status === 'pending' && (
                    <p>Tunjukkan tiket dan KTM saat ambil buku.</p>
                  )}
                  {r.status === 'confirmed' && (
                    <p>
                      Serahkan buku ke pustakawan untuk menyelesaikan pinjaman.
                    </p>
                  )}
                </div>
                <div className="orderActions">
                  <Link className="btn" to={'/tiket/' + r.booking_code}>
                    <TicketCheck />
                    Lihat tiket
                  </Link>
                  {r.status === 'pending' && (
                    <button className="outline danger" onClick={() => set(r)}>
                      Batalkan
                    </button>
                  )}
                </div>
              </article>
            ))}
            <Pager data={data} onPage={setPage} />
          </div>
        )}
      </Load>
      {cancel && (
        <Modal title="Batalkan reservasi?" close={() => set(null)}>
          <div className="stack">
            <p>
              Buku <b>{cancel.book.title}</b> akan kembali tersedia untuk
              mahasiswa lain.
            </p>
            {action.alert}
            <button
              className="btn"
              disabled={action.busy}
              onClick={() =>
                action.run(async () => {
                  await api.post(
                    '/reservations/' + cancel.booking_code + '/cancel',
                  )
                  set(null)
                  orders.reload()
                }, 'Reservasi dibatalkan.')
              }
            >
              Ya, batalkan
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
