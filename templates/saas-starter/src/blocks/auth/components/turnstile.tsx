import { useEffect, useRef, useState } from "react";
import { loadTurnstile } from "../lib/turnstile-client.ts";

interface Props {
  readonly siteKey: string;
  readonly onToken: (token: string | undefined) => void;
}

export function Turnstile({ siteKey, onToken }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const report = useRef(onToken);
  report.current = onToken;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let widget: string | undefined;
    let stale = false;
    loadTurnstile().then(
      (api) => {
        if (stale || !box.current) return;
        widget = api.render(box.current, {
          sitekey: siteKey,
          callback: (token) => report.current(token),
          "expired-callback": () => report.current(undefined),
          "error-callback": () => setFailed(true),
        });
      },
      () => setFailed(true),
    );
    return () => {
      stale = true;
      if (widget) window.turnstile?.remove(widget);
    };
  }, [siteKey]);

  return (
    <div>
      <div ref={box} />
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          The bot check did not load. Reload the page to try again.
        </p>
      )}
    </div>
  );
}
