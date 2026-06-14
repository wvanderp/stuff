import { useEffect, useRef, useState } from 'react'

type EditableStringListProps = {
  values: string[]
  label: string
  onSave: (values: string[]) => Promise<unknown> | unknown
  emptyText?: string
  displayClassName?: string
  itemClassName?: string
}

const parseList = (value: string) =>
  value
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter(Boolean)

const formatList = (values: string[]) => values.join('\n')

export default function EditableStringList({
  values,
  label,
  onSave,
  emptyText = 'Tap to add',
  displayClassName = '',
  itemClassName = '',
}: EditableStringListProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState(formatList(values))
  const [error, setError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (isEditing) {
      textareaRef.current?.focus()
      textareaRef.current?.select()
    }
  }, [isEditing])

  const finishEditing = async () => {
    const nextValues = parseList(draft)
    if (formatList(nextValues) === formatList(values)) {
      setError(null)
      setIsEditing(false)
      return
    }

    try {
      await onSave(nextValues)
      setError(null)
      setIsEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
      textareaRef.current?.focus()
    }
  }

  const cancelEditing = () => {
    setDraft(formatList(values))
    setError(null)
    setIsEditing(false)
  }

  const startEditing = () => {
    setDraft(formatList(values))
    setError(null)
    setIsEditing(true)
  }

  if (isEditing) {
    return (
      <div>
        <textarea
          ref={textareaRef}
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
          rows={Math.max(3, values.length)}
          className="w-full rounded-lg border border-blue-700 bg-gray-900 px-3 py-2 text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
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
      {values.length === 0 ? (
        <span className="text-sm text-gray-500">{emptyText}</span>
      ) : (
        <span className="flex flex-wrap gap-2">
          {values.map((value, index) => (
            <span key={`${value}-${index}`} className={itemClassName}>
              {value}
            </span>
          ))}
        </span>
      )}
    </button>
  )
}
