ADINFO WEBSITE — FREE AI BUILD

Files:
- index.html: existing website with AI chat wired to a configurable Worker endpoint.
- worker/index.js: Cloudflare Workers AI backend with intent-first multilingual conversation rules. No OpenAI API key.
- wrangler.toml: Wrangler configuration for the deployed Worker name adinfo-ai-assistant and AI binding.
- AI-SETUP-TA.txt: Tamil setup instructions.
- Original assets: intro.mp4, CNAME, og-image.jpg, sitemap.xml, robots.txt.

Important: Replace ADINFO_AI_ENDPOINT in index.html after deploying the Worker. AI is not connected until this is done. No live web search is included. Do not publish any API secrets (none are required in this build).
