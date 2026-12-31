/** What we know about someone, with its name above it. */
export function Facts({ facts }: { facts: [label: string, value: React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {facts.map(([label, value]) => <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="font-semibold wrap-anywhere">{value || <span className="font-normal text-muted">Bilinmiyor</span>}</dd></div>)}
    </dl>
  );
}
