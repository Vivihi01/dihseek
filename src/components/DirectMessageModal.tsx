import { useEffect, useRef, useState } from 'react'
import { useMotionClose } from '../motion'
import type { ChatMessage, Member } from '../types'
import { formatUserId } from '../data'
import { Icon } from './Icon'
import { renderRich } from './ChatView'
import { Avatar, MemberName } from './ui'

export function DirectMessageModal({
  self,
  target,
  messages,
  onSend,
  onDeleteMessage,
  onClose,
  onNotify,
}: {
  self: Member
  target: Member
  messages: ChatMessage[]
  onSend: (text: string) => void
  onDeleteMessage: (messageId: string) => void
  onClose: () => void
  onNotify: (text: string) => void
}) {
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const { closing, requestClose } = useMotionClose(onClose)

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const submit = () => {
    const text = draft.trim()
    if (!text) return
    onSend(text)
    setDraft('')
  }

  return (
    <div
      className={`dm-overlay ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Direct messages with ${target.name}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <div className="dm-panel">
        <header className="dm-header">
          <Avatar
            name={target.name}
            hue={target.hue}
            src={target.avatar}
            size={42}
            status={target.status}
            showStatus
            frame={target.avatarFrame}
          />
          <div className="dm-header-copy">
            <strong>
              <MemberName member={target} />
            </strong>
            <span>
              @{target.username}
              {target.userId ? ` · ${formatUserId(target.userId)}` : ''}
            </span>
          </div>
          <button
            type="button"
            className="dm-close"
            onClick={requestClose}
            title="Close direct messages"
            aria-label="Close direct messages"
          >
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="dm-note">
          <Icon name="lock" size={12} />
          Direct messages stay on this device. You do not need to add each other first.
        </div>

        <div className="dm-scroll" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="dm-empty">
              <span className="dm-empty-icon">
                <Icon name="at" size={24} />
              </span>
              <strong>Start a conversation with {target.name}</strong>
              <span>This is a private local thread between your accounts.</span>
            </div>
          ) : (
            <div className="dm-thread">
              {messages.map((message, index) => {
                const mine =
                  message.authorId === self.id ||
                  message.authorId === `account:${self.username}` ||
                  (Boolean(self.userId) && message.authorId === self.userId)
                const author = mine ? self : target
                const previous = messages[index - 1]
                const grouped = previous?.authorId === message.authorId
                const deleted = Boolean(message.deleted)
                return (
                  <div
                    key={message.id}
                    className={`dm-message ${mine ? 'is-mine' : 'is-theirs'} ${
                      grouped ? 'is-grouped' : ''
                    } ${deleted ? 'is-deleted' : ''}`}
                  >
                    {!grouped && (
                      <Avatar
                        name={author.name}
                        hue={author.hue}
                        src={author.avatar}
                        size={30}
                        status={author.status}
                        showStatus
                        isSelf={mine}
                        frame={author.avatarFrame}
                      />
                    )}
                    <div className="dm-bubble-wrap">
                      {!grouped && (
                        <span className="dm-message-author">
                          {mine ? 'You' : target.name}
                          <span>{message.time}</span>
                        </span>
                      )}
                      <div className="dm-bubble-row">
                        {deleted ? (
                          <div className="dm-bubble is-deleted">
                            <Icon name="trash" size={12} />
                            This message was deleted.
                          </div>
                        ) : (
                          <div className="dm-bubble">{renderRich(message.content, true)}</div>
                        )}
                        {mine && !deleted && (
                          <button
                            type="button"
                            className="dm-delete"
                            title="Delete message"
                            aria-label="Delete message"
                            onClick={() => onDeleteMessage(message.id)}
                          >
                            <Icon name="trash" size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <footer className="dm-composer">
          <textarea
            ref={inputRef}
            value={draft}
            rows={1}
            maxLength={2000}
            placeholder={`Message @${target.username}`}
            aria-label={`Message ${target.name}`}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                submit()
              }
            }}
          />
          <button
            type="button"
            className="dm-emoji"
            title="Add a shortcode emoji"
            aria-label="Insert emoji"
            onClick={() => {
              setDraft((prev) => `${prev}:poop:`)
              onNotify('Shortcode added — it converts when you send')
              inputRef.current?.focus()
            }}
          >
            :poop:
          </button>
          <button
            type="button"
            className="dm-send"
            onClick={submit}
            disabled={!draft.trim()}
            title="Send message"
            aria-label="Send message"
          >
            <Icon name="send" size={17} />
          </button>
        </footer>
      </div>
    </div>
  )
}
