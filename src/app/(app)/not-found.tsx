import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid gap-2">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-sm text-muted-foreground">It doesn&apos;t exist, or your roles don&apos;t give access to it.</p>
      <Link href="/" className="text-sm underline">Back to Home</Link>
    </div>
  );
}
