import { useRouter } from "@tanstack/react-router";
import { useMachine } from "@xstate/react";
import { type ChangeEvent, useId } from "react";
import { fromPromise } from "xstate";
import { Button } from "#/blocks/ui/components/button.tsx";
import { Label } from "#/blocks/ui/components/label.tsx";
import { useHydrated } from "#/blocks/ui/components/use-hydrated.ts";
import { sendFile } from "../lib/upload-client.ts";
import { uploadMachine } from "./upload.machine.ts";

export function UploadPanel() {
  const router = useRouter();
  const id = useId();
  const hydrated = useHydrated();
  const [snapshot, dispatch] = useMachine(
    uploadMachine.provide({
      actors: {
        upload: fromPromise(async ({ input }) => {
          await sendFile(input);
          await router.invalidate();
        }),
      },
    }),
  );
  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    if (file) dispatch({ type: "PICK", file });
    event.currentTarget.value = "";
  };
  const retry = () => dispatch({ type: "RETRY" });

  return (
    <div className="flex flex-col gap-3">
      <Label htmlFor={id}>Upload a file</Label>
      <input
        id={id}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,application/pdf"
        disabled={!hydrated || snapshot.matches("uploading")}
        onChange={pick}
        className="text-sm"
      />
      {snapshot.matches("uploading") && <p className="text-sm text-muted-foreground">Uploading…</p>}
      {snapshot.matches("done") && <p className="text-sm">Uploaded.</p>}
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
    </div>
  );
}
