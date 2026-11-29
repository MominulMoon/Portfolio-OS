import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { PROFILE } from '@/config/profile'
import { api } from '@/lib/api'

export function ContactApp() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [errorText, setErrorText] = useState('')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setStatus('sending')
    setErrorText('')

    try {
      const res = await api.api.contact.$post({
        json: { name, email, subject, message },
      })
      if (!res.ok) {
        setStatus('error')
        setErrorText('Failed to save message. Check your input and database connection.')
        return
      }
      setStatus('sent')
      setName('')
      setEmail('')
      setSubject('')
      setMessage('')
    } catch {
      setStatus('error')
      setErrorText('Could not reach the Hono API server.')
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex h-full w-full flex-col bg-ub-gedit-dark text-sm">
      <div className="flex items-center justify-between border-b border-white/10 bg-ub-gedit-darker px-4 py-2">
        <span className="font-mono text-xs text-sky-300">Send a Message to {PROFILE.fullName}</span>
        <Button type="submit" size="sm" disabled={status === 'sending'}>
          {status === 'sending' ? 'Sending...' : 'Send'}
        </Button>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 font-mono">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your Name"
          className="rounded bg-ub-gedit-light/40 px-3 py-2 text-foreground placeholder:text-sky-200/50 focus:outline-none focus:ring-1 focus:ring-ub-orange"
        />
        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your Email"
          className="rounded bg-ub-gedit-light/40 px-3 py-2 text-foreground placeholder:text-sky-200/50 focus:outline-none focus:ring-1 focus:ring-ub-orange"
        />
        <input
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject"
          className="rounded bg-ub-gedit-light/40 px-3 py-2 text-foreground placeholder:text-sky-200/50 focus:outline-none focus:ring-1 focus:ring-ub-orange"
        />
        <textarea
          required
          minLength={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write your message..."
          className="flex-1 resize-none rounded bg-ub-gedit-light/40 p-3 text-foreground placeholder:text-sky-200/50 focus:outline-none focus:ring-1 focus:ring-ub-orange"
        />

        {status === 'sent' ? (
          <p className="text-xs text-emerald-400">Message saved to PostgreSQL via Hono API.</p>
        ) : null}
        {status === 'error' ? <p className="text-xs text-red-400">{errorText}</p> : null}
      </div>
    </form>
  )
}
