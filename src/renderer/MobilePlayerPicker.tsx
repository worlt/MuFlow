import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { t } from '../contract/copy'
import { dataAttr, Icon } from './components'
import { useBackHandler } from './router'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function MobilePlayerPicker<Value extends string | number>({
  items,
  value,
  onChange,
  children,
  className = 'btn btn--ghost',
  label,
  compact = false,
  anchored = false,
  disabled = false,
  onOpenChange,
}: {
  items: readonly { value: Value; label: string }[]
  value: Value
  onChange(value: Value): void
  children: ReactNode
  className?: string
  label: string
  compact?: boolean
  anchored?: boolean
  disabled?: boolean
  onOpenChange?(open: boolean): void
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const selected = useRef<HTMLButtonElement>(null)
  const openChange = useRef(onOpenChange)
  openChange.current = onOpenChange

  const changeOpen = (next: boolean) => {
    setOpen(next)
    openChange.current?.(next)
  }

  useBackHandler(open, () => changeOpen(false))

  useLayoutEffect(() => {
    if (!open) return
    const scroller = list.current
    const active = selected.current
    const anchor = trigger.current
    if (anchored && anchor && scroller) {
      const place = () => {
        const rect = anchor.getBoundingClientRect()
        scroller.style.right = clamp(innerWidth - rect.right, 8, innerWidth - scroller.offsetWidth - 8) + 'px'
        scroller.style.setProperty('--anchor-y', (rect.top + rect.bottom) / 2 + 'px')
      }
      place()
      active?.focus({ preventScroll: true })
      active?.scrollIntoView({ block: 'nearest' })
      window.addEventListener('resize', place)
      return () => {
        window.removeEventListener('resize', place)
        if (anchor.isConnected) anchor.focus({ preventScroll: true })
      }
    }
    if (scroller && active) {
      scroller.scrollTop = Math.max(0, active.offsetTop - (scroller.clientHeight - active.offsetHeight) / 2)
    }
    active?.focus({ preventScroll: true })
    if (!active) closeButton.current?.focus({ preventScroll: true })

    return () => {
      if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true })
    }
  }, [open, anchored])

  const host = trigger.current?.closest<HTMLElement>('.app')
    ?? document.querySelector<HTMLElement>('.app')
    ?? document.body

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      changeOpen(false)
      return
    }
    const options = Array.from(list.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])
    if (!options.length) return
    const current = options.indexOf(document.activeElement as HTMLButtonElement)
    let next = -1
    if (event.key === 'ArrowDown') next = current >= 0 && current < options.length - 1 ? current + 1 : 0
    else if (event.key === 'ArrowUp') next = current > 0 ? current - 1 : options.length - 1
    else if (anchored && event.key === 'Tab') next = (current + (event.shiftKey ? -1 : 1) + options.length) % options.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = options.length - 1
    const option = options[next]
    if (!option) return
    event.preventDefault()
    option.focus()
  }

  const options = open && items.map(item => {
    const active = item.value === value
    return <button ref={active ? selected : undefined} type="button" role="menuitemradio"
      aria-checked={active} className={anchored ? 'menu__item' : 'line-sheet__item'} key={item.value}
      data-checked={dataAttr(active)} onClick={() => {
        changeOpen(false)
        onChange(item.value)
      }}>
      <span className="line-sheet__label">{item.label}</span>
      {active && <span className="line-sheet__check"><Icon name="check" size="sm" /></span>}
    </button>
  })
  return <>
    <button ref={trigger} type="button" className={className} aria-label={label} aria-haspopup={anchored ? 'menu' : 'dialog'}
      aria-expanded={open} data-popup-open={dataAttr(open)} disabled={disabled} onClick={() => changeOpen(!open)}>{children}</button>
    {open && anchored && createPortal(<>
      <div className="line-sheet__scrim settings-menu-scrim" aria-hidden="true" onClick={() => changeOpen(false)} />
      <div ref={list} className="menu settings-menu" role="menu" aria-label={label} onKeyDown={onKeyDown}>{options}</div>
    </>, host)}
    {open && !anchored && createPortal(<>
      <div className="line-sheet__scrim" aria-hidden="true" onClick={() => changeOpen(false)} />
      <section className="line-sheet" data-compact={dataAttr(compact)} role="dialog" aria-modal="true" aria-label={label} onKeyDown={onKeyDown}>
        <header className="line-sheet__head">
          <h2 className="line-sheet__title">{label}</h2>
          <button ref={closeButton} type="button" className="icon-btn line-sheet__close" aria-label={t.action.close}
            onClick={() => changeOpen(false)}><Icon name="close" size="sm" /></button>
        </header>
        <div ref={list} className="line-sheet__body" role="menu" aria-label={label}>{options}</div>
      </section>
    </>, host)}
  </>
}
