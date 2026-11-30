import { FAQS } from "../lib/faqs.ts";

export function Faq() {
  return (
    <div className="mt-10 max-w-[52rem] border-t">
      {FAQS.map(([question, answer]) => (
        <details key={question} className="group border-b">
          <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 rounded-xs py-5 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&::-webkit-details-marker]:hidden">
            {question}
            <span
              aria-hidden="true"
              className="shrink-0 font-mono text-crate-ink transition-transform group-open:rotate-45 motion-reduce:transition-none"
            >
              +
            </span>
          </summary>
          <p className="max-w-[62ch] pb-6 text-[0.9375rem] text-muted-foreground">{answer}</p>
        </details>
      ))}
    </div>
  );
}
