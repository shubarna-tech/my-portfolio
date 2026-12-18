# personal-portfolio-devops

Shubarna Adhikari’s DevOps portfolio uses Next.js App Router and TypeScript with a static export.

## Getting started

Install Node.js and npm, then run:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the site.

## Available scripts

- `npm run dev` — start the development server
- `npm run build` — create a production build
- `npm run verify` — check a server already running at http://localhost:3000
- `npm run lint` — run ESLint
- `npm run typecheck` — check TypeScript types

## Local production preview

Stop the development server before building. Run `npm run build` and serve the generated `out/` directory with a static server. With Python 3 installed, use `python -m http.server 3000 --bind localhost --directory out`. Next.js uses `output: "export"` here, so `next start` cannot serve this build. 

## Cloudflare Pages

Use Node.js 22, branch main, build command npm run build and output directory out. The canonical URL defaults to https://shubarna.com.np. Attach the domain in the Pages project after the first deployment.

