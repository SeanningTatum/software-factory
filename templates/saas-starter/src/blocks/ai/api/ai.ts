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

export interface Model {
  run(
    model: string,
    input: {
      messages: ReadonlyArray<{ role: string; content: string }>;
      max_tokens: number;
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
    readonly receive: (
      userId: string,
      request: Request,
    ) => Effect.Effect<Reply, AiError | NotConfigured | RateLimited | InvalidInput>;
  }
>()("app/features/ai/Ai") {
  static readonly make = (
    model: Model | undefined,
    settings: AiSettings,
    limiter: Limiter | undefined,
  ) => {
    const chat = Effect.fn("Ai.chat")(function* (messages: ReadonlyArray<ChatMessage>) {
      if (settings.model === ECHO_MODEL)
        return { reply: `You said: ${messages.at(-1)?.content ?? ""}`, model: ECHO_MODEL };
      if (!model) return yield* new NotConfigured({ setting: "AI (Workers AI binding)" });
      const output = yield* outsideCall(
        "ai.run",
        () =>
          model.run(
            settings.model,
            {
              messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
              max_tokens: MAX_REPLY_TOKENS,
            },
            { gateway: { id: settings.gateway } },
          ),
        (cause) => new AiError({ model: settings.model, cause }),
        { model: settings.model, gateway: settings.gateway },
      );
      const reply = replyText(output);
      if (!reply) return yield* new AiError({ model: settings.model, cause: "empty reply" });
      return { reply, model: settings.model };
    });

    const receive = Effect.fn("Ai.receive")(function* (userId: string, request: Request) {
      yield* checkLimit(limiter, userId);
      const body = yield* readBody(request, MAX_BODY_BYTES);
      const { messages } = yield* Schema.decodeUnknownEffect(ChatRequest)(body).pipe(
        Effect.mapError((issue) => new InvalidInput({ issues: String(issue) })),
      );
      return yield* chat(messages);
    });

    return Ai.of({ chat, receive });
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
