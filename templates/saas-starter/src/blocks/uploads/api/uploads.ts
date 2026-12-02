import { Context, DateTime, Effect, Layer } from "effect";
import { readForm } from "#/app/body.ts";
import { CloudflareEnv } from "#/app/env.ts";
import { InvalidInput, NotConfigured, NotFound, type RateLimited } from "#/app/errors.ts";
import { binding } from "#/blocks/shared/binding.ts";
import { outsideCall } from "#/blocks/shared/call.ts";
import { checkLimit, type Limiter } from "#/blocks/shared/rate-limit.ts";
import { MAX_FILES_PER_USER, PAGE_SIZE } from "../constants.ts";
import { FileLimitReached, StorageError, UploadRejected } from "../errors.ts";
import { type AllowedType, check, MAX_BYTES, type Rejection } from "../lib/validate.ts";

export interface StoredFile {
  readonly id: string;
  readonly name: string;
  readonly contentType: string;
  readonly size: number;
  readonly uploadedAt: string;
}

export interface FilePage {
  readonly files: ReadonlyArray<StoredFile>;
  readonly cursor: string | undefined;
}

export interface Bucket {
  put(
    key: string,
    value: ArrayBuffer,
    options: { httpMetadata: { contentType: string }; customMetadata: Record<string, string> },
  ): Promise<unknown>;
  get(key: string): Promise<{
    body: ReadableStream;
    httpMetadata?: { contentType?: string };
    customMetadata?: Record<string, string>;
  } | null>;
  delete(key: string): Promise<void>;
  list(options: {
    prefix: string;
    limit: number;
    cursor?: string;
    include?: Array<"customMetadata" | "httpMetadata">;
  }): Promise<{
    truncated: boolean;
    cursor?: string;
    objects: Array<{
      key: string;
      size: number;
      uploaded: Date;
      customMetadata?: Record<string, string>;
      httpMetadata?: { contentType?: string };
    }>;
  }>;
}
const HEAD_BYTES = 16;
const CURSOR_PATTERN = /^[\w+/=-]{1,1024}$/;
const FORM_OVERHEAD = 16 * 1024;
const NAME_MAX = 200;

const prefixFor = (userId: string) => `users/${userId}/`;
const newestFirst = (millis: number) => String(9_999_999_999_999 - millis).padStart(13, "0");
const safeName = (name: string) => name.replace(/[^\w.\- ]+/g, "_").slice(0, NAME_MAX) || "file";

export class Uploads extends Context.Service<
  Uploads,
  {
    readonly receive: (
      userId: string,
      request: Request,
    ) => Effect.Effect<
      StoredFile,
      UploadRejected | FileLimitReached | StorageError | RateLimited | NotConfigured | InvalidInput
    >;
    readonly upload: (
      userId: string,
      file: File,
    ) => Effect.Effect<
      StoredFile,
      UploadRejected | FileLimitReached | StorageError | NotConfigured
    >;
    readonly list: (
      userId: string,
      cursor?: string,
    ) => Effect.Effect<FilePage, StorageError | NotConfigured | InvalidInput>;
    readonly download: (
      userId: string,
      id: string,
    ) => Effect.Effect<Response, StorageError | NotFound | NotConfigured>;
    readonly remove: (
      userId: string,
      id: string,
    ) => Effect.Effect<void, StorageError | NotConfigured>;
  }
>()("app/features/uploads/Uploads") {
  static readonly make = (bucket: Bucket, limiter: Limiter | undefined) => {
    const call = <A>(operation: string, run: () => Promise<A>) =>
      outsideCall(`r2.${operation}`, run, (cause) => new StorageError({ operation, cause }));
    const reject = (reason: Rejection) => new UploadRejected({ reason });

    const upload = Effect.fn("Uploads.upload")(function* (userId: string, file: File) {
      const early = check(file);
      if (early) return yield* reject(early);
      const held = yield* call("count", () =>
        bucket.list({ prefix: prefixFor(userId), limit: MAX_FILES_PER_USER }),
      );
      if (held.objects.length >= MAX_FILES_PER_USER) return yield* new FileLimitReached();
      const bytes = yield* call("read", () => file.arrayBuffer());
      const late = check(file, new Uint8Array(bytes.slice(0, HEAD_BYTES)));
      if (late) return yield* reject(late);
      const now = yield* DateTime.now;
      const id = `${newestFirst(DateTime.toEpochMillis(now))}-${crypto.randomUUID()}`;
      const key = `${prefixFor(userId)}${id}`;
      const name = safeName(file.name);
      const uploadedAt = DateTime.formatIso(now);
      yield* call("put", () =>
        bucket.put(key, bytes, {
          httpMetadata: { contentType: file.type },
          customMetadata: { name, uploadedAt },
        }),
      );
      return { id, name, contentType: file.type as AllowedType, size: file.size, uploadedAt };
    });

    const receive = Effect.fn("Uploads.receive")(function* (userId: string, request: Request) {
      yield* checkLimit(limiter, userId);
      const form = yield* readForm(request, MAX_BYTES + FORM_OVERHEAD);
      const file = form.get("file");
      if (!(file instanceof File)) return yield* new InvalidInput({ issues: "missing file" });
      return yield* upload(userId, file);
    });

    const list = Effect.fn("Uploads.list")(function* (userId: string, cursor?: string) {
      if (cursor !== undefined && !CURSOR_PATTERN.test(cursor))
        return yield* new InvalidInput({ issues: "bad cursor" });
      const prefix = prefixFor(userId);
      const page = yield* call("list", () =>
        bucket.list({
          prefix,
          limit: PAGE_SIZE,
          include: ["customMetadata", "httpMetadata"],
          ...(cursor ? { cursor } : {}),
        }),
      );
      const files = page.objects.map((o) => ({
        id: o.key.slice(prefix.length),
        name: o.customMetadata?.name ?? "file",
        contentType: o.httpMetadata?.contentType ?? "application/octet-stream",
        size: o.size,
        uploadedAt: o.customMetadata?.uploadedAt ?? o.uploaded.toISOString(),
      }));
      return { files, cursor: page.truncated ? page.cursor : undefined };
    });

    const download = Effect.fn("Uploads.download")(function* (userId: string, id: string) {
      const object = yield* call("get", () => bucket.get(`${prefixFor(userId)}${id}`));
      if (!object) return yield* new NotFound({ what: "file" });
      return new Response(object.body, {
        headers: {
          "content-type": object.httpMetadata?.contentType ?? "application/octet-stream",
          "content-disposition": `attachment; filename="${object.customMetadata?.name ?? "file"}"`,
          "x-content-type-options": "nosniff",
        },
      });
    });

    const remove = (userId: string, id: string) =>
      call("delete", () => bucket.delete(`${prefixFor(userId)}${id}`));

    return Uploads.of({ receive, upload, list, download, remove });
  };

  static readonly layer = Layer.effect(
    Uploads,
    Effect.gen(function* () {
      const env = yield* CloudflareEnv;
      const bucket = binding<Bucket>(env, "BUCKET");
      if (bucket) return Uploads.make(bucket, binding<Limiter>(env, "UPLOAD_LIMITER"));
      const missing = Effect.fail(new NotConfigured({ setting: "BUCKET (R2 binding)" }));
      return Uploads.of({
        receive: () => missing,
        upload: () => missing,
        list: () => missing,
        download: () => missing,
        remove: () => missing,
      });
    }),
  );
}
