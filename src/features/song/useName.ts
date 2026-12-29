import { useRef, useState } from 'react'

/**
 * A field for a name nothing can be left without. It is saved at every letter; emptied, the name it
 * had when the writing began is saved again, so whichever way the field is left, nothing is lost.
 */
export function useName(saved: string, save: (name: string) => void) {
  const [text, setText] = useState<string | null>(null)
  const before = useRef(saved)

  return {
    value: text ?? saved,
    onFocus: () => {
      before.current = saved
    },
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setText(e.target.value)
      save(e.target.value.trim() || before.current)
    },
    onBlur: () => setText(null),
  }
}
