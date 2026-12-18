import { Link } from 'react-router-dom'
import { MapPin, Search } from 'lucide-react'
import { api, Empty } from '../lib'

const palettes = [
  ['#132e4e', '#73e3d8', '#ffab54'],
  ['#e8e6d5', '#173c52', '#df6431'],
  ['#006c67', '#fff5cd', '#f6b743'],
  ['#ac3c2c', '#ffefcf', '#fac569'],
  ['#302d56', '#f2eafd', '#88b3fe'],
  ['#edd097', '#193c5a', '#296866'],
]
export function Cover({ book }) {
  const index = (30 - (book.book_id % 30) + 30) % 6
  const [base, ink, accent] = palettes[index]
  if (book.cover_url)
    return (
      <img
        className="cover"
        alt={'Sampul ' + book.title}
        src={api.defaults.baseURL + book.cover_url}
      />
    )
  const steps = Array.from({ length: 14 }, (_, i) => i)
  return (
    <svg
      role="img"
      aria-label={'Sampul ' + book.title}
      viewBox="0 0 200 290"
      className="cover"
    >
      <rect width="200" height="290" fill={base} />
      <g stroke={ink} fill="none" strokeWidth="1.4">
        {index === 0 &&
          steps
            .slice(0, 7)
            .map((i) => (
              <path
                key={i}
                stroke={i === 0 ? accent : ink}
                d={`M24 ${178 + i * 14}l76 -38 76 38 -76 38z`}
              />
            ))}
        {index === 1 && (
          <>
            <circle cx="143" cy="176" r="41" fill={accent} stroke="none" />
            {steps.map((i) => (
              <path
                key={i}
                d={`M-20 ${176 + i * 9}Q 65 ${60 + i * 23} 105 ${193 + i * 5} T224 ${146 + i * 13}`}
              />
            ))}
          </>
        )}
        {index === 2 &&
          steps.map((i) => (
            <rect
              key={i}
              x="38"
              y="150"
              width="125"
              height="125"
              rx="23"
              stroke={i % 3 ? ink : accent}
              transform={`rotate(${i * 5} 101 212)`}
            />
          ))}
        {index === 3 &&
          steps.map((i) => (
            <path
              key={i}
              strokeWidth="9"
              stroke={i % 2 ? ink : accent}
              d={`M${i * 18 - 18} 300v-${50 + (i % 5) * 17}l64 -65`}
            />
          ))}
        {index === 4 &&
          steps.map((i) => (
            <ellipse
              key={i}
              cx="102"
              cy="221"
              rx="95"
              ry="35"
              stroke={i % 2 ? ink : accent}
              transform={`rotate(${i * 13} 102 221)`}
            />
          ))}
        {index === 5 && (
          <>
            <circle fill={accent} cx="100" cy="211" r="65" />
            {steps.map((i) => (
              <ellipse
                key={i}
                cx="100"
                cy="211"
                rx={10 + i * 8}
                ry="73"
                transform="rotate(33 100 211)"
              />
            ))}
          </>
        )}
      </g>
      <rect x="4" width="4" height="290" opacity=".15" />
      <path stroke="white" opacity=".2" d="M10 0V290" />
      <text x="21" y="25" fill={ink} fontSize="8" letterSpacing="1.2">
        {book.author.toUpperCase().slice(0, 27)}
      </text>
      <foreignObject x="20" y="41" width="171" height="105">
        <div
          style={{
            color: ink,
            fontFamily:
              index % 2 ? 'Georgia, serif' : 'Plus Jakarta Sans Variable',
            fontSize: book.title.length > 21 ? 19 : 24,
            fontWeight: 800,
            lineHeight: 1.13,
            overflowWrap: 'anywhere',
          }}
        >
          {book.title}
        </div>
      </foreignObject>
    </svg>
  )
}
export function Stock({ book }) {
  return (
    <span
      className={'badge ' + (book.available_copies ? 'returned' : 'expired')}
    >
      {book.available_copies ? 'Tersedia' : 'Tidak Tersedia'}
    </span>
  )
}
export function Grid({ items }) {
  return items.length ? (
    <div className="books">
      {items.map((book) => (
        <Link className="book" key={book.book_id} to={'/buku/' + book.book_id}>
          <div className="jacket">
            <Cover book={book} />
          </div>
          <div className="bookbody">
            <Stock book={book} />
            <h3>{book.title}</h3>
            <p>{book.author}</p>
            <div className="row flex-wrap text-xs gap-1 mt-auto">
              <span className="flex items-center gap-1">
                <MapPin size={14} />
                Rak {book.shelf_location}
              </span>
              <span>{book.available_copies} tersedia</span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  ) : (
    <Empty>Tidak ada buku yang sesuai. Coba kata kunci atau filter lain.</Empty>
  )
}
export function SearchForm({ value = '', submit }) {
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault()
        submit(e.target.elements.q.value.trim())
      }}
    >
      <Search size={21} />
      <input
        name="q"
        type="search"
        key={value}
        defaultValue={value}
        maxLength={200}
        aria-label="Cari buku"
        placeholder="Cari judul, penulis, atau ISBN..."
      />
      <button className="btn">Cari</button>
    </form>
  )
}
export function StockFilter({ value, onChange }) {
  return (
    <select
      aria-label="Ketersediaan"
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Semua stok</option>
      <option value="yes">Tersedia</option>
      <option value="no">Tidak tersedia</option>
    </select>
  )
}
