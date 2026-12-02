---
"@seanningtatum/create-software-factory": patch
---

The template honours a visitor's "no" on the events endpoint and after consent is withdrawn, rate limits every email-code route, checks the upload limit before reading the file, scrubs prefixed secret names from logs, warns when the rate limiter fails open, fails an onboarding step whose analytics event could not be sent, and refuses a malformed upload cursor with a 400.
