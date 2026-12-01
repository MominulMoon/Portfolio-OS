import { useState, type FormEvent } from 'react'
import emailjs from '@emailjs/browser'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useDesktop } from '@/state/desktop-store'

// EmailJS public keys are intentionally public (they live in the client bundle),
// but they are configuration, not source: set them per environment via VITE_* vars.
const EMAILJS_SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID
const EMAILJS_TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID
const EMAILJS_PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY
const emailjsConfigured = Boolean(EMAILJS_SERVICE_ID && EMAILJS_TEMPLATE_ID && EMAILJS_PUBLIC_KEY)

export function ContactApp() {
  const { profile, notify } = useDesktop()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  // Honeypot: stays empty for humans, gets filled by bots.
  const [website, setWebsite] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [feedback, setFeedback] = useState('')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setStatus('sending')
    setFeedback('')

    const [dbResult, emailResult] = await Promise.allSettled([
      api.api.contact.$post({ json: { name, email, subject, message, website } }),
      emailjsConfigured
        ? emailjs.send(
            EMAILJS_SERVICE_ID as string,
            EMAILJS_TEMPLATE_ID as string,
            { from_name: name, from_email: email, subject, message },
            EMAILJS_PUBLIC_KEY as string,
          )
        : Promise.resolve(null),
    ])

    const dbOk = dbResult.status === 'fulfilled' && dbResult.value.ok
    const emailOk = emailjsConfigured && emailResult.status === 'fulfilled'

    if (!dbOk && !emailOk) {
      const message = 'Could not send message. Please try again later.'
      setStatus('error')
      setFeedback(message)
      notify({ title: 'Message not sent', body: message, sound: 'error' })
      return
    }

    setStatus('sent')
    let summary = ''
    if (dbOk && emailOk) {
      summary = 'Sent via EmailJS and saved to Admin Inbox (PostgreSQL).'
    } else if (emailOk) {
      summary = 'Sent via EmailJS.'
    } else {
      summary = 'Saved to Admin Inbox (PostgreSQL).'
    }
    setFeedback(summary)
    notify({ title: `Message sent to ${profile.firstName}`, body: summary, sound: 'success' })

    setName('')
    setEmail('')
    setSubject('')
    setMessage('')
    setWebsite('')
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex h-full w-full flex-col bg-ub-gedit-dark text-sm"
    >
      {/* Honeypot — hidden from people, tempting for bots. The API silently drops filled submissions. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />
      <div className="flex items-center justify-between border-b border-white/10 bg-ub-gedit-darker px-4 py-2">
        <span className="font-mono text-xs text-sky-300">Send a Message to {profile.fullName}</span>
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

        {status === 'sent' ? <p className="text-xs text-emerald-400">{feedback}</p> : null}
        {status === 'error' ? <p className="text-xs text-red-400">{feedback}</p> : null}
      </div>
    </form>
  )
}
