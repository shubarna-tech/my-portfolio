# Portfolio contributor instructions

## Gaming developer assignment

Read [GAME-DESIGN.md](GAME-DESIGN.md) before editing the debugging game. Build a visual, tap-first Guided mode with a short practice mission and an optional Ops terminal mode using the same incident state. Start with the stuck delivery tutorial, then implement all three launch cases. Verify recovery gates, beginner discovery, keyboard and touch controls, and leave `http://localhost:3000/#play` available for Shubarna's personal playtest.

## DevOps engineer assignment

- Own the GitHub Actions pipeline in [portfolio-ci.yml](.github/workflows/portfolio-ci.yml) and the Cloudflare deployment for `shubarna.com.np`. Maintain the type, lint, production export, and browser checks in CI.
- Configure automatic production deployments from GitHub repository `shubarna-tech/my-portfolio`, branch `main`, to the existing Cloudflare Pages project serving `shubarna.com.np`. Check the current Git integration and branch controls first. Use Node.js 22, build command `npm run build`, and output directory `out` for the Next.js static export.
- Use a single production deployment path. Prefer the existing Cloudflare Pages GitHub integration. If project access or GitHub authorization blocks setup, ask Shubarna to complete the relevant dashboard step. Preserve the live domain and DNS during setup.
- For an authorized release, review the changes that will go public, confirm the target repository and branch, and monitor the CI run and Cloudflare deployment for the released commit.
- Verify the live site over HTTPS and smoke-test the homepage, navigation, and CV link. Report the commit, workflow run, deployment status, and any failed checks.
- Keep deployment credentials in GitHub or Cloudflare secret storage. If a release fails, diagnose the failure, identify the last known-good deployment, and coordinate any production rollback with Shubarna.

## Antigravity avatar feature

Use the existing portfolio design in `DESIGN.md` and the frontend verification workflow in `.agents/skills/frontend-portfolio/SKILL.md`. Preserve current work in the tree, including the intro card handoff fix and the removal of the chapter rail and Skip intro controls.

### Agent assignments

Run at least two separate agents. Any available model is suitable. The coordinator records actual agents and separates their file ownership before implementation.

| Agent | Owns | Delivers |
|---|---|---|
| Hero and motion designer | Opening incident composition, avatar treatment, handoff motion and visual acceptance | Desktop and mobile composition, motion specification, and independent visual review of the implementation |
| Frontend and performance engineer | Hero and companion implementation, accessibility, performance and regression tests | Working local preview, production export, test output and before/after motion evidence |

Have the designer review the first screen and define the composition while the engineer investigates integration and performance. The engineer owns implementation. Review the merged result against the design specification and retain the debugging game for Shubarna's personal review.

### Opening scene

- Use Shubarna's actual avatar from `public/logo.png`, currently referenced by `src/components/site-header.tsx`. Keep it recognizable and preserve the header logo.
- In the initial hero, show the avatar in the foreground operating a critical system, such as a server rack and its incident console. Make the action legible immediately through an alert, diagnosis and recovery. Keep any incident visuals illustrative and preserve the site's factual professional copy, primary actions and visual identity.
- Integrate the scene with `src/components/hero-section.tsx` and keep the hero text and scroll cue readable at phone and desktop sizes. Reuse existing visual assets when practical. Keep the scene comprehensible with a static presentation.

### Avatar following behavior

- Hand the avatar off from the opening hero to one small pointer follower once the first screen scrolls above the viewport. Observe the first-screen wrapper. The surrounding `.opening` section also contains the longer incident runway.
- Keep the follower available through the rest of the page, including the incident cards, work, about, game, contact and footer. It should follow the pointer in every direction at a small offset. Keep it aligned when the user scrolls with the pointer stationary. Reverse the handoff smoothly when the hero re-enters. Handle direct jumps, reload at a restored scroll position and fast forward/reverse scrolling.
- Mount one fixed, decorative follower at page-shell level outside transformed or sticky sections. Use viewport coordinates, clamp to viewport edges, and use transform updates with a single cancellable animation loop. Avoid React renders on each pointer event or frame. Fade or park the companion when the pointer leaves or a dialog opens. Retain the native cursor and ensure the companion cannot intercept clicks, keyboard focus or touch gestures.
- Respect reduced motion and coarse pointers. Show the in-hero avatar with an accessible static presentation and disable chasing for touch or reduced-motion visitors.

### Checks and handoff

- Test initial load, hero exit and return, direct section jumps, repeat scroll in both directions, pointer movement and stationary-pointer scroll, all four viewport edges, the footer, modal interactions and reduced motion.
- Verify desktop and phone layouts in both themes. Check that the handoff introduces no flicker, duplicate avatar, layout shift, clipped controls or console errors. Capture a repeatable motion recording and profile frame pacing against the 60 FPS target on a documented 60 Hz reference device.
- Run TypeScript, lint, the production export and the existing browser suites. Use the GitHub Actions workflow for any authorized push. Report actual measured results, the local preview URL and remaining issues. Keep the site design and game behavior intact.
