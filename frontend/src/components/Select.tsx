import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'

export type SelectOption = {
  value: string
  label: string
  sub?: string
}

export function Select({
  value,
  onChange,
  options,
  placeholder = 'Pilih...',
  disabled = false,
}: {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  const selected = options.find((o) => o.value === value)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={wrapRef} className={`cselect ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="cselect-trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={`cselect-val ${!selected ? 'is-placeholder' : ''}`}>
          {selected ? selected.label : placeholder}
        </span>
        <Icon name="chevronDown" size={16} className="cselect-chev" />
      </button>

      {open && (
        <div className="cselect-menu" role="listbox">
          {options.length === 0 ? (
            <div className="cselect-empty">Tidak ada pilihan</div>
          ) : (
            options.map((opt) => {
              const active = opt.value === value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`cselect-opt ${active ? 'is-active' : ''}`}
                  onClick={() => {
                    onChange(opt.value)
                    setOpen(false)
                  }}
                >
                  <span className="cselect-opt-main">
                    <span>{opt.label}</span>
                    {opt.sub && <span className="cselect-opt-sub">{opt.sub}</span>}
                  </span>
                  {active && <Icon name="check" size={15} className="cselect-check" />}
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
