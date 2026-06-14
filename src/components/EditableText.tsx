import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

type EditableTextProps = {
  value: string
  label: string
  onSave: (value: string) => Promise<unknown> | unknown
  className?: string
  displayClassName?: string
  emptyText?: string
  multiline?: boolean
  required?: boolean
}

export default function EditableText({
  value,
  label,
  onSave,
  className = '',
  displayClassName = '',
  emptyText = 'Tap to add',
  multiline = false,
  required = false,
}: EditableTextProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null)

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [isEditing])

  const finishEditing = async () => {
    const nextValue = draft.trim()
    if (required && !nextValue) {
      setDraft(value)
      setError(null)
      setIsEditing(false)
      return
    }

    if (nextValue === value) {
      setError(null)
      setIsEditing(false)
      return
    }

    try {
      await onSave(nextValue)
      setError(null)
      setIsEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
      inputRef.current?.focus()
    }
  }

  const cancelEditing = () => {
    setDraft(value)
    setError(null)
    setIsEditing(false)
  }

  const startEditing = () => {
    setDraft(value)
    setError(null)
    setIsEditing(true)
  }

  if (isEditing) {
    const inputClasses = `w-full rounded-lg border border-blue-700 bg-gray-900 px-3 py-2 text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-600 ${className}`

    return (
      <div>
        {multiline ? (
          <textarea
            ref={inputRef as RefObject<HTMLTextAreaElement>}
            aria-label={label}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={finishEditing}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                cancelEditing()
              }
            }}
            rows={4}
            className={inputClasses}
          />
        ) : (
          <input
            ref={inputRef as RefObject<HTMLInputElement>}
            aria-label={label}
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={finishEditing}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                inputRef.current?.blur()
              }
              if (event.key === 'Escape') {
                event.preventDefault()
                cancelEditing()
              }
            }}
            className={inputClasses}
          />
        )}
        {error && <div className="mt-2 text-sm text-red-400">{error}</div>}
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={startEditing}
      className={`block w-full rounded-lg text-left focus:outline-none focus:ring-2 focus:ring-blue-600 ${displayClassName}`}
      aria-label={`Edit ${label}`}
    >
      {value ? value : <span className="text-gray-500">{emptyText}</span>}
    </button>
  )
}
