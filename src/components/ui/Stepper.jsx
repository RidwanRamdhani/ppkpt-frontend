export default function Stepper({ steps, current }) {
  const activeIndex = Math.min(Math.max(current, 1), steps.length) - 1
  const progress = ((activeIndex + 1) / steps.length) * 100
  return <nav className="stepper" aria-label="Tahapan formulir">
    <ol className="stepper-list" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>{steps.map((step, index) => { const number = index + 1; const active = number <= current; const complete = number < current; return <li key={step} className={`stepper-item${active ? ' is-active' : ''}${complete ? ' is-complete' : ''}`} aria-current={number === current ? 'step' : undefined}><span className="stepper-number">{number}</span><span className="stepper-label">{step}</span></li> })}</ol>
    <div className="stepper-compact">
      <span>Langkah <strong>{activeIndex + 1}</strong> dari {steps.length}</span>
      <strong className="stepper-compact-label">{steps[activeIndex]}</strong>
      <span className="stepper-progress" aria-hidden="true"><span style={{ width: `${progress}%` }} /></span>
    </div>
  </nav>
}
