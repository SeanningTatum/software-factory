import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { consentFrom } from "#/blocks/consent/lib/consent.ts";
import { runEffect } from "./run-effect.ts";
import { currentViewer } from "./viewer.ts";

export const getShell = createServerFn({ method: "GET" }).handler(({ context }) => {
  const request = getRequest();
  return runEffect(
    context,
    Effect.gen(function* () {
      const viewer = yield* currentViewer;
      return {
        viewer,
        consent: consentFrom(request),
      };
    }),
    "shell",
  );
});
