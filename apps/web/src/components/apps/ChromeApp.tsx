import { useState, type FormEvent } from 'react'

const HOME_URL = 'https://www.google.com/webhp?igu=1'

export function ChromeApp() {
  const [url, setUrl] = useState(HOME_URL)
  const [addressInput, setAddressInput] = useState('https://www.google.com')
  const [reloadKey, setReloadKey] = useState(0)

  function handleNavigate(event: FormEvent) {
    event.preventDefault()
    const trimmed = addressInput.trim()
    if (!trimmed) return
    const nextUrl = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`
    setUrl(nextUrl)
    setAddressInput(nextUrl)
  }

  return (
    <div className="flex h-full w-full flex-col bg-ub-cool-grey">
      <form
        onSubmit={handleNavigate}
        className="flex items-center gap-2 border-b border-black/40 bg-[#2b2b2b] px-2.5 py-1.5"
      >
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          title="Refresh"
          className="rounded p-1 hover:bg-white/10 cursor-pointer"
        >
          <img src="/themes/Yaru/status/chrome_refresh.svg" alt="Refresh" className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setUrl(HOME_URL)
            setAddressInput('https://www.google.com')
          }}
          title="Home"
          className="rounded p-1 hover:bg-white/10 cursor-pointer"
        >
          <img src="/themes/Yaru/status/chrome_home.svg" alt="Home" className="size-4" />
        </button>
        <input
          type="text"
          value={addressInput}
          onChange={(e) => setAddressInput(e.target.value)}
          className="flex-1 rounded-full bg-ub-grey px-3 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ub-orange"
        />
      </form>
      <iframe
        key={reloadKey}
        src={url}
        title="Chrome"
        className="flex-1 w-full bg-white"
      />
    </div>
  )
}
