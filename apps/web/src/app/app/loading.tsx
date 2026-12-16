export default function Loading() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Loading">
      <div className="h-9 w-64 rounded-xl bg-mist" />
      <div className="grid gap-5 md:grid-cols-2">
        <div className="h-56 rounded-2xl bg-mist" />
        <div className="h-56 rounded-2xl bg-mist" />
      </div>
    </div>
  );
}
