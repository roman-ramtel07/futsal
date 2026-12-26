<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/2ff4eabe-1762-4c96-9679-802bb7ff86af

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Copy [.env.example](.env.example) to `.env.local` and set `GEMINI_API_KEY` there.
   `.env.local` is ignored by Git; never commit a real API key. The key is used by
   the server and must not be added to client-side code.
3. Run the app:
   `npm run dev`
