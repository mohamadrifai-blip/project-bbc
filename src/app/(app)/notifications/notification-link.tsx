"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { markRead } from "./actions";

/** Opening a notification marks it read; the navigation does not wait for that. */
export function NotificationLink({ id, unread, ...props }: ComponentProps<typeof Link> & { id: string; unread: boolean }) {
  return <Link {...props} onClick={unread ? () => void markRead(id) : undefined} />;
}
