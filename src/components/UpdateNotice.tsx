import { Icon } from './Icon'
import { LogoMark } from './Logo'
import {
  PUBLIC_RELEASES_URL,
  type DesktopUpdateState,
  type UpdateRelease,
} from '../updates'

export function UpdateNotice({
  release,
  status,
  desktop,
  raised,
  onDownload,
  onInstall,
  onDismiss,
}: {
  release: UpdateRelease
  status: DesktopUpdateState | null
  desktop: boolean
  raised: boolean
  onDownload: () => void
  onInstall: () => void
  onDismiss: () => void
}) {
  const downloading = status?.state === 'downloading'
  const ready = status?.state === 'update-downloaded'
  const errored = status?.state === 'error'
  const percent = Math.max(0, Math.min(100, Math.round(status?.percent ?? 0)))

  return (
    <aside
      className={`update-notice ${raised ? 'is-raised' : ''} ${
        ready ? 'is-ready' : ''
      }`}
      aria-label="DihSeek update"
    >
      <header className="update-notice-head">
        <LogoMark size={34} className="update-notice-logo" />
        <div className="update-notice-copy">
          <span className="update-notice-eyebrow">
            {ready ? 'READY TO INSTALL' : downloading ? 'DOWNLOADING UPDATE' : 'UPDATE AVAILABLE'}
          </span>
          <strong>DihSeek v{release.version}</strong>
        </div>
        <button
          type="button"
          className="update-notice-close"
          onClick={onDismiss}
          title="Dismiss this update"
          aria-label="Dismiss this update"
        >
          <Icon name="close" size={13} />
        </button>
      </header>

      <p className="update-notice-title">
        {release.title || 'A new version of DihSeek is ready.'}
      </p>

      {downloading && (
        <div className="update-notice-progress" aria-label={`Downloading ${percent}%`}>
          <span style={{ width: `${percent}%` }} />
          <em>{percent}%</em>
        </div>
      )}

      {errored && (
        <p className="update-notice-error">
          {status?.message || 'The update could not be downloaded.'}
        </p>
      )}

      <footer className="update-notice-actions">
        {desktop ? (
          <button
            type="button"
            className="update-notice-primary"
            onClick={ready ? onInstall : onDownload}
            disabled={downloading}
          >
            <Icon name={ready ? 'refresh' : 'download'} size={14} />
            {ready
              ? 'Restart & install'
              : downloading
                ? `Downloading ${percent}%`
                : errored
                  ? 'Retry download'
                  : 'Install update'}
          </button>
        ) : (
          <a
            className="update-notice-primary"
            href={release.downloadUrl || PUBLIC_RELEASES_URL}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="download" size={14} />
            Download for Windows
          </a>
        )}
        <a
          className="update-notice-link"
          href={PUBLIC_RELEASES_URL}
          target="_blank"
          rel="noreferrer"
        >
          Release notes
        </a>
      </footer>
    </aside>
  )
}
