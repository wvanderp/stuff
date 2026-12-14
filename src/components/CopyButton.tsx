import { useEffect, useState } from 'react'

type CopyState = 'idle' | 'copied' | 'failed'

const RESET_AFTER_MS = 2000

interface CopyButtonProps {
  text: string
  /** Accessible name, e.g. "Copy identifier of Garage". */
  label: string
}

export default function CopyButton({ text, label }: CopyButtonProps) {
  const [state, setState] = useState<CopyState>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timeout = setTimeout(() => setState('idle'), RESET_AFTER_MS)
    return () => clearTimeout(timeout)
  }, [state])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setState('copied')
    } catch {
      // The clipboard API is missing outside secure contexts or may be denied.
      setState('failed')
    }
  }

  return (
    <button
      type="button"
      aria-label={label}
      onClick={copy}
      className="shrink-0 rounded-lg bg-gray-800 px-3 py-2 text-sm font-medium text-gray-100 hover:bg-gray-700"
    >
      <span aria-live="polite">
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : 'Copy'}
      </span>
    </button>
  )
}
