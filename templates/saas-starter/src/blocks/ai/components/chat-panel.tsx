import { useMachine } from "@xstate/react";
import { type FormEvent, useId } from "react";
import { Button } from "#/blocks/ui/components/button.tsx";
import { Input } from "#/blocks/ui/components/input.tsx";
import { Label } from "#/blocks/ui/components/label.tsx";
import { useHydrated } from "#/blocks/ui/components/use-hydrated.ts";
import { MAX_MESSAGE_CHARS } from "../constants.ts";
import { describeStats } from "../lib/stream.ts";
import { asking } from "./asking.ts";
import { chatMachine } from "./chat.machine.ts";

const speaker = { user: "You", assistant: "AI" } as const;

export function ChatPanel() {
  const id = useId();
  const hydrated = useHydrated();
  const [snapshot, dispatch] = useMachine(chatMachine.provide({ actors: { ask: asking } }));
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
      <ol aria-label="Conversation" className="flex flex-col gap-3 text-sm">
        {snapshot.context.messages.map((message, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: turns are only ever appended
          <li key={index} className="flex flex-col gap-1">
            <span className="font-medium text-muted-foreground">{speaker[message.role]}</span>
            {message.thinking && (
              <details className="text-xs text-muted-foreground">
                <summary className="cursor-pointer">Reasoning</summary>
                <p className="whitespace-pre-wrap pt-1">{message.thinking}</p>
              </details>
            )}
            <p className="whitespace-pre-wrap">{message.content}</p>
            {message.stats && (
              <p className="text-xs text-muted-foreground">{describeStats(message.stats)}</p>
            )}
          </li>
        ))}
        {busy && (
          <li className="flex flex-col gap-1">
            <span className="font-medium text-muted-foreground">{speaker.assistant}</span>
            {snapshot.context.thinking && !snapshot.context.partial && (
              <p className="whitespace-pre-wrap text-xs text-muted-foreground">
                {snapshot.context.thinking}
              </p>
            )}
            <p className="whitespace-pre-wrap">{snapshot.context.partial || "Thinking…"}</p>
          </li>
        )}
      </ol>
      <p aria-live="polite" className="sr-only">
        {busy ? "The model is answering." : snapshot.context.messages.at(-1)?.content}
      </p>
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
