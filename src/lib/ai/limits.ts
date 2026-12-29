/** What the assistant looks at; the panel sends no more than this, and the server reads no more */
export const AI_HISTORY = 10
/** Pictures are looked at only in the last messages */
export const AI_PICTURE_HISTORY = 3
/** Characters in one message: a long song sheet has about 5 000 */
export const MAX_AI_TEXT = 20_000
/** In bytes. Nine pictures of the size the panel makes, with room to spare */
export const MAX_AI_BODY = 20_000_000
