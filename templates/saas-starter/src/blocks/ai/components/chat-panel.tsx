import { useMachine } from "@xstate/react";
import { type FormEvent, useId } from "react";
import { fromPromise } from "xstate";
import { Button } from "#/blocks/ui/components/button.tsx";
import { Input } from "#/blocks/ui/components/input.tsx";
import { Label } from "#/blocks/ui/components/label.tsx";
import { useHydrated } from "#/blocks/ui/components/use-hydrated.ts";
import { CHAT_ENDPOINT, MAX_MESSAGE_CHARS } from "../constants.ts";
import type { ChatMessage } from "../lib/chat.ts";
import { chatMachine } from "./chat.machine.ts";

const ask = async (messages: ReadonlyArray<ChatMessage>) => {
  const response = await fetch(CHAT_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages }),
  });
  const body = (await response.json().catch(() => ({}))) as { reply?: string; message?: string };
  if (!response.ok || !body.reply)
    return Promise.reject(new Error(body.message ?? "The model didn't answer."));
  return body.reply;
};

const speaker = { user: "You", assistant: "AI" } as const;

export function ChatPanel() {
  const id = useId();
  const hydrated = useHydrated();
  const [snapshot, dispatch] = useMachine(
    chatMachine.provide({ actors: { ask: fromPromise(({ input }) => ask(input)) } }),
  );
  const busy = snapshot.matches("sending");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    dispatch({ type: "SEND", text: String(new FormData(form).get("message") ?? "") });
    form.reset();
  };
  const retry = () => dispatch({ type: "RETRY" });

  return (
    <div className="flex flex-col gap-4">
      <ol aria-live="polite" aria-label="Conversation" className="flex flex-col gap-3 text-sm">
        {snapshot.context.messages.map((message, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: turns are only ever appended
          <li key={index} className="flex flex-col gap-1">
            <span className="font-medium text-muted-foreground">{speaker[message.role]}</span>
            <p className="whitespace-pre-wrap">{message.content}</p>
          </li>
        ))}
        {busy && <li className="text-muted-foreground">Thinking…</li>}
      </ol>
      {snapshot.context.error && (
        <p role="alert" className="text-sm text-destructive">
          {snapshot.context.error}
        </p>
      )}
      {snapshot.matches("failed") && (
        <Button size="sm" className="self-start" onClick={retry}>
          Try again
        </Button>
      )}
      <form onSubmit={submit} className="flex items-end gap-2">
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor={id}>Message</Label>
          <Input
            id={id}
            name="message"
            autoComplete="off"
            required
            maxLength={MAX_MESSAGE_CHARS}
            disabled={!hydrated || !snapshot.matches("idle")}
          />
        </div>
        <Button type="submit" disabled={!hydrated || !snapshot.matches("idle")}>
          Send
        </Button>
      </form>
    </div>
  );
}
