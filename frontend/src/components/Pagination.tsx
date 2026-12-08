import { useEffect, useMemo, useState } from 'react'
import { Icon } from './Icon'
import { Select } from './Select'

export const PAGE_SIZES = [10, 25, 50] as const

export function usePagination<T>(items: T[], resetDeps: unknown[] = [], defaultSize = 10) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(defaultSize)

  useEffect(() => {
    setPage(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, resetDeps)

  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const pagedItems = useMemo(() => {
    const start = (page - 1) * pageSize
    return items.slice(start, start + pageSize)
  }, [items, page, pageSize])

  const changePageSize = (size: number) => {
    setPageSize(size)
    setPage(1)
  }

  return { page, setPage, pageSize, setPageSize: changePageSize, total, totalPages, pagedItems }
}

function getPageNumbers(current: number, total: number): (number | '...')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages: (number | '...')[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push('...')
  for (let i = start; i <= end; i++) pages.push(i)
  if (end < total - 1) pages.push('...')
  pages.push(total)
  return pages
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (p: number) => void
  onPageSizeChange: (s: number) => void
}) {
  if (total === 0) return null
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  const nums = getPageNumbers(page, totalPages)

  return (
    <div className="pager">
      <div className="pager-left">
        <span className="pager-info">
          Menampilkan <b>{from}–{to}</b> dari <b>{total}</b>
        </span>
        <div className="pager-size">
          <span className="text-xs text-muted">Per halaman</span>
          <div style={{ width: 88 }}>
            <Select
              value={String(pageSize)}
              onChange={(v) => onPageSizeChange(Number(v))}
              options={PAGE_SIZES.map((s) => ({ value: String(s), label: String(s) }))}
            />
          </div>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="pager-controls" role="navigation" aria-label="Navigasi halaman">
          <button
            type="button"
            className="pager-btn"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Halaman sebelumnya"
          >
            <Icon name="chevronRight" size={16} style={{ transform: 'rotate(180deg)' }} />
          </button>

          {nums.map((n, idx) =>
            n === '...' ? (
              <span key={`e-${idx}`} className="pager-ellipsis">
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                className={`pager-btn ${n === page ? 'is-active' : ''}`}
                aria-current={n === page ? 'page' : undefined}
                onClick={() => onPageChange(n)}
              >
                {n}
              </button>
            ),
          )}

          <button
            type="button"
            className="pager-btn"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Halaman berikutnya"
          >
            <Icon name="chevronRight" size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
