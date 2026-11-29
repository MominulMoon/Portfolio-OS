import { useDesktop } from '@/state/desktop-store'

export function BootScreen() {
  const { isBooting, isShutDown, powerOn } = useDesktop()

  if (!isBooting && !isShutDown) return null

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-around bg-ub-grey text-foreground select-none">
      <img
        src="/themes/Yaru/status/cof_orange_hex.svg"
        alt="Ubuntu Logo"
        className="w-36 md:w-44"
      />

      {isShutDown ? (
        <button
          type="button"
          onClick={powerOn}
          className="flex size-14 items-center justify-center rounded-full bg-white/95 shadow-lg transition hover:scale-105 cursor-pointer"
          title="Power On"
        >
          <img
            src="/themes/Yaru/status/power-button.svg"
            alt="Power On"
            className="size-8"
          />
        </button>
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
    </div>
  )
}
