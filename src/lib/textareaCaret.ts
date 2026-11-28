// Utility to calculate (x, y) coordinates of a character index in a textarea
// Inspired by get-textarea-caret-position

const properties = [
  'direction',
  'boxSizing',
  'width',
  'height',
  'overflowX',
  'overflowY',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'borderStyle',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'fontStyle',
  'fontVariant',
  'fontWeight',
  'fontStretch',
  'fontSize',
  'fontSizeAdjust',
  'lineHeight',
  'fontFamily',
  'textAlign',
  'textTransform',
  'textIndent',
  'textDecoration',
  'letterSpacing',
  'wordSpacing',
  'tabSize',
  'MozTabSize'
]

export function getCaretCoordinates(element: HTMLTextAreaElement, position: number) {
  const isBrowser = (typeof window !== 'undefined')
  if (!isBrowser) return { top: 0, left: 0, height: 0 }

  let div = document.getElementById('textarea-caret-position-mirror-div')
  if (!div) {
    div = document.createElement('div')
    div.id = 'textarea-caret-position-mirror-div'
    document.body.appendChild(div)
  }

  const style = div.style
  const computed = window.getComputedStyle ? window.getComputedStyle(element) : (element as any).currentStyle

  style.whiteSpace = 'pre-wrap'
  style.wordWrap = 'break-word'
  style.position = 'absolute'
  style.visibility = 'hidden'
  // style.top = element.offsetTop + 'px'
  // style.left = element.offsetLeft + 'px'

  properties.forEach(prop => {
    (style as any)[prop] = computed[prop]
  })

  // Firefox workaround
  if (isBrowser && (window as any).mozInnerScreenX != null) {
    if (element.scrollHeight > parseInt(computed.height))
      style.overflowY = 'scroll'
  } else {
    style.overflow = 'hidden' 
  }

  div.textContent = element.value.substring(0, position)
  
  const span = document.createElement('span')
  span.textContent = element.value.substring(position) || '.'
  div.appendChild(span)

  const coordinates = {
    top: span.offsetTop + parseInt(computed['borderTopWidth']),
    left: span.offsetLeft + parseInt(computed['borderLeftWidth']),
    height: parseInt(computed['lineHeight'])
  }

  return coordinates
}

// Optimized reverse function using a single DOM render
export function getCharIndexFromEvent(e: React.MouseEvent | MouseEvent | React.DragEvent, element: HTMLTextAreaElement): number {
  const rect = element.getBoundingClientRect()
  const x = e.clientX - rect.left + element.scrollLeft
  const y = e.clientY - rect.top + element.scrollTop

  let div = document.createElement('div')
  const computed = window.getComputedStyle ? window.getComputedStyle(element) : (element as any).currentStyle

  div.style.whiteSpace = 'pre-wrap'
  div.style.wordWrap = 'break-word'
  div.style.position = 'absolute'
  div.style.visibility = 'hidden'
  div.style.width = computed.width

  properties.forEach(prop => {
    (div.style as any)[prop] = computed[prop]
  })

  // Build HTML with each char wrapped in a span
  const text = element.value
  let html = ''
  for (let i = 0; i < text.length; i++) {
    const char = text[i] === '\n' ? '<br>' : text[i] === ' ' ? '&nbsp;' : text[i]
    html += `<span data-index="${i}">${char}</span>`
  }
  div.innerHTML = html
  document.body.appendChild(div)

  const spans = div.childNodes
  let closestIndex = 0
  let minDistance = Infinity

  for (let i = 0; i < spans.length; i++) {
    const span = spans[i] as HTMLElement
    if (span.nodeType !== 1) continue

    const spanTop = span.offsetTop
    const spanLeft = span.offsetLeft
    
    // Distance squared to center of span (approximate)
    const dx = spanLeft - x
    const dy = spanTop - y
    const dist = dx * dx + dy * dy

    if (dist < minDistance) {
      minDistance = dist
      closestIndex = i
    }
  }

  document.body.removeChild(div)
  return closestIndex
}
