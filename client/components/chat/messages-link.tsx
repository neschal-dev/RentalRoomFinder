"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { useUnread } from "@/components/chat/use-unread";

// The speech-bubble in the top bar. The red dot shows how many messages are waiting.
export function MessagesLink() {
  const unread = useUnread();
  return (
    <Link
      href="/account/messages"
      aria-label={unread > 0 ? `Messages, ${unread} unread` : "Messages"}
      className="relative flex size-9 items-center justify-center rounded-full hover:bg-muted sm:size-11"
    >
      <MessageCircle className="size-5" aria-hidden="true" />
      {unread > 0 && (
        <span className="absolute right-0.5 top-0.5 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-4 text-white sm:right-1 sm:top-1">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}
