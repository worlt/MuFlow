import { useLayoutEffect, useRef, useState } from 'react'
import { isMobilePlatform } from './device'

const isLandscape = () => window.matchMedia('(orientation: landscape)').matches

export interface FullscreenLayout {
  view: boolean
  transitioning: boolean
}

/**
 * Keeps the fullscreen layout in place until the native orientation switch matches.
 * Entering fullscreen on a portrait phone waits for landscape instead of flashing a
 * portrait fullscreen frame; leaving waits for the pre-fullscreen orientation instead
 * of briefly showing the landscape inline split view next to the rotating player.
 */
export function useFullscreenLayout(desired: boolean, inherited?: boolean): FullscreenLayout {
  const mobile = isMobilePlatform(window.panda?.app.platform)
  const managed = mobile && inherited === undefined
  const [view, setView] = useState(() => managed ? desired && isLandscape() : desired)
  const [transitioning, setTransitioning] = useState(false)
  const returnLandscape = useRef(managed && isLandscape())

  // Remember the inline orientation only while the inline layout is actually shown;
  // during the exit rotation `desired` already flipped, so it must not be overwritten.
  useLayoutEffect(() => {
    if (!managed || desired || view) return
    const sync = () => { returnLandscape.current = isLandscape() }
    sync()
    window.addEventListener('resize', sync)
    window.addEventListener('orientationchange', sync)
    return () => {
      window.removeEventListener('resize', sync)
      window.removeEventListener('orientationchange', sync)
    }
  }, [managed, desired, view])

  useLayoutEffect(() => {
    if (!managed) return
    const targetLandscape = desired ? true : returnLandscape.current
    const orientation = window.matchMedia('(orientation: landscape)')
    let settle: ReturnType<typeof setTimeout> | undefined
    let frame = 0
    let done = false
    if (view === desired && orientation.matches === targetLandscape) {
      setTransitioning(false)
      return
    }
    if (orientation.matches === targetLandscape) {
      setView(desired)
      setTransitioning(false)
      return
    }
    setTransitioning(true)
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(settle)
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', check)
      window.removeEventListener('orientationchange', check)
      orientation.removeEventListener?.('change', check)
      setView(desired)
      setTransitioning(false)
    }
    const check = () => {
      if (done) return
      if (isLandscape() === targetLandscape) finish()
      else if (!frame) frame = requestAnimationFrame(() => {
        frame = 0
        if (!done && isLandscape() === targetLandscape) finish()
      })
    }
    window.addEventListener('resize', check)
    window.addEventListener('orientationchange', check)
    // WebKit can update the media query after its resize event. Recheck at
    // that update and before painting instead of waiting for the fallback.
    orientation.addEventListener?.('change', check)
    // Native rotation can take close to a second on slower phones. Keep the
    // previous layout for the whole transition; the timeout only recovers when
    // no orientation change is going to arrive.
    settle = setTimeout(finish, 2000)
    return () => {
      done = true
      clearTimeout(settle)
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', check)
      window.removeEventListener('orientationchange', check)
      orientation.removeEventListener?.('change', check)
    }
  }, [managed, desired])

  return {
    view: inherited ?? (mobile ? view : desired),
    transitioning: managed && transitioning,
  }
}
