export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-[#E8F0EE] dark:bg-[#1A2B27] ${className}`} />;
}

export function CardSkeletons({ count = 4 }) {
  return (
    <div className="grid md:grid-cols-2 gap-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-2xl border border-[#0F1C1A]/10 bg-[#FFFFFF] dark:bg-[#12201D] overflow-hidden">
          <Skeleton className="aspect-video rounded-none" />
          <div className="p-4 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
