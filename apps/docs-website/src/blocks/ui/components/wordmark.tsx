export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5 font-bold tracking-tight">
      <svg width="24" height="24" viewBox="6 7 88 88" aria-hidden="true">
        <path d="M36 55V30l28 25h28v37H8V30Z" fill="currentColor" />
        <path d="M68 10h24v45H68Z" className="fill-crate-shade dark:fill-crate" />
      </svg>
      Software Factory
    </span>
  );
}
