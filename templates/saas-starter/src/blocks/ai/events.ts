import { Schema } from "effect";

const AiReplyStarted = Schema.TaggedStruct("ai_reply_started", {});

export const events = [AiReplyStarted] as const;

export const metric = {
  name: "Chat replies per active user",
  events: ["ai_reply_started"],
} as const;
