import { Fragment } from 'react'

function renderInline(text) {
  if (!text) return null
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g)
  return tokens.map((part, idx) => {
    if (!part) return null
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>
    }
    return <Fragment key={idx}>{part}</Fragment>
  })
}

export default function SafeMarkdown({ text }) {
  if (!text) return null

  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let idx = 0

  while (idx < lines.length) {
    const line = lines[idx].trim()

    if (!line) {
      idx += 1
      continue
    }

    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/)
    if (headingMatch) {
      blocks.push({ type: 'heading', text: headingMatch[2] })
      idx += 1
      continue
    }

    if (/^[-*•]\s+/.test(line)) {
      const items = []
      while (idx < lines.length && /^[-*•]\s+/.test(lines[idx].trim())) {
        items.push(lines[idx].trim().replace(/^[-*•]\s+/, ''))
        idx += 1
      }
      blocks.push({ type: 'ul', items })
      continue
    }

    if (/^\d+\.\s+/.test(line)) {
      const items = []
      while (idx < lines.length && /^\d+\.\s+/.test(lines[idx].trim())) {
        items.push(lines[idx].trim().replace(/^\d+\.\s+/, ''))
        idx += 1
      }
      blocks.push({ type: 'ol', items })
      continue
    }

    const paraLines = []
    while (
      idx < lines.length &&
      lines[idx].trim() &&
      !/^(#{1,3})\s+/.test(lines[idx].trim()) &&
      !/^[-*•]\s+/.test(lines[idx].trim()) &&
      !/^\d+\.\s+/.test(lines[idx].trim())
    ) {
      paraLines.push(lines[idx].trim())
      idx += 1
    }
    blocks.push({ type: 'p', text: paraLines.join(' ') })
  }

  return (
    <div className="chat-markdown">
      {blocks.map((block, bIdx) => {
        if (block.type === 'heading') {
          return <h4 key={bIdx}>{renderInline(block.text)}</h4>
        }
        if (block.type === 'ul') {
          return (
            <ul key={bIdx}>
              {block.items.map((item, iIdx) => (
                <li key={iIdx}>{renderInline(item)}</li>
              ))}
            </ul>
          )
        }
        if (block.type === 'ol') {
          return (
            <ol key={bIdx}>
              {block.items.map((item, iIdx) => (
                <li key={iIdx}>{renderInline(item)}</li>
              ))}
            </ol>
          )
        }
        return <p key={bIdx}>{renderInline(block.text)}</p>
      })}
    </div>
  )
}
