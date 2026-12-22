"use client";

import Link from "next/link";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { ChevronLeft, SendHorizontal } from "lucide-react";
import { Avatar } from "@/components/chat/avatar";
import { createApi } from "@/lib/api";
import {
  MAX_MESSAGE_LENGTH,
  THREAD_POLL_MS,
  mergeMessages,
  shortTime,
  type ChatMessage,
  type Thread,
} from "@/lib/chat";
import { DEMO } from "@/lib/demo";
import { errorLines, formatPrice } from "@/lib/listings";
import { cn } from "@/lib/utils";
import { Loading } from "@/components/ui/spinner";

const NOW = Date.now();
const DEMO_THREAD: Thread = {
  id: "demo-1",
  you: "tenant",
  other: { name: "Sita Shrestha", imageUrl: null },
  listing: {
    id: "x",
    title: "Room for students, Chaukot Road",
    area: "Chaukot Road",
    propertyType: "room",
    rentPrice: 5000,
    coverUrl: null,
  },
  messages: [
    {
      id: "1",
      fromYou: true,
      body: 'Hi, is "Room for students, Chaukot Road" still available?',
      createdAt: new Date(NOW - 3600000).toISOString(),
      read: true,
    },
    {
      id: "2",
      fromYou: false,
      body: "Yes, it is. You can visit at 5 pm tomorrow.",
      createdAt: new Date(NOW - 1800000).toISOString(),
      read: true,
    },
  ],
};

// One conversation. The page asks the server for new messages every few seconds
// (only the ones after the last message it has), so a reply shows up without a refresh.
export default function ThreadPage() {
  const { id } = useParams<{ id: string }>();
  return <ThreadView key={id} id={id} />;
}

function ThreadView({ id }: { id: string }) {
  const { isLoaded, getToken } = useAuth();
  const api = useMemo(() => createApi(getToken), [getToken]);

  const [thread, setThread] = useState<Thread | null>(
    DEMO ? DEMO_THREAD : null,
  );
  const [messages, setMessages] = useState<ChatMessage[]>(
    DEMO ? DEMO_THREAD.messages : [],
  );
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const lastTime = useRef<string | undefined>(undefined);

  // The newest message time we hold, so the next check only asks for what is newer.
  useEffect(() => {
    lastTime.current = messages[messages.length - 1]?.createdAt;
  }, [messages]);

  useEffect(() => {
    if (DEMO || !isLoaded) return;
    let stopped = false;

    async function load() {
      try {
        const { data } = await api.get<Thread>(`/conversations/${id}`, {
          params: lastTime.current ? { after: lastTime.current } : {},
        });
        if (stopped) return;
        setThread((old) => old ?? data);
        setMessages((old) => mergeMessages(old, data.messages));
        setError("");
      } catch (e) {
        const status = (e as { response?: { status?: number } }).response
          ?.status;
        if (!stopped)
          setError(
            status === 404
              ? "This conversation does not exist, or it is not yours."
              : "Could not load the messages.",
          );
      }
    }

    load();
    const timer = setInterval(load, THREAD_POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [api, id, isLoaded]);

  // Scroll to the newest message when one arrives.
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    try {
      if (DEMO) {
        setMessages((old) => [
          ...old,
          {
            id: String(Date.now()),
            fromYou: true,
            body,
            createdAt: new Date().toISOString(),
            read: false,
          },
        ]);
      } else {
        const { data } = await api.post<ChatMessage>(
          `/conversations/${id}/messages`,
          { body },
        );
        setMessages((old) => mergeMessages(old, [data]));
      }
      setText("");
    } catch (e) {
      setError(errorLines(e)[0] ?? "Could not send.");
    } finally {
      setSending(false);
    }
  }

  if (error && !thread) {
    return (
      <div className="space-y-4 p-4">
        <p className="text-danger">{error}</p>
        <Link href="/account/messages" className="underline">
          Back to messages
        </Link>
      </div>
    );
  }
  if (!thread) return <Loading className="flex-1 items-center" />;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b px-3 sm:px-4">
        {/* Phones only: back to the list, which is beside the chat on wide screens. */}
        <Link
          href="/account/messages"
          aria-label="Back to messages"
          className="flex size-9 items-center justify-center rounded-md hover:bg-muted md:hidden"
        >
          <ChevronLeft className="size-5" />
        </Link>
        <Avatar
          name={thread.other.name}
          imageUrl={thread.other.imageUrl}
          className="size-10"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{thread.other.name}</p>
          {thread.listing && (
            <p className="truncate text-xs text-muted-foreground">
              About: {thread.listing.title}
            </p>
          )}
        </div>
      </header>

      <div
        className="flex-1 space-y-2 overflow-y-auto px-3 py-4 sm:px-5"
        aria-live="polite"
      >
        {thread.listing && (
          <Link
            href={`/listings/${thread.listing.id}`}
            className="mx-auto mb-4 flex w-full max-w-sm items-center gap-3 rounded-lg border border-border bg-card p-2 hover:bg-muted"
          >
            <span className="relative size-16 shrink-0 overflow-hidden rounded-md bg-muted">
              {thread.listing.coverUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={thread.listing.coverUrl}
                  alt=""
                  className="size-full object-cover"
                />
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">
                {thread.listing.title}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {thread.listing.area}
              </span>
              <span className="block text-sm font-semibold">
                {formatPrice(thread.listing.rentPrice)}
                <span className="font-normal text-muted-foreground">
                  {" "}
                  a month
                </span>
              </span>
            </span>
          </Link>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={cn("flex", m.fromYou ? "justify-end" : "justify-start")}
          >
            <div
              className={cn(
                "max-w-[75%] rounded-lg px-3 py-1.5 text-sm lg:max-w-[60%]",
                m.fromYou ? "bg-primary text-primary-foreground" : "bg-muted",
              )}
            >
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p
                className={cn(
                  "mt-1 text-right text-[11px]",
                  m.fromYou
                    ? "text-primary-foreground/70"
                    : "text-muted-foreground",
                )}
              >
                {shortTime(m.createdAt)}
                {m.fromYou && (m.read ? " · Seen" : "")}
              </p>
            </div>
          </div>
        ))}
        <div ref={bottom} />
      </div>

      <div className="border-t border-border p-3 sm:px-5">
        {error && (
          <p role="alert" className="mb-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex items-end gap-2">
          <Textarea
            rows={1}
            value={text}
            maxLength={MAX_MESSAGE_LENGTH}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends. Shift+Enter makes a new line.
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Write a message"
            aria-label="Write a message"
            className="max-h-32 min-h-11 flex-1 resize-none rounded-md px-3 py-2.5"
          />
          <Button
            type="button"
            size="icon-lg"
            onClick={send}
            disabled={sending || text.trim().length === 0}
            aria-label="Send"
            className="size-11 rounded-md"
          >
            <SendHorizontal />
          </Button>
        </div>
      </div>
    </div>
  );
}
