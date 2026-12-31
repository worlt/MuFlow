import { flushSync } from 'react-dom'

/** Slide away the old frame without retaining a second live page or player. */
export function mobileReturn(update: () => void) {
  if (typeof document === 'undefined' || !document.documentElement.hasAttribute('data-mobile') ||
      document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update()
    return
  }
  if (document.startViewTransition) {
    // The new tree, scroll position and focus must be in place before capture.
    const transition = document.startViewTransition(() => flushSync(update))
    // A second navigation or a rotation can skip the animation.
    void transition.ready.catch(() => {})
    return
  }
  // Older WebViews have no outgoing snapshot. Reveal the restored page.
  flushSync(update)
  document.querySelector('.app[data-mobile]')?.animate?.([
    { transform: 'translateX(-24px)', opacity: 0.78 },
    { transform: 'translateX(0)', opacity: 1 },
  ], { duration: 190, easing: 'cubic-bezier(.2,.72,.24,1)' })
}
