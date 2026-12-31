export default function Loading() {
  return (
    <div className="flex h-dvh items-center justify-center" role="status">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
