import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom'
import {
  BookOpen,
  LibraryBig,
  Layers,
  Monitor,
  Factory,
  Sigma,
  Atom,
  ChartNoAxesCombined,
  Globe2,
  ArrowRight,
  ChevronRight,
  CalendarDays,
  TicketCheck,
  Search,
  MapPin,
  BookCheck,
} from 'lucide-react'
import {
  useData,
  Load,
  Pager,
  query,
  useSession,
  api,
  useAction,
  clock,
} from '../lib'
import {
  Cover,
  Grid,
  Stock,
  SearchForm,
  StockFilter,
} from '../components/Books'
const icons = [Monitor, Factory, Sigma, Atom, ChartNoAxesCombined, Globe2]
function Categories() {
  const cats = useData('/categories')
  return (
    <section>
      <h2>Jelajahi Kategori</h2>
      <Load state={cats}>
        {(items) => (
          <div className="cats">
            {items.map((c, i) => {
              const Icon = icons[i % 6]
              return (
                <Link
                  key={c.category_id}
                  to={'/katalog?category=' + c.category_id}
                >
                  <span className={'tile tone' + (i % 6)}>
                    <Icon />
                  </span>
                  <div>
                    {c.category_name}
                    <small>{c._count.books} judul</small>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </Load>
    </section>
  )
}
function Shelf({ available = false }) {
  const filter = available ? 'stock=yes&order=stock' : 'order=new'
  const books = useData('/books?limit=6&' + filter, 15000)
  return (
    <section>
      <div className="row">
        <h2>{available ? 'Buku Tersedia' : 'Koleksi Terbaru'}</h2>
        <Link className="textlink" to={'/katalog?' + filter}>
          Lihat semua <ArrowRight />
        </Link>
      </div>
      <Load state={books}>{(data) => <Grid items={data.items} />}</Load>
    </section>
  )
}
export function Home() {
  const navigate = useNavigate(),
    stats = useData('/stats', 15000)
  return (
    <>
      <div className="hero">
        <img
          src="/kampus-sttc.png"
          fetchPriority="high"
          alt="Gedung dan halaman STT Cipasung"
        />
        <div className="heroText">
          <div className="eyebrow">
            <BookOpen size={17} />
            Perpustakaan STT Cipasung
          </div>
          <h1>
            Temukan Buku,
            <br />
            <span>Perluas Wawasan.</span>
          </h1>
          <p>
            Jelajahi koleksi perpustakaan kampus dan reservasi buku pilihanmu
            sebelum berkunjung.
          </p>
          <SearchForm submit={(q) => navigate('/katalog?' + query({ q }))} />
          <div className="stats">
            {[
              [LibraryBig, 'titles', 'Judul Buku'],
              [Layers, 'total', 'Eksemplar'],
              [BookCheck, 'stock', 'Tersedia'],
            ].map(([Icon, key, text]) => (
              <div key={key}>
                <Icon />
                <div>
                  <b>{stats.data?.[key] ?? '–'}</b>
                  <small>{text}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Categories />
      <Shelf />
      <Shelf available />
      <Guide compact />
    </>
  )
}
export function Guide({ compact = false }) {
  const rules = useData('/settings')
  return (
    <section className="guide">
      <h2>Cara Reservasi Buku</h2>
      <div className="grid gap-5 md:grid-cols-3">
        {[
          [
            Search,
            'Cari buku',
            'Periksa stok dan lokasi rak di katalog. Masuk dengan NIM atau daftar memakai NIM enam angka dan kata sandi.',
          ],
          [
            CalendarDays,
            'Pilih jadwal',
            'Tekan Reservasi Sekarang, pilih tanggal dan jam pengambilan, lalu konfirmasi pesanan.',
          ],
          [
            TicketCheck,
            'Tunjukkan tiket',
            'Bawa kartu mahasiswa dan e-tiket ke meja layanan sebelum tenggat. Peminjaman mulai saat buku diserahkan.',
          ],
        ].map(([Icon, title, text], i) => (
          <article className="panel" key={title}>
            <Icon className="teal mb-4" />
            <h3>
              {i + 1}. {title}
            </h3>
            <p className="mt-2">{text}</p>
          </article>
        ))}
      </div>
      {!compact && (
        <Load state={rules}>
          {(r) => (
            <article className="panel mt-5 stack">
              <h3>Jam layanan dan ketentuan</h3>
              <p>
                Pesan kapan saja. Ambil buku setiap hari pukul {clock(r.open)}–
                {clock(r.close)} WIB. Batas pengambilan adalah {r.grace} menit
                setelah jadwal atau saat layanan tutup, mana yang lebih dulu.
              </p>
              <p>
                Kuota {r.quota} buku mencakup pesanan yang menunggu dan buku
                yang sedang dipinjam. Satu tiket berlaku untuk satu eksemplar.
                Batalkan pesanan yang belum diambil melalui Reservasi Saya.
                Tiket yang melewati tenggat otomatis kedaluwarsa.
              </p>
              <Link to="/katalog" className="btn self-start">
                Buka katalog <ArrowRight />
              </Link>
            </article>
          )}
        </Load>
      )}
    </section>
  )
}
export function Catalog() {
  const [params, set] = useSearchParams()
  const {
    q = '',
    stock = '',
    category = '',
    order = 'new',
    page = '1',
  } = Object.fromEntries(params)
  const state = { q, stock, category, order, page }
  const books = useData('/books?' + query(state), 12000),
    cats = useData('/categories')
  const update = (patch) => set(query({ ...state, page: 1, ...patch }))
  return (
    <>
      <h1>Katalog Buku</h1>
      <div className="filters">
        <SearchForm value={q} submit={(q) => update({ q })} />
        <StockFilter value={stock} onChange={(stock) => update({ stock })} />
        <select
          aria-label="Urutkan"
          value={order}
          onChange={(e) => update({ order: e.target.value })}
        >
          <option value="new">Terbaru</option>
          <option value="title">Judul A–Z</option>
          <option value="stock">Stok terbanyak</option>
        </select>
      </div>
      <div className="tabs">
        {[
          { category_id: '', category_name: 'Semua kategori' },
          ...(cats.data || []),
        ].map((c) => (
          <button
            className={category === String(c.category_id) ? 'chosen' : ''}
            key={c.category_id}
            onClick={() => update({ category: c.category_id })}
          >
            {c.category_name}
          </button>
        ))}
      </div>
      <Load state={books}>
        {(data) => (
          <>
            <div className="row mb-4">
              <p>
                {data.total} judul {q && 'untuk “' + q + '”'}
              </p>
              <button className="textlink" onClick={() => set({})}>
                Atur ulang
              </button>
            </div>
            <Grid items={data.items} />
            <Pager data={data} onPage={(page) => update({ page })} />
          </>
        )}
      </Load>
    </>
  )
}
function Reviews({ book, reload }) {
  const { user } = useSession(),
    action = useAction(),
    reviews = book.reviews
  return (
    <section className="panel stack">
      <h2>Ulasan Peminjam</h2>
      {reviews.length ? (
        <b>
          ★{' '}
          {(reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(
            1,
          )}{' '}
          dari 5 · {reviews.length} ulasan
        </b>
      ) : (
        <p>Belum ada ulasan.</p>
      )}
      {reviews.map((r) => (
        <div className="line" key={r.user_id}>
          <strong>{r.user.full_name}</strong>{' '}
          <span className="amber">{'★'.repeat(r.rating)}</span>
          <p>{r.comment}</p>
        </div>
      ))}
      {user?.role === 'mahasiswa' && (
        <details>
          <summary>Tulis atau perbarui ulasan setelah pengembalian</summary>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const f = e.target
              action.run(async () => {
                await api.post('/books/' + book.book_id + '/reviews', {
                  rating: +f.rating.value,
                  comment: f.comment.value,
                })
                f.reset()
                reload()
              }, 'Ulasan tersimpan.')
            }}
          >
            <select name="rating" aria-label="Rating">
              {[5, 4, 3, 2, 1].map((i) => (
                <option key={i} value={i}>
                  {i} bintang
                </option>
              ))}
            </select>
            <textarea
              required
              name="comment"
              maxLength={800}
              aria-label="Ulasan"
              placeholder="Bagikan pendapatmu tentang buku ini"
            />
            {action.alert}
            <button disabled={action.busy} className="btn self-start">
              Kirim ulasan
            </button>
          </form>
        </details>
      )}
    </section>
  )
}
export function Detail() {
  const { id } = useParams(),
    book = useData('/books/' + id, 10000),
    { user } = useSession(),
    nav = useNavigate()
  return (
    <>
      <Link className="textlink mb-4" to="/katalog">
        Katalog Buku <ChevronRight /> Detail Buku
      </Link>
      <Load state={book}>
        {(b) => (
          <>
            <div className="panel detail">
              <div className="jacket">
                <Cover book={b} />
              </div>
              <div className="stack">
                <div>
                  <span className="teal font-semibold">
                    {b.category.category_name}
                  </span>
                  <h1 className="my-2">{b.title}</h1>
                  <p>{b.author}</p>
                </div>
                <div className="info">
                  <Stock book={b} />{' '}
                  <b>
                    {b.available_copies} dari {b.total_copies} eksemplar
                    tersedia
                  </b>
                  <span>
                    <MapPin size={17} /> Rak {b.shelf_location}
                  </span>
                </div>
                <dl>
                  {[
                    ['ISBN', b.isbn],
                    ['Penerbit', b.publisher],
                    ['Tahun terbit', b.publication_year],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <div>
                  <h3>Tentang buku</h3>
                  <p className="mt-2">{b.description}</p>
                </div>
                {user?.role === 'admin' ? (
                  <Link className="btn" to="/admin/buku">
                    Kelola buku
                  </Link>
                ) : (
                  <div className="stickyAction">
                    <button
                      className="btn w-full"
                      disabled={!b.available_copies}
                      onClick={() => nav('/pesan/' + id)}
                    >
                      <CalendarDays />
                      {b.available_copies ? 'Reservasi Sekarang' : 'Stok habis'}
                    </button>
                  </div>
                )}
              </div>
            </div>
            <Reviews book={b} reload={book.reload} />
          </>
        )}
      </Load>
    </>
  )
}
