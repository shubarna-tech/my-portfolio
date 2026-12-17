# From code to production

A visitor should be able to identify Shubarna, understand his DevOps work and find a relevant example or contact him without watching the intro. Use the work to demonstrate technical judgment. Keep employer names out of the public site, including metadata and accessible labels. Preserve the original CV and résumé.

## How both Carbon designers choose an approach

Start each block with one sentence describing what the visitor needs to learn or do. Inspect it between its neighbors with real copy. For the opening, About and Toolkit, sketch two materially different arrangements at phone and desktop widths before assigning code changes. Compare them against the same questions.

1. Can a visitor identify the main point and next action at a glance?
2. Can they read the content and complete the task using touch, keyboard or zoom?
3. Does the arrangement still work with the longest real text, in both themes and at the smallest and widest supported sizes?
4. Does motion clarify a change of state or sequence? Can a visitor get the same information with motion disabled?

Reject any option that hides essential information or breaks access. When both work, choose the simpler implementation with less scrolling and fewer repeated elements. Record the decision and a concrete reason in the block brief. Preserve an existing design when the evidence supports it.

## C1 · Visual hierarchy and composition

- Establish the reading order through size, weight, placement and whitespace. Keep related text and controls closer together than unrelated groups. Align headings, text and controls to shared guides across sections.
- Use the existing paper, charcoal and terracotta palette through semantic theme tokens. Reserve emphasis for the current action, selection or important status. Pair color with a label, shape or icon.
- Use Manrope for primary reading and restrained italic serif for emphasis. Reserve monospace for code and technical labels. Start body text at 1rem and aim for 55–75 characters per line where space allows. Keep diagrams legible at their rendered size.
- Let the layout respond to content. Shift to one column before text or controls become cramped. On wide screens grow the composition while limiting prose width. Avoid oversized empty columns, repeated chip lists and decorative cards with no grouping purpose.

## C2 · Interaction and motion

- Define default, hover, focus, pressed, selected, loading, success and error states where relevant. Keep focus visible and clear of the sticky header. Aim for 44px touch targets and maintain at least 24 × 24 CSS pixels for standalone controls.
- Keep routine feedback short, generally 120–200ms. Animate transform and opacity where practical. Preserve native scrolling and let people interrupt, reverse or skip the walkthrough.
- Tie the opening to scroll position. Show “Failure leaves clues.” immediately with the tray. Hold each incident still long enough to read. Keep its title, observation and card together. Test transitions in both directions. Provide equivalent static content for reduced motion and WebGL failure. Do not autoplay or loop the intro.
- Preserve direct case links, keyboard navigation and browser history. Reload returns to the top without reopening a case.

## Illustration and interaction

Use one visual vocabulary for production cases, core responsibilities and Toolkit. Draw original diagrams with clear silhouettes, consistent line weights, restrained depth and a single focal point. Use a terracotta highlight plus a visible label or shape to identify the selected path. Compare one featured case with two companion cards against an editorial layout with alternating artwork. Choose the arrangement that makes all three cases easy to find and read.

Give every illustration an informative resting state. Interaction should answer a specific technical question. Make selected details available without motion, hover or color perception. C1 owns art direction, C2 owns interaction design and M1 implements motion. See [the current brief](work.md#launch-prompt) for the case concepts and acceptance checks.

## Apply the principles to the priority sections

- **Opening** — Compare a centered stage with a split composition. Check the raised tray, longest headline, first and last frames, and each handoff. Reject overlap, unreadable midpoints or long empty scroll intervals.
- **About** — Compare a single editorial flow with a compact role and education column beside the introduction. Keep each responsibility beside its action. Avoid repeating the Toolkit inventory.
- **Toolkit** — Compare a question index and answer panel with an inline disclosure layout. Keep the relationship between selection and answer obvious. Test the longest case link and all six choices at normal zoom.

## Evidence for approval

C1 reviews full-page context and measured typography, spacing and contrast. C2 reviews keyboard and touch behavior, state changes, normal-speed motion and reduced motion. Both inspect the same build. Test both themes, 320px reflow, 375px phone, tablet, desktop, wide screens and 200% zoom. Require at least 4.5:1 contrast for normal text and 3:1 for large text and essential control boundaries. Record actual failures, fixes and retest evidence. A passing automated suite alone cannot establish readability or motion quality.

## Private reference material

The four incident examples are based on published reports. Keep them distinct from personal employment claims.

[GitHub availability report](https://github.blog/news-insights/company-news/github-availability-report-may-2025/) · [Cloudflare routing outage report](https://blog.cloudflare.com/cloudflare-outage-on-june-21-2022/) · [Slack January 2021 outage report](https://slack.engineering/slacks-outage-on-january-4th-2021/) · [GitLab database postmortem](https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/)
