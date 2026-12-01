/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** EmailJS configuration for the Contact app (public keys). */
  readonly VITE_EMAILJS_SERVICE_ID?: string
  readonly VITE_EMAILJS_TEMPLATE_ID?: string
  readonly VITE_EMAILJS_PUBLIC_KEY?: string
  /** Public URL of the deployed site, used for canonical URLs, sitemap and robots.txt. */
  readonly VITE_SITE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
