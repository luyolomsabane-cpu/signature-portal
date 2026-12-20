import { useEffect, useRef } from 'react'

export function Modal({ open, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return <dialog ref={ref} onClose={onClose}><div className="in">{open && children}</div></dialog>
}

export function Toast({ text, clear }) {
  useEffect(() => { if (!text) return; const t = setTimeout(clear, 3500); return () => clearTimeout(t) }, [text, clear])
  return text ? <div className="toast" role="status">{text}</div> : null
}

export function Field({ label, children }) { return <label>{label}{children}</label> }

export function Row({ title, sub, children }) {
  return <div className="row"><div><div>{title}</div>{sub && <div className="muted">{sub}</div>}</div><div className="right">{children}</div></div>
}

export function CopyButton({ text, label = 'Copy' }) {
  const ref = useRef(null)
  return <button ref={ref} onClick={() => navigator.clipboard?.writeText(text).then(() => { ref.current.textContent = 'Copied' }, () => { ref.current.textContent = 'Select the text to copy' })}>{label}</button>
}
