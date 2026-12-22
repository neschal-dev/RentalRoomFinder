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

// The other person in a conversation, as set in their account.
export type Person = { name: string; imageUrl: string | null };

// One row of the inbox.
export type InboxRow = {
  id: string;
  you: "owner" | "tenant"; // which side the signed-in person is on
  other: Person;
  listing: ChatListing | null;
  lastMessage: { body: string; fromYou: boolean; createdAt: string } | null;
  lastMessageAt: string;
  unread: number;
};

// One open thread.
export type Thread = {
  id: string;
  you: "owner" | "tenant";
  other: Person;
  listing:
    (ChatListing & { rentPrice: number; coverUrl: string | null }) | null;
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

// "5 minutes ago", "9 hours ago", "2 days ago".
export function timeAgo(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  const words = new Intl.RelativeTimeFormat("en", { numeric: "always" });
  if (minutes < 60) return words.format(-minutes, "minute");
  if (minutes < 60 * 24) return words.format(-Math.floor(minutes / 60), "hour");
  if (minutes < 60 * 24 * 30)
    return words.format(-Math.floor(minutes / 60 / 24), "day");
  return words.format(-Math.floor(minutes / 60 / 24 / 30), "month");
}
