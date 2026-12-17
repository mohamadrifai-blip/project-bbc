import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid max-w-xl gap-2 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-sm text-muted-foreground">It doesn&apos;t exist, or your roles don&apos;t give access to it.</p>
      <Link href="/" className="text-sm font-medium text-primary hover:underline">Back to Needs you</Link>
    </div>
  );
}
