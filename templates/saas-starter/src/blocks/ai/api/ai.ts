import { Context, Effect, Layer, Schema } from "effect";
import { readBody } from "#/app/body.ts";
import { CloudflareEnv, setting } from "#/app/env.ts";
import { InvalidInput, NotConfigured, type RateLimited } from "#/app/errors.ts";
import { binding } from "#/blocks/shared/binding.ts";
import { outsideCall } from "#/blocks/shared/call.ts";
import { checkLimit, type Limiter } from "#/blocks/shared/rate-limit.ts";
import {
  DEFAULT_GATEWAY,
  DEFAULT_MODEL,
  ECHO_MODEL,
  MAX_MESSAGE_CHARS,
  MAX_MESSAGES,
  MAX_REPLY_TOKENS,
  SYSTEM_PROMPT,
} from "../constants.ts";
import { AiError } from "../errors.ts";
import { type ChatMessage, ChatRequest, replyText } from "../lib/chat.ts";
import { encodeEvents, normalize } from "../lib/stream.ts";

export interface Model {
  run(
    model: string,
    input: {
      messages: ReadonlyArray<{ role: string; content: string }>;
      max_tokens: number;
      stream?: boolean;
    },
    options: { gateway: { id: string } },
  ): Promise<unknown>;
}

export interface AiSettings {
  readonly model: string;
  readonly gateway: string;
}

export interface Reply {
  readonly reply: string;
  readonly model: string;
}

const MAX_BODY_BYTES = MAX_MESSAGES * MAX_MESSAGE_CHARS * 4;

export class Ai extends Context.Service<
  Ai,
  {
    readonly chat: (
      messages: ReadonlyArray<ChatMessage>,
    ) => Effect.Effect<Reply, AiError | NotConfigured>;
    readonly stream: (
      messages: ReadonlyArray<ChatMessage>,
    ) => Effect.Effect<ReadableStream<Uint8Array>, AiError | NotConfigured>;
    readonly receive: (
      userId: string,
      request: Request,
    ) => Effect.Effect<
      ReadableStream<Uint8Array>,
      AiError | NotConfigured | RateLimited | InvalidInput
    >;
  }
>()("app/features/ai/Ai") {
  static readonly make = (
    model: Model | undefined,
    settings: AiSettings,
    limiter: Limiter | undefined,
  ) => {
    const echo = (messages: ReadonlyArray<ChatMessage>) =>
      `You said: ${messages.at(-1)?.content ?? ""}`;

    const run = Effect.fn("Ai.run")(function* (
      messages: ReadonlyArray<ChatMessage>,
      stream: boolean,
    ) {
      if (!model) return yield* new NotConfigured({ setting: "AI (Workers AI binding)" });
      return yield* outsideCall(
        "ai.run",
        () =>
          model.run(
            settings.model,
            {
              messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
              max_tokens: MAX_REPLY_TOKENS,
              stream,
            },
            { gateway: { id: settings.gateway } },
          ),
        (cause) => new AiError({ model: settings.model, cause }),
        { model: settings.model, gateway: settings.gateway, stream },
      );
    });

    const chat = Effect.fn("Ai.chat")(function* (messages: ReadonlyArray<ChatMessage>) {
      if (settings.model === ECHO_MODEL) return { reply: echo(messages), model: ECHO_MODEL };
      const reply = replyText(yield* run(messages, false));
      if (!reply) return yield* new AiError({ model: settings.model, cause: "empty reply" });
      return { reply, model: settings.model };
    });

    const stream = Effect.fn("Ai.stream")(function* (messages: ReadonlyArray<ChatMessage>) {
      if (settings.model === ECHO_MODEL) {
        const done = { model: ECHO_MODEL, inputTokens: 0, outputTokens: 0 };
        const body = encodeEvents([{ text: echo(messages) }, { done }]);
        return new Blob([body]).stream() as ReadableStream<Uint8Array>;
      }
      const output = yield* run(messages, true);
      if (!(output instanceof ReadableStream))
        return yield* new AiError({ model: settings.model, cause: "not a stream" });
      return normalize(output as ReadableStream<Uint8Array>, settings.model);
    });

    const receive = Effect.fn("Ai.receive")(function* (userId: string, request: Request) {
      yield* checkLimit(limiter, userId);
      const body = yield* readBody(request, MAX_BODY_BYTES);
      const { messages } = yield* Schema.decodeUnknownEffect(ChatRequest)(body).pipe(
        Effect.mapError((issue) => new InvalidInput({ issues: String(issue) })),
      );
      return yield* stream(messages);
    });

    return Ai.of({ chat, stream, receive });
  };

  static readonly layer = Layer.effect(
    Ai,
    Effect.gen(function* () {
      const env = yield* CloudflareEnv;
      return Ai.make(
        binding<Model>(env, "AI"),
        {
          model: setting(env, "AI_MODEL") ?? DEFAULT_MODEL,
          gateway: setting(env, "AI_GATEWAY_ID") ?? DEFAULT_GATEWAY,
        },
        binding<Limiter>(env, "AI_LIMITER"),
      );
    }),
  );
}
