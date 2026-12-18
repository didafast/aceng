import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import {
  api,
  Load,
  useAction,
  useData,
  query,
  Modal,
  Empty,
  Pager,
} from '../lib'
import { StockFilter, SearchForm } from '../components/Books'

export function Inventory({ categories = false }) {
  const [filter, set] = useState({ page: 1 }),
    [modal, open] = useState(null)
  const names = useData('/categories')
  const books = useData(categories ? null : '/books?' + query(filter))
  const update = (patch) => set({ ...filter, page: 1, ...patch })
  const label = categories ? 'Kategori' : 'Buku'
  function close(refresh) {
    open(null)
    if (refresh) {
      books.reload()
      names.reload()
      update({})
    }
  }
  return (
    <>
      <div className="row mb-5">
        <h1>{categories ? 'Kategori Buku' : 'Data Buku'}</h1>
        <button className="btn" onClick={() => open({ item: {} })}>
          <Plus />
          Tambah {label}
        </button>
      </div>
      {!categories && (
        <div className="filters">
          <SearchForm value={filter.q} submit={(q) => update({ q })} />
          <select
            aria-label="Kategori"
            value={filter.category || ''}
            onChange={(e) => update({ category: e.target.value })}
          >
            <option value="">Semua kategori</option>
            {names.data?.map((c) => (
              <option key={c.category_id} value={c.category_id}>
                {c.category_name}
              </option>
            ))}
          </select>
          <StockFilter
            value={filter.stock}
            onChange={(stock) => update({ stock })}
          />
        </div>
      )}
      <Load state={categories ? names : books}>
        {(data) => {
          const rows = categories ? data : data.items
          return (
            <>
              {rows.length ? (
                <div className="tablebox">
                  <table>
                    <thead>
                      <tr>
                        {(categories
                          ? ['Kategori', 'Deskripsi', 'Judul', 'Aksi']
                          : [
                              'Buku',
                              'ISBN',
                              'Kategori',
                              'Rak',
                              'Stok / Total',
                              'Aksi',
                            ]
                        ).map((t) => (
                          <th key={t}>{t}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((item) => (
                        <tr key={item.book_id || item.category_id}>
                          {categories ? (
                            <>
                              <td data-label="Kategori">
                                {item.category_name}
                              </td>
                              <td data-label="Deskripsi">{item.description}</td>
                              <td data-label="Judul">{item._count.books}</td>
                            </>
                          ) : (
                            <>
                              <td data-label="Buku">
                                {item.title}
                                <small>{item.author}</small>
                              </td>
                              <td data-label="ISBN">{item.isbn}</td>
                              <td data-label="Kategori">
                                {item.category.category_name}
                              </td>
                              <td data-label="Rak">{item.shelf_location}</td>
                              <td data-label="Stok / Total">
                                {item.available_copies} / {item.total_copies}
                              </td>
                            </>
                          )}
                          <td>
                            <div className="flex">
                              <button
                                className="icon"
                                aria-label="Edit"
                                onClick={() => open({ item })}
                              >
                                <Pencil />
                              </button>
                              <button
                                className="icon danger"
                                aria-label="Hapus"
                                onClick={() => open({ item, remove: true })}
                              >
                                <Trash2 />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty>Data belum tersedia.</Empty>
              )}
              {!categories && (
                <Pager data={data} onPage={(page) => update({ page })} />
              )}
            </>
          )
        }}
      </Load>
      {modal && (
        <Editor
          {...modal}
          categories={categories}
          names={names.data || []}
          label={label}
          close={close}
        />
      )}
    </>
  )
}
const bookFields = [
  ['title', 'Judul', 200],
  ['author', 'Penulis', 150],
  ['isbn', 'ISBN', 20],
  ['publisher', 'Penerbit', 100],
  [
    'publication_year',
    'Tahun terbit',
    null,
    1000,
    new Date().getFullYear() + 1,
  ],
  ['shelf_location', 'Lokasi rak', 50],
  ['total_copies', 'Total eksemplar', null, 0, 100000],
]
function Editor({ item, remove, categories, names, label, close }) {
  const action = useAction(),
    id = categories ? item.category_id : item.book_id
  const endpoint =
    (categories ? '/categories' : '/books') + (id ? '/' + id : '')
  function submit(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    action.run(
      async () => {
        if (remove) await api.delete(endpoint)
        else {
          if (!categories) {
            const file = data.cover
            delete data.cover
            if (file.size) {
              if (file.size > 2097152)
                throw {
                  response: {
                    data: { message: 'Ukuran sampul maksimal 2 MB.' },
                  },
                }
              const form = new FormData()
              form.append('cover', file)
              data.cover_url = (await api.post('/covers', form)).data.cover_url
            }
            for (const k of ['total_copies', 'publication_year', 'category_id'])
              data[k] = Number(data[k])
          }
          if (id) await api.put(endpoint, data)
          else await api.post(endpoint, data)
        }
        close(true)
      },
      remove ? 'Data dihapus.' : 'Data disimpan.',
    )
  }
  return (
    <Modal
      title={(remove ? 'Hapus' : id ? 'Edit' : 'Tambah') + ' ' + label}
      close={() => close(false)}
    >
      <form className="stack" onSubmit={submit}>
        {remove ? (
          <p>
            Hapus <b>{item.category_name || item.title}</b>? Data yang terhubung
            dengan transaksi atau koleksi tetap dilindungi.
          </p>
        ) : (
          <>
            <div className="grid sm:grid-cols-2 gap-4">
              {(categories
                ? [['category_name', 'Nama kategori', 100]]
                : bookFields
              ).map(([name, text, length, min, max]) => (
                <label key={name}>
                  {text}
                  <input
                    name={name}
                    required
                    defaultValue={item[name]}
                    maxLength={length || undefined}
                    type={length ? 'text' : 'number'}
                    min={min}
                    max={max}
                  />
                </label>
              ))}
              {!categories && (
                <label>
                  Kategori
                  <select
                    required
                    name="category_id"
                    defaultValue={item.category_id || ''}
                  >
                    <option value="">Pilih kategori</option>
                    {names.map((c) => (
                      <option key={c.category_id} value={c.category_id}>
                        {c.category_name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <label>
              Deskripsi
              <textarea
                required={!categories}
                name="description"
                defaultValue={item.description}
                maxLength={categories ? 2000 : 5000}
              />
            </label>
            {!categories && (
              <label>
                Sampul (JPG, PNG, WebP hingga 2 MB)
                <input
                  type="file"
                  name="cover"
                  accept="image/png,image/webp,image/jpeg"
                />
              </label>
            )}
          </>
        )}
        {action.alert}
        <button className="btn" disabled={action.busy}>
          {remove ? 'Ya, hapus' : 'Simpan'}
        </button>
      </form>
    </Modal>
  )
}
export function Preferences() {
  const settings = useData('/settings'),
    action = useAction()
  function submit(e) {
    e.preventDefault()
    const data = Object.fromEntries(
      [...new FormData(e.target)].map(([k, v]) => [k, +v]),
    )
    action.run(async () => {
      await api.put('/settings', data)
      settings.reload()
    }, 'Pengaturan disimpan.')
  }
  return (
    <>
      <h1>Pengaturan</h1>
      <Load state={settings}>
        {(s) => (
          <form className="panel stack max-w-xl mt-5" onSubmit={submit}>
            <h2>Layanan pengambilan</h2>
            <p>
              Jam berlaku setiap hari dalam WIB. Perubahan berlaku untuk pesanan
              berikutnya. Tenggat tiket lama tetap sama.
            </p>
            {['open', 'close', 'grace', 'quota'].map((key, i) => (
              <label key={key}>
                {
                  [
                    'Jam buka (0–22)',
                    'Jam tutup (1–23)',
                    'Batas pengambilan (menit setelah jadwal, maksimal sampai tutup)',
                    'Kuota aktif per mahasiswa',
                  ][i]
                }
                <input
                  type="number"
                  required
                  min={i ? 1 : 0}
                  max={[22, 23, 720, 20][i]}
                  name={key}
                  defaultValue={s[key]}
                />
              </label>
            ))}
            {action.alert}
            <button className="btn" disabled={action.busy}>
              Simpan pengaturan
            </button>
          </form>
        )}
      </Load>
    </>
  )
}
