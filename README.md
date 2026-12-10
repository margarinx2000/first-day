# First Day

A workplace group-chat impostor deduction game. It is your first day at a new
job. Five teammates welcome you in the group chat, but one of them is an
impostor scammer who will privately try to get you to transfer money, send a
code, buy gift cards, or log in through a fake link before 5 PM.

You have 8 questions, one per hour from 9 AM to 5 PM, to interrogate anyone in
the chat. Then you make one accusation. The reveal shows who the impostor was,
the red flags, and the real facts the impostor got wrong. The cast, the
impostor, and the scam rotate every run.

Built for Netlify Unwrapped Week 2 (Work tools theme). The interrogation runs
on a Netlify Function backed by the Netlify AI Gateway, with an offline
fallback so the game always plays.

## Run it

Deploy the folder to Netlify. `netlify.toml` publishes the root and bundles
`netlify/functions`. On credit-based plans Netlify auto-injects the AI Gateway
variables into functions after the first production deploy. Never set
`OPENAI_BASE_URL` or `OPENAI_API_KEY` by hand, that disables the injection.
