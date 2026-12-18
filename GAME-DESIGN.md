# On Call

A visual repair game with short missions anyone can learn by playing. Shubarna's avatar guides players through a small computer room where they help broken services come back to life. A child can solve a mission through pictures, labels and simple actions. DevOps and Linux players can open the optional terminal to solve the same incident using realistic diagnostics. The existing portfolio game at `/#play` is the starting point.

## First play and game modes

- **Default to Guided play.** Show the service room and one immediate action, **Help the server**. Start a 60–90 second practice mission in which a delivery gets stuck. Highlight the affected server and invite the player to tap it. Reveal instructions as needed, one short sentence at a time. Use Shubarna's existing avatar as the guide with short reactions such as “Let's see where the message stopped.”
- **Offer Ops mode after the first mission.** Use the same service states, evidence, outcomes and recovery rules. Hide guided highlights and show exact command output and metrics. Let players switch views during a case without losing progress. Keep the terminal collapsed in Guided mode.
- **Use plain language plus optional technical labels.** Show “Storage is full” with “Filesystem at 99%” in details. Show “Check the app” with `docker ps -a` as the equivalent terminal action. Use icons, text and symbols together so status is clear without color.
- **Build a short interactive loop.** Tap a node to see a clue. Select a tool, then choose where to use it, or use the equivalent button inside the node. See a visible cause and effect immediately. Send a test delivery through the repaired system and inspect the supporting health check. Support keyboard activation and touch throughout. If drag-and-drop is offered, every action must also work by tap and keyboard.
- **Make mistakes fun to recover from.** For a wrong repair, briefly show what changed and where the remaining problem is. A case can be retried in one tap. Keep timers and scores out of the first play screen; show progress through clear steps such as **Find it → Fix it → Test it**.

### One complete round

In **The delivery is stuck**, a request packet travels from a visitor to the gateway, then stops before the app. The player taps the app and sees that its new release is listening on a different door. The player chooses **Use the last working release**. The app visibly comes back online. They choose **Send a test delivery** and see the packet reach its destination, then choose **Check the app light** to confirm service health. Shubarna's avatar gives a brief success reaction and offers the next mission. Ops mode exposes these same steps as the 502 incident with Nginx, listening ports, and container health.

### Playful feedback tied to the system

| Mission | What the player can see and touch |
|---|---|
| Stuck delivery | Follow a packet between labeled nodes, inspect where it stopped, and watch a successful packet reach the app after recovery. |
| Storage is full | Inspect compartments in a storage cabinet. Identify the overflowing log compartment, apply the targeted cleanup, then send a test log to the collector. |
| App keeps restarting | Inspect a filling memory meter and a restarting app. Compare what the app needs with its limit, apply a suitable fix, and watch it stay up through a short check. |

Keep each scene readable in a static state. Animate only meaningful changes with short packet travel, small meter fills and a restrained celebration. Respect reduced motion and leave sound off by default. The success badge should name the accomplishment, for example **Delivery restored**, and make the next mission easy to start.

## What makes it a game

The player sees an alert and a small service map, then chooses what to inspect. Each observation narrows the diagnosis. Changing the system too early can restore a symptom briefly or leave a dependency broken. The satisfying moment is watching the service map and graphs recover after the player makes a repair that matches the evidence. Finish with a short handover note the player can compare with their reasoning.

1. **Triage.** Show the page, affected service, impact, and last known change. Start in the first scenario with a visible **Inspect containers** action and optional terminal input.
2. **Investigate.** The terminal and action buttons use the same simulated command handler. Players can inspect logs, process state, ports, resource usage, and dependencies. Useful output is highlighted and saved to an evidence list.
3. **Restore.** Offer plausible recovery actions based on the case. An inappropriate action produces a specific simulated consequence and leaves a recovery path. Support more than one sound sequence where the same prerequisites and outcome apply.
4. **Verify.** Require evidence of customer-facing recovery and a separate root-cause check. A successful repair enters **Verifying**. The player closes the incident only after both checks pass.
5. **Debrief.** Show the root cause, user impact, evidence used, repair, verification, and one prevention idea. Offer **Replay**, **Next incident**, and a local best score per case.

## Launch cases

Extend the three existing scenarios in `src/data/command-game.ts`. All hosts, output, and operational actions are simulated.

| Incident | Evidence and decision | Recovery gate |
|---|---|---|
| **502 after deploy** | Nginx is up, but its upstream refuses connections. `docker ps -a`, `docker logs api`, and `ss -lnt` expose a failed health check or a port mismatch in the scenario. CPU is a distractor. Compare the expected port with the listening port, then roll back to the last healthy release or correct the simulated configuration. | A request through the proxy succeeds, and the upstream health check passes. |
| **Disk at 99%** | `df -h`, `du -xhd1 /var`, and service logs identify runaway logs on the affected filesystem. A broad cleanup is shown as an unsafe choice. Select a targeted simulated rotation or retention correction, then restore log shipping if necessary. | Free space returns above the threshold, and a fresh log event arrives at the collector. |
| **OOM restart loop** | Container restarts and sawtooth memory suggest pressure. Confirm with `docker inspect api` and `docker stats --no-stream`. Compare container limits with host headroom. Choose a rollback or a bounded allocation change supported by the evidence in the case. | A customer health check returns 200 and the simulated service stays stable through a defined observation window. |

Once these three cases pass playtesting, add a Linux service failure with `systemctl status` and `journalctl -u`, or a Docker Compose/DNS dependency case. Keep the same incident lifecycle and verification rules.

## Player experience

- **Desktop.** Put the alert and service map above a terminal and evidence panel. Keep the current portfolio palette and responsive typography. Use restrained motion to show the alert, repair and recovery. Avoid decorative flashing and motion that hinders reading.
- **Mobile.** Use one column with a compact status strip and an obvious next action. Provide buttons for every supported action so a touchscreen player can finish without typing. Give typed commands, buttons, and keyboard shortcuts equivalent behavior.
- **Hints.** Offer a clue about what to compare first, then show the relevant inspection action if requested again. Explanation after a wrong action should connect the outcome to the system model. Give an optional **No hints** challenge after the tutorial.
- **Scoring.** Award 40 points for verified restoration, 30 for the required evidence, 20 for a safe repair, and 10 for completing without hints. Reveal the breakdown in the debrief. Time and command count are optional stats with no score penalty. Never reward random guessing or penalize additional appropriate inspection.
- **Replay.** Use a fixed seed or deterministic timeline for repeatable scenarios. Reset evidence, timers, logs, metrics, retries, and scores when a case is restarted. Pause cosmetic telemetry offscreen and when the tab is hidden.

## Build notes

Use the existing React/TypeScript UI and DOM terminal. Keep incident data in `src/data/command-game.ts` and rendering in `src/components/command-game-section.tsx`. Extract a small pure state transition function only if needed to test the investigation and recovery rules. Model the steps as **Alert → Investigating → Verifying → Resolved** with clear outcomes for unsupported input and premature fixes. Keep the transcript local. Interpret an allowlisted set of simulated commands without using a real shell, Docker daemon, host, or network. The game must work in the existing Next.js static export.

## Acceptance for Shubarna's review

- A first-time visitor can start Guided play without reading a manual, typing a command or knowing Docker. The first screen gives them a clear action, and every technical term used in Guided play has a short plain-language label. Observe a first-time tester completing the practice mission without coaching before claiming it is beginner-friendly.
- All three cases can be solved with buttons alone and with typed commands. Each requires both verification checks before showing success. Switching between Guided and Ops views preserves the same progress.
- A wrong action, repeated command, unknown command, reset, switching cases, and interruption during verification produce predictable results. A previous case cannot change the active case after switching.
- The graph, service status, output, evidence, and debrief agree throughout each case. Keep random-looking telemetry deterministic for tests.
- The interface works at 375px and 1440px, in both themes, with keyboard-only input and reduced motion. Focus is visible and terminal updates avoid repeatedly announcing decorative metrics.
- Run typecheck, lint, production export and existing Playwright suites. Add targeted tests for repair gating, the normal solve path, and reset if existing coverage misses them. Record frame pacing during play and leave `http://localhost:3000/#play` ready for personal review.
