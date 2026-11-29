import { AnimatePresence, motion } from 'framer-motion'
import { useDesktop } from '@/state/desktop-store'

export function BootScreen() {
  const { isBooting, isShutDown, powerOn } = useDesktop()
  const visible = isBooting || isShutDown

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.45, ease: 'easeInOut' }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-around bg-ub-grey text-foreground select-none"
        >
          <motion.img
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20 }}
            src="/themes/Yaru/status/cof_orange_hex.svg"
            alt="Ubuntu Logo"
            className="w-36 md:w-44"
          />

          {isShutDown ? (
            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.94 }}
              onClick={powerOn}
              className="flex size-14 items-center justify-center rounded-full bg-white/95 shadow-lg cursor-pointer"
              title="Power On"
            >
              <img
                src="/themes/Yaru/status/power-button.svg"
                alt="Power On"
                className="size-8"
              />
            </motion.button>
          ) : (
            <img
              src="/themes/Yaru/status/process-working-symbolic.svg"
              alt="Booting"
              className="size-9 animate-spin"
            />
          )}

          <img
            src="/themes/Yaru/status/ubuntu_white_hex.svg"
            alt="Ubuntu"
            className="w-28 md:w-36 opacity-90"
          />
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
