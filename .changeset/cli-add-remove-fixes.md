---
"@seanningtatum/create-software-factory": patch
---

`add` gives each new rate limiter its own id even when it fails partway, `remove` checks every name before deleting any, `harness sync` refuses a CLI that ships no harness, and `github` reports a missing Cloudflare account instead of aborting when packages are not installed.
