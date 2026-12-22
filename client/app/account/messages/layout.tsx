"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";
import { ConversationList } from "@/components/chat/conversation-list";
import { cn } from "@/lib/utils";

// The Messages screen: the list of chats on the left and the open chat on the right. The
// list stays in place while you move between chats. A phone has room for only one of the
// two, so it shows the list first and the chat after you tap one.
export default function MessagesLayout({ children }: { children: ReactNode }) {
  // The id of the open chat, or null on /account/messages itself.
  const activeId = useSelectedLayoutSegment();

  return (
    <div className="flex min-h-0 flex-1">
      <aside
        className={cn(
          "w-full min-w-0 md:w-80 md:shrink-0 md:border-r",
          activeId && "hidden md:block",
        )}
      >
        <ConversationList activeId={activeId ?? undefined} />
      </aside>
      <section
        className={cn(
          "min-h-0 min-w-0 flex-1 flex-col",
          activeId ? "flex" : "hidden md:flex",
        )}
      >
        {children}
      </section>
    </div>
  );
}
