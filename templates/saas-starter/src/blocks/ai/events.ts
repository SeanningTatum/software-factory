import { Schema } from "effect";

const AiReplied = Schema.TaggedStruct("ai_replied", {
  model: Schema.String.check(Schema.isMaxLength(128)),
});

export const events = [AiReplied] as const;

export const metric = {
  name: "Chat replies per active user",
  events: ["ai_replied"],
} as const;
