export function PageSkeleton() {
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 space-y-6" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-64 rounded-xl ntrip-skeleton" />
      <div className="h-4 w-96 max-w-full rounded-lg ntrip-skeleton" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <div className="aspect-[4/3] rounded-2xl ntrip-skeleton" />
            <div className="h-4 w-3/4 rounded-md ntrip-skeleton" />
            <div className="h-3 w-1/2 rounded-md ntrip-skeleton" />
          </div>
        ))}
      </div>
    </div>
  );
}
