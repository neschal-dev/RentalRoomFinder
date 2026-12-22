"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Show, SignInButton, useAuth } from "@clerk/nextjs";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form-field";
import { createApi } from "@/lib/api";
import { MAX_MESSAGE_LENGTH } from "@/lib/chat";
import { DEMO } from "@/lib/demo";
import { errorLines } from "@/lib/listings";
import { Spinner } from "@/components/ui/spinner";

// The box on a room's page where a tenant writes to the owner. Sending opens the conversation.
export function MessageOwner({
  listingId,
  title,
  ownerName,
}: {
  listingId: string;
  title: string;
  ownerName: string;
}) {
  const router = useRouter();
  // "Sita Shrestha" -> "Sita". The generic fallback name reads better as "the owner".
  const firstName =
    ownerName === "FindMeAPlace user" ? "the owner" : ownerName.split(" ")[0];
  const { getToken } = useAuth();
  const api = useMemo(() => createApi(getToken), [getToken]);
  const [body, setBody] = useState(`Hi, is "${title}" still available? `);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    if (DEMO) return router.push("/account/messages");
    setSending(true);
    setError("");
    try {
      const { data } = await api.post<{ id: string }>("/conversations", {
        listingId,
        body: body.trim(),
      });
      router.push(`/account/messages/${data.id}`);
    } catch (e) {
      setError(errorLines(e)[0] ?? "Could not send.");
      setSending(false);
    }
  }

  // Plain JSX, not an inner component: an inner component would be rebuilt on every key press
  // and the text box would lose focus.
  const composer = (
    <>
      <Textarea
        rows={3}
        value={body}
        maxLength={MAX_MESSAGE_LENGTH}
        onChange={(e) => setBody(e.target.value)}
        aria-label={`Your message to ${firstName}`}
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button
        className="w-full"
        disabled={sending || body.trim().length === 0}
        onClick={send}
      >
        {sending ? <Spinner /> : <MessageCircle />}{" "}
        {sending ? "Sending…" : "Send message"}
      </Button>
    </>
  );

  return (
    <div className="space-y-3">
      <p className="text-sm font-bold">Message {firstName}</p>
      {DEMO ? (
        composer
      ) : (
        <>
          <Show when="signed-out">
            <SignInButton mode="redirect">
              <Button className="w-full">
                <MessageCircle /> Sign in to message {firstName}
              </Button>
            </SignInButton>
          </Show>
          <Show when="signed-in">{composer}</Show>
        </>
      )}
    </div>
  );
}
