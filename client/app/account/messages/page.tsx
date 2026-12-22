import { MessageCircle } from "lucide-react";

// What the right side shows before a chat is picked. Phones do not see it: they show the list.
export default function InboxPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
      <MessageCircle
        className="size-10 text-muted-foreground"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <p className="font-medium">No chat selected</p>
      <p className="max-w-xs text-sm text-muted-foreground">
        Pick a person on the left to read and reply.
      </p>
    </div>
  );
}
