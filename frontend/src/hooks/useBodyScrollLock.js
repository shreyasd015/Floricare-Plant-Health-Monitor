import { useEffect } from 'react'

let activeLockCount = 0
let savedBodyOverflow = ''
let savedBodyPaddingRight = ''

/**
 * Ref-counted body scroll lock safe for nested modals, React StrictMode,
 * and route transitions without losing original inline body styles.
 */
export function useBodyScrollLock(locked) {
  useEffect(() => {
    if (!locked || typeof document === 'undefined') {
      return undefined
    }

    const { body, documentElement } = document
    if (activeLockCount === 0) {
      savedBodyOverflow = body.style.overflow
      savedBodyPaddingRight = body.style.paddingRight

      const scrollbarWidth = window.innerWidth - documentElement.clientWidth
      body.style.overflow = 'hidden'
      if (scrollbarWidth > 0) {
        const computedRight =
          parseFloat(window.getComputedStyle(body).paddingRight) || 0
        body.style.paddingRight = `${computedRight + scrollbarWidth}px`
      }
    }

    activeLockCount += 1

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1)
      if (activeLockCount === 0) {
        body.style.overflow = savedBodyOverflow
        body.style.paddingRight = savedBodyPaddingRight
      }
    }
  }, [locked])
}
