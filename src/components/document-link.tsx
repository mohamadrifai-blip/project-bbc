"use client";

import { Download, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { isPreviewable } from "@/lib/preview";
import { cn } from "@/lib/utils";

/** A stored file: PDFs and images open in an in-app preview, anything else downloads. */
export function DocumentLink({
  id,
  fileName,
  mimeType,
  className,
  children,
}: {
  id: string;
  fileName: string;
  mimeType: string;
  className?: string;
  children?: ReactNode;
}) {
  const href = `/documents/${id}`;
  if (!isPreviewable(mimeType)) {
    return <a href={href} className={className}>{children ?? fileName}</a>;
  }
  const view = `${href}?view=1`;
  return (
    <Dialog>
      <DialogTrigger className={cn("cursor-pointer text-left", className)}>{children ?? fileName}</DialogTrigger>
      <DialogContent className="flex h-[calc(100dvh-2rem)] flex-col sm:max-w-5xl">
        <DialogHeader className="pr-8">
          <DialogTitle className="text-base break-all">{fileName}</DialogTitle>
          <DialogDescription className="sr-only">File preview</DialogDescription>
        </DialogHeader>
        {mimeType === "application/pdf" ? (
          <iframe src={view} title={fileName} className="min-h-0 w-full flex-1 rounded-md border bg-muted" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL behind a permission check; the optimizer cannot fetch it
          <img src={view} alt={fileName} className="min-h-0 w-full flex-1 rounded-md bg-muted object-contain" />
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button asChild variant="outline" size="sm"><a href={view} target="_blank" rel="noreferrer"><ExternalLink />Open in new tab</a></Button>
          <Button asChild variant="outline" size="sm"><a href={href}><Download />Download</a></Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
