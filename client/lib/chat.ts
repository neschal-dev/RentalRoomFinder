// Types and small helpers for chat. These match what the server sends (server/src/chat).

export type ChatMessage = {
  id: string;
  fromYou: boolean;
  body: string;
  createdAt: string;
  read: boolean;
};

type ChatListing = {
  id: string;
  title: string;
  area: string;
  propertyType: string;
};

// One row of the inbox.
export type InboxRow = {
  id: string;
  you: "owner" | "tenant"; // which side the signed-in person is on
  listing: ChatListing | null;
  lastMessage: { body: string; fromYou: boolean; createdAt: string } | null;
  lastMessageAt: string;
  unread: number;
};

// One open thread.
export type Thread = {
  id: string;
  you: "owner" | "tenant";
  listing: (ChatListing & { rentPrice: number }) | null;
  messages: ChatMessage[];
};

export const MAX_MESSAGE_LENGTH = 1000;

// How often an open page asks the server "anything new?", in milliseconds.
export const THREAD_POLL_MS = 4000;
export const INBOX_POLL_MS = 15000;

// "3:42 pm" for today, "Yesterday", or "12 Dec" for older messages.
export function shortTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) {
    return date
      .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
      .toLowerCase();
  }
  const yesterday = new Date(now.getTime() - 24 * 3600 * 1000);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

// Who the other person is. The site does not keep names, so a thread is named after the room.
export function otherSide(you: "owner" | "tenant"): string {
  return you === "owner" ? "Interested tenant" : "Owner";
}

// Adds new messages to the list and drops any that are already there (a sent message can come
// back again from the next check). Keeps oldest first.
export function mergeMessages(
  old: ChatMessage[],
  fresh: ChatMessage[],
): ChatMessage[] {
  const known = new Set(old.map((m) => m.id));
  const added = fresh.filter((m) => !known.has(m.id));
  if (added.length === 0) return old;
  return [...old, ...added].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
}
