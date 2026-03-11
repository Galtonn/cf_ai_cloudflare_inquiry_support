# Cloudflare AI Chat

A minimal AI-powered chat app built with Workers AI, a Worker-based workflow, and KV memory. Includes a chat UI served from Workers assets.

## Features

- Workers AI using Llama 3.3
- Worker coordination for chat requests
- KV-backed session memory
- Static chat UI

## Setup

1. Install dependencies:

   npm install

2. Create a KV namespace and update the IDs in wrangler.toml.

3. Ensure you have a workers.dev subdomain set up if you plan to use Workers AI in dev.
   Wrangler remote mode requires this for AI inference.

3. Start the dev server:

   npm run dev

   If you have not registered a workers.dev subdomain yet, either register it
   or press `l` in the Wrangler prompt to switch to local mode. Note that
   Workers AI calls do not run in local mode, so `/api/chat` will fail.

## Deploy

1. Deploy the Worker and assets:

   npm run deploy

## Notes

- Session state is stored in KV under the key prefix chat:.
- The UI stores a session ID in local storage to keep context between requests.
- AI prompts used during development are documented in PROMPTS.md.
