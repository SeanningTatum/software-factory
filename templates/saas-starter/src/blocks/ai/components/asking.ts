import { fromCallback } from "xstate";
import { NO_ANSWER } from "../constants.ts";
import { ask } from "../lib/ask-client.ts";
import type { ChatMessage } from "../lib/chat.ts";
import type { AskEvent } from "./chat.machine.ts";

export const asking = fromCallback<AskEvent, ReadonlyArray<ChatMessage>>(({ sendBack, input }) => {
  const abort = new AbortController();
  const fail = (message: string) => sendBack({ type: "FAIL", message });
  ask(
    input,
    (heard) => {
      if ("text" in heard) sendBack({ type: "DELTA", text: heard.text });
      else if ("thinking" in heard) sendBack({ type: "THINK", text: heard.thinking });
      else if ("stats" in heard) sendBack({ type: "DONE", stats: heard.stats });
      else fail(heard.failure);
    },
    abort.signal,
  ).catch(() => abort.signal.aborted || fail(NO_ANSWER));
  return () => abort.abort();
});
