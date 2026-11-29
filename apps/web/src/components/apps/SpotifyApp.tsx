import { PROFILE } from '@/config/profile'

export function SpotifyApp() {
  return (
    <iframe
      src={PROFILE.spotifyEmbedUrl}
      title="Spotify"
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      className="h-full w-full bg-ub-cool-grey"
    />
  )
}
