import { fromPromise } from "xstate";
import { blocksMachine } from "../components/blocks.machine.ts";

export const copyingBlocksMachine = blocksMachine.provide({
  actors: {
    writeClipboard: fromPromise(({ input }) => navigator.clipboard.writeText(input.text)),
  },
});
