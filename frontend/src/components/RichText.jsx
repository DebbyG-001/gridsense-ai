import { Fragment } from 'react'

// Minimal, safe renderer for model output: **bold**, "- " / "* " bullets, "#" headings. No raw HTML.
const inline = (t) =>
  t.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
    p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p.replace(/`/g, '')}</Fragment>)

export default function RichText({ text, className = '' }) {
  const blocks = []
  let list = []
  const flush = () => { if (list.length) { blocks.push({ type: 'ul', items: list }); list = [] } }
  text.split('\n').forEach((raw) => {
    const line = raw.trimEnd()
    const m = line.match(/^\s*[-*•]\s+(.*)/)
    if (m) { list.push(m[1]); return }
    flush()
    if (!line.trim()) return
    const h = line.match(/^#{1,4}\s+(.*)/)
    blocks.push(h ? { type: 'h', text: h[1] } : { type: 'p', text: line })
  })
  flush()
  return (
    <div className={`space-y-2 text-sm leading-relaxed ${className}`}>
      {blocks.map((b, i) =>
        b.type === 'ul' ? <ul key={i} className="list-disc space-y-1 pl-5">{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ul>
        : b.type === 'h' ? <h4 key={i} className="pt-1 text-sm font-semibold">{inline(b.text)}</h4>
        : <p key={i}>{inline(b.text)}</p>)}
    </div>
  )
}
