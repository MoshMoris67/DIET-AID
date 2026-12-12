export default function Loading() {
  return (
    <div className="section" aria-busy="true" aria-label="Loading"><div className="container-page">
      <div className="skeleton h-5 w-28 rounded-full" /><div className="skeleton mt-4 h-12 w-80 max-w-full rounded-2xl" />
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="overflow-hidden rounded-3xl bg-white ring-1 ring-line"><div className="skeleton aspect-square" /><div className="space-y-3 p-5"><div className="skeleton h-5 w-3/4 rounded" /><div className="skeleton h-4 w-1/2 rounded" /></div></div>)}</div>
    </div></div>
  );
}
