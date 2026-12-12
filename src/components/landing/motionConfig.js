export const ATELIER_EASE = [0.22, 1, 0.36, 1]

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.16,
}

export const fadeUpVariant = {
  hidden: { opacity: 0, y: 18 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.55,
      delay,
      ease: ATELIER_EASE,
    },
  }),
}

export const staggerContainerVariant = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
}

export const staggerItemVariant = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.48,
      ease: ATELIER_EASE,
    },
  },
}
