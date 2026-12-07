import { Option, Schema } from "effect";

const Usage = Schema.Struct({
  model: Schema.String,
  inputTokens: Schema.Number,
  outputTokens: Schema.Number,
});
type Usage = typeof Usage.Type;

export const ChatEvent = Schema.Union([
  Schema.Struct({ text: Schema.String }),
  Schema.Struct({ thinking: Schema.String }),
  Schema.Struct({ done: Usage }),
]);
export type ChatEvent = typeof ChatEvent.Type;

export interface ReplyStats extends Usage {
  readonly firstMs: number;
  readonly totalMs: number;
}

const Text = Schema.optionalKey(Schema.NullOr(Schema.String));

const ModelChunk = Schema.Struct({
  choices: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        delta: Schema.optionalKey(
          Schema.Struct({ content: Text, reasoning: Text, reasoning_content: Text }),
        ),
      }),
    ),
  ),
  response: Text,
  usage: Schema.optionalKey(
    Schema.Struct({ prompt_tokens: Schema.Number, completion_tokens: Schema.Number }),
  ),
});

const readChunk = Schema.decodeUnknownOption(Schema.fromJsonString(ModelChunk));
const readEvent = Schema.decodeUnknownOption(Schema.fromJsonString(ChatEvent));

export const parseEvent = (line: string): ChatEvent | undefined =>
  Option.getOrUndefined(readEvent(line));

export const encodeEvents = (events: ReadonlyArray<ChatEvent>) =>
  events.map((event) => `${JSON.stringify(event)}\n`).join("");

export const lines = () => {
  let rest = "";
  return new TransformStream<string, string>({
    transform(chunk, controller) {
      const parts = (rest + chunk).split("\n");
      rest = parts.pop() ?? "";
      for (const part of parts) if (part.trim()) controller.enqueue(part);
    },
    flush(controller) {
      if (rest.trim()) controller.enqueue(rest);
    },
  });
};

const modelEvents = (model: string) => {
  let usage: Usage = { model, inputTokens: 0, outputTokens: 0 };
  return new TransformStream<string, string>({
    transform(line, controller) {
      const chunk = Option.getOrUndefined(readChunk(line.replace(/^data:\s*/, "")));
      if (!chunk) return;
      const delta = chunk.choices?.[0]?.delta;
      const thinking = delta?.reasoning ?? delta?.reasoning_content;
      if (thinking) controller.enqueue(encodeEvents([{ thinking }]));
      const text = chunk.choices ? delta?.content : chunk.response;
      if (text) controller.enqueue(encodeEvents([{ text }]));
      if (!chunk.choices && chunk.usage)
        usage = {
          model,
          inputTokens: chunk.usage.prompt_tokens,
          outputTokens: chunk.usage.completion_tokens,
        };
    },
    flush(controller) {
      controller.enqueue(encodeEvents([{ done: usage }]));
    },
  });
};

export const normalize = (modelStream: ReadableStream<Uint8Array>, model: string) =>
  modelStream
    .pipeThrough(new TextDecoderStream() as TransformStream<Uint8Array, string>)
    .pipeThrough(lines())
    .pipeThrough(modelEvents(model))
    .pipeThrough(new TextEncoderStream());

const MS = 1000;
const seconds = (ms: number) => `${(ms / MS).toFixed(1)} s`;

export const describeStats = (stats: ReplyStats) =>
  [
    stats.model,
    `${stats.inputTokens} tokens in`,
    `${stats.outputTokens} tokens out`,
    `first word ${seconds(stats.firstMs)}`,
    `total ${seconds(stats.totalMs)}`,
  ].join(" · ");
