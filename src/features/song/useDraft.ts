import { useState } from 'react'

/**
 * What is written in a field, while it differs from what is saved: a tempo is typed digit by digit.
 * `save` returns false for something that cannot be saved.
 */
export function useDraft(saved: string, save: (text: string) => boolean) {
  const [draft, setDraft] = useState<{ text: string; isValid: boolean } | null>(null)
  const [isLeft, setIsLeft] = useState(false)

  return {
    text: draft?.text ?? saved,
    /** Not shown while someone is still typing */
    isWrong: isLeft && draft !== null && !draft.isValid,
    write: (text: string) => {
      setDraft({ text, isValid: save(text) })
      setIsLeft(false)
    },
    leave: () => {
      setIsLeft(true)
      if (draft?.isValid) setDraft(null)
    },
    /** Shows what is saved again */
    reset: () => setDraft(null),
  }
}
