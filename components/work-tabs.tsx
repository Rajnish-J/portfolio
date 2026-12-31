export type WorkFilterValue = 'all' | 'personal' | 'professional'

const labels = { personal: 'Personal Builds', professional: 'Office Work' }

export function WorkTabs({
  value,
  onChange,
  allLabel,
}: {
  value: WorkFilterValue
  onChange: (value: WorkFilterValue) => void
  allLabel: string
}) {
  return (
    <div className="work-tabs" role="tablist" aria-label="Filter work">
      {(['all', 'personal', 'professional'] as const).map((item) => (
        <button
          key={item}
          type="button"
          role="tab"
          aria-selected={value === item}
          className={value === item ? 'active' : ''}
          onClick={() => onChange(item)}
        >
          {item === 'all' ? allLabel : labels[item]}
        </button>
      ))}
    </div>
  )
}
