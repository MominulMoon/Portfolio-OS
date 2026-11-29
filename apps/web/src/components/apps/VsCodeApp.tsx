import { PROFILE } from '@/config/profile'

export function VsCodeApp() {
  return (
    <iframe
      src={PROFILE.vscodeRepoUrl}
      title="Visual Studio Code"
      className="h-full w-full bg-ub-cool-grey"
    />
  )
}
