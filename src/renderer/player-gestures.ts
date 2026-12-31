import { useEffect, useRef, useState, type PointerEvent, type RefObject, type TouchEvent } from 'react'
import { SPEEDS } from '../contract/constants'

const HOLD_MS = 400
const MOVE_THRESHOLD = 12
const DOUBLE_TAP_MS = 280
const HOLD_RATE = SPEEDS[SPEEDS.length - 1]
// Keep the center half available for horizontal seeking. The outer quarters
// are large enough for one-handed vertical adjustments without stealing the
// existing seek gesture around the middle third.
const SIDE_ZONE = 0.25

type GestureMode = 'seek' | 'brightness' | 'volume'

type Point = { clientX: number; clientY: number }

type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: (now: number, metadata: unknown) => void) => number
  cancelVideoFrameCallback?: (id: number) => void
}

function schedulePlaybackRate(element: HTMLVideoElement, rate: number, applied: () => void) {
  const video = element as FrameVideo
  let settled = false
  let videoFrame: number | undefined
  let animationFrame: number | undefined
  let fallback: ReturnType<typeof setTimeout> | undefined
  const cancel = () => {
    if (settled) return
    settled = true
    if (fallback !== undefined) clearTimeout(fallback)
    if (videoFrame !== undefined) video.cancelVideoFrameCallback?.(videoFrame)
    if (animationFrame !== undefined) cancelAnimationFrame(animationFrame)
  }
  const apply = () => {
    if (settled) return
    cancel()
    element.playbackRate = rate
    applied()
  }

  if (!element.paused && video.requestVideoFrameCallback) {
    videoFrame = video.requestVideoFrameCallback(apply)
    fallback = setTimeout(apply, 120)
  } else {
    animationFrame = requestAnimationFrame(apply)
  }
  return { apply, cancel }
}

type Contact = {
  pointer: number
  element: HTMLVideoElement
  bounds: DOMRect
  startedPaused: boolean
  x: number
  y: number
  start: number
  time: number
  hold?: ReturnType<typeof setTimeout>
  restoreRate?: number
  showHold?: boolean
  rateChange?: { apply(): void; cancel(): void }
  zone: 'center' | 'side'
  mode?: GestureMode
  target?: number
}

type Options = {
  video: RefObject<HTMLVideoElement | null>
  enabled: boolean
  legacyTouch: boolean
  fullscreen: boolean
  idle: boolean
  onReveal(): void
  onHide(): void
  onToggle(): void
  onSeek(position: number): void
  onBrightness(delta: number): number
  onVolume(delta: number): number
}

export function usePlayerGestures({ video, enabled, legacyTouch, fullscreen, idle, onReveal, onHide, onToggle, onSeek, onBrightness, onVolume }: Options) {
  const contact = useRef<Contact>(undefined)
  const pendingRate = useRef<{ contact: Contact; apply(): void } | undefined>(undefined)
  const lastTap = useRef<{ time: number; x: number; y: number; startedPaused: boolean; timer?: ReturnType<typeof setTimeout> }>(undefined)
  const [boosting, setBoosting] = useState(false)
  const [preview, setPreview] = useState<{ position: number; delta: number }>()
  const [adjustment, setAdjustment] = useState<{ kind: 'brightness' | 'volume'; value: number }>()

  const clearTap = () => {
    clearTimeout(lastTap.current?.timer)
    lastTap.current = undefined
  }

  const endContact = (alignRestoreToFrame = false) => {
    const current = contact.current
    if (!current) return
    contact.current = undefined
    clearTimeout(current.hold)
    current.rateChange?.cancel()
    current.rateChange = undefined
    if (pendingRate.current?.contact === current) pendingRate.current = undefined
    if (current.restoreRate !== undefined) {
      if (!alignRestoreToFrame || current.element.paused) {
        current.element.playbackRate = current.restoreRate
        setBoosting(false)
      } else {
        const change = schedulePlaybackRate(current.element, current.restoreRate, () => {
          if (pendingRate.current?.contact === current) pendingRate.current = undefined
          setBoosting(false)
        })
        current.rateChange = change
        pendingRate.current = { contact: current, apply: change.apply }
      }
    } else if (current.showHold) setBoosting(false)
    if (current.target !== undefined) setPreview(undefined)
    if (current.mode === 'brightness' || current.mode === 'volume') setAdjustment(undefined)
  }

  const cancel = () => {
    pendingRate.current?.apply()
    clearTap()
    endContact()
  }

  useEffect(() => {
    const element = video.current
    if (!enabled || !element) return
    const interrupt = (event: globalThis.PointerEvent | globalThis.TouchEvent) => {
      if (event.target !== element || ('touches' in event ? event.touches.length !== 1 : !event.isPrimary)) cancel()
    }
    const onPause = () => {
      // pause() updates the flag before its event. A new swipe or even the
      // first tap of a resume double-tap can arrive before that event.
      if (!(contact.current ?? lastTap.current)?.startedPaused) cancel()
    }
    const down = legacyTouch ? 'touchstart' : 'pointerdown'
    document.addEventListener(down, interrupt, true)
    document.addEventListener('visibilitychange', cancel)
    window.addEventListener('pagehide', cancel)
    window.addEventListener('blur', cancel)
    window.addEventListener('resize', cancel)
    element.addEventListener('pause', onPause)
    element.addEventListener('emptied', cancel)
    return () => {
      cancel()
      document.removeEventListener(down, interrupt, true)
      document.removeEventListener('visibilitychange', cancel)
      window.removeEventListener('pagehide', cancel)
      window.removeEventListener('blur', cancel)
      window.removeEventListener('resize', cancel)
      element.removeEventListener('pause', onPause)
      element.removeEventListener('emptied', cancel)
    }
  }, [enabled, fullscreen, legacyTouch, video])

  const start = (element: HTMLVideoElement, pointer: number, { clientX: x, clientY: y }: Point) => {
    pendingRate.current?.apply()
    if (contact.current) cancel()
    clearTimeout(lastTap.current?.timer)
    const bounds = element.getBoundingClientRect()
    const relativeX = bounds.width ? (x - bounds.left) / bounds.width : 0.5
    const current: Contact = {
      element, pointer, bounds,
      startedPaused: element.paused,
      x, y, start: element.currentTime, time: Date.now(),
      zone: relativeX < SIDE_ZONE || relativeX > 1 - SIDE_ZONE ? 'side' : 'center',
    }
    contact.current = current
    if (element.paused) return
    current.hold = setTimeout(() => {
      if (element.paused || element.ended || element.seeking || element.readyState < 2) return
      clearTap()
      current.showHold = true
      setBoosting(true)
      if (element.playbackRate < HOLD_RATE) {
        // Align native rate changes with a presented frame when the WebKit
        // callback exists, keeping them out of the touch task and React commit.
        current.restoreRate = element.playbackRate
        const change = schedulePlaybackRate(element, HOLD_RATE, () => {
          if (pendingRate.current?.contact === current) pendingRate.current = undefined
          current.rateChange = undefined
        })
        current.rateChange = change
        pendingRate.current = { contact: current, apply: change.apply }
      }
    }, HOLD_MS)
  }

  const move = (pointer: number, { clientX: x, clientY: y }: Point) => {
    const current = contact.current
    if (!current || current.pointer !== pointer) return
    const { bounds, element } = current
    // Once a hold has activated, keep it until the contact ends even if the
    // captured pointer travels beyond the video element.
    if (current.showHold) return
    if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) return cancel()
    if (current.restoreRate !== undefined) return
    const dx = x - current.x
    const dy = y - current.y
    if (current.mode === undefined) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < MOVE_THRESHOLD) return
      if (current.zone === 'side') {
        if (Math.abs(dy) <= Math.abs(dx) * 1.15) return cancel()
        current.mode = (current.x - bounds.left) / bounds.width < SIDE_ZONE ? 'brightness' : 'volume'
        clearTimeout(current.hold)
        clearTap()
      } else {
        if (Math.abs(dx) < Math.abs(dy) * 1.4 || !Number.isFinite(element.duration) || element.duration <= 0) return cancel()
        current.mode = 'seek'
        clearTimeout(current.hold)
        clearTap()
      }
    }
    if (current.mode === 'brightness' || current.mode === 'volume') {
      const delta = (current.y - y) / bounds.height
      current.y = y
      if (!delta) return
      const value = current.mode === 'brightness' ? onBrightness(delta) : onVolume(delta)
      setAdjustment({ kind: current.mode, value })
      return
    }
    if (current.mode !== 'seek') return cancel()
    if (!Number.isFinite(element.duration) || element.duration <= 0) return cancel()
    // A full swipe covers at most two minutes, and never more than the clip itself.
    const offset = Math.round(dx / bounds.width * Math.min(120, element.duration))
    const position = Math.max(0, Math.min(current.start + offset, element.duration - 0.1))
    if (position === current.target) return
    current.target = position
    setPreview({ position, delta: Math.round(position - current.start) })
  }

  const onTap = ({ x, y, time: startedAt, startedPaused }: Contact) => {
    const previous = lastTap.current
    clearTap()
    if (previous && startedAt - previous.time < DOUBLE_TAP_MS && Math.hypot(previous.x - x, previous.y - y) < 44) {
      onToggle()
      return
    }
    if (idle) onReveal()
    lastTap.current = {
      time: Date.now(), x, y, startedPaused,
      timer: idle ? undefined : setTimeout(onHide, DOUBLE_TAP_MS),
    }
  }

  const finish = (pointer: number, { clientX: x, clientY: y }: Point) => {
    const current = contact.current
    if (!current || current.pointer !== pointer) return
    endContact(true)
    if (!enabled || current.restoreRate !== undefined) return clearTap()
    if (current.target !== undefined) {
      if (current.target !== current.start) onSeek(current.target)
      return
    }
    if (Date.now() - current.time >= HOLD_MS ||
      Math.max(Math.abs(x - current.x), Math.abs(y - current.y)) >= MOVE_THRESHOLD) return clearTap()
    onTap(current)
  }

  return {
    boosting, preview, adjustment, holdRate: HOLD_RATE,
    // Older Android WebViews keep touch events on their initial target without pointer capture.
    handlers: legacyTouch ? {
      onTouchStart(event: TouchEvent<HTMLVideoElement>) {
        if (!enabled || event.touches.length !== 1) return
        const touch = event.touches[0]
        start(event.currentTarget, touch.identifier, touch)
      },
      onTouchMove(event: TouchEvent<HTMLVideoElement>) {
        if (event.touches.length !== 1) return cancel()
        const touch = event.touches[0]
        move(touch.identifier, touch)
      },
      onTouchEnd(event: TouchEvent<HTMLVideoElement>) {
        const touch = event.changedTouches[0]
        if (!touch || event.touches.length) return cancel()
        if (contact.current && event.cancelable) event.preventDefault()
        finish(touch.identifier, touch)
      },
      onTouchCancel: cancel,
    } : {
      onPointerDown(event: PointerEvent<HTMLVideoElement>) {
        if (!enabled || !event.isPrimary || event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        start(event.currentTarget, event.pointerId, event)
      },
      onPointerMove: (event: PointerEvent<HTMLVideoElement>) => move(event.pointerId, event),
      onPointerUp: (event: PointerEvent<HTMLVideoElement>) => finish(event.pointerId, event),
      onPointerCancel: cancel,
      onLostPointerCapture: () => { if (contact.current) cancel() },
    },
  }
}
