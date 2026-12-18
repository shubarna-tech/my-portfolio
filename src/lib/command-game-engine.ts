import {
  INCIDENT_SCENARIOS,
  type IncidentScenario,
  type InspectActionSpec,
  type LiveMetricSpec,
  type MissionId,
  type RepairActionSpec,
  type VerificationGateSpec,
} from "@/data/command-game";

export type GameMode = "guided" | "ops";
export type IncidentPhase = "alert" | "investigating" | "verifying" | "resolved";
export type TerminalTone = "neutral" | "success" | "error" | "warn";

export interface TerminalEntry {
  readonly id: number;
  readonly command: string;
  readonly output: readonly string[];
  readonly tone: TerminalTone;
}

export interface ClueSummary {
  readonly id: string;
  readonly plain: string;
  readonly ops: string;
}

export interface WrongFixFeedback {
  readonly id: string;
  readonly outcome: "wrong" | "unsafe";
  readonly title: string;
  readonly whatChanged: string;
  readonly whyStillBroken: string;
}

export interface ScoreBreakdown {
  readonly verifiedRestoration: number;
  readonly requiredEvidence: number;
  readonly safeRepair: number;
  readonly noHints: number;
  readonly total: number;
  readonly evidenceCollectedCount: number;
  readonly evidenceTargetCount: number;
}

export interface MissionSessionState {
  readonly missionId: MissionId;
  readonly version: number;
  readonly started: boolean;
  readonly phase: IncidentPhase;
  readonly selectedNodeId: string | null;
  readonly discoveredNodeIds: readonly string[];
  readonly evidenceIds: readonly string[];
  readonly clueSummaries: readonly ClueSummary[];
  readonly appliedFixId: string | null;
  readonly wrongFixFeedback: WrongFixFeedback | null;
  readonly passedGateIds: readonly string[];
  readonly hintLevel: 0 | 1 | 2;
  readonly actionsCount: number;
  readonly wrongAttempts: number;
  readonly guideLine: string;
  readonly terminalEntries: readonly TerminalEntry[];
  readonly nextEntryId: number;
}

export function getScenarioById(missionId: MissionId): IncidentScenario {
  return (
    INCIDENT_SCENARIOS.find((scenario) => scenario.id === missionId) ??
    INCIDENT_SCENARIOS[0]
  );
}

export function createInitialMissionState(
  scenario: IncidentScenario,
  version = 1
): MissionSessionState {
  return {
    missionId: scenario.id,
    version,
    started: false,
    phase: "alert",
    selectedNodeId: null,
    discoveredNodeIds: [],
    evidenceIds: [],
    clueSummaries: [],
    appliedFixId: null,
    wrongFixFeedback: null,
    passedGateIds: [],
    hintLevel: 0,
    actionsCount: 0,
    wrongAttempts: 0,
    guideLine: scenario.openingGuideLine,
    terminalEntries: [],
    nextEntryId: 1,
  };
}

export function createAllInitialSessions(): Record<
  MissionId,
  MissionSessionState
> {
  return {
    "stuck-delivery-502": createInitialMissionState(INCIDENT_SCENARIOS[0]),
    "disk-full-99": createInitialMissionState(INCIDENT_SCENARIOS[1]),
    "oom-restart-loop": createInitialMissionState(INCIDENT_SCENARIOS[2]),
  };
}

function appendUniqueString(
  list: readonly string[],
  value: string
): readonly string[] {
  return list.includes(value) ? list : [...list, value];
}

function appendTerminalEntry(
  state: MissionSessionState,
  command: string,
  output: readonly string[],
  tone: TerminalTone
): {
  readonly terminalEntries: readonly TerminalEntry[];
  readonly nextEntryId: number;
} {
  const entry: TerminalEntry = {
    id: state.nextEntryId,
    command,
    output,
    tone,
  };
  return {
    terminalEntries: [...state.terminalEntries.slice(-4), entry],
    nextEntryId: state.nextEntryId + 1,
  };
}

function matchByCommandOrPattern<
  T extends { readonly command: string; readonly patterns: readonly RegExp[] },
>(items: readonly T[], normalized: string): T | null {
  for (const item of items) {
    if (normalized.toLowerCase() === item.command.toLowerCase()) {
      return item;
    }
  }
  for (const item of items) {
    if (item.patterns.some((pattern) => pattern.test(normalized))) {
      return item;
    }
  }
  return null;
}

function applyInspectAction(
  scenario: IncidentScenario,
  state: MissionSessionState,
  action: InspectActionSpec,
  rawCommand: string,
  explicitNodeId?: string
): MissionSessionState {
  const matchingNodeId =
    explicitNodeId ??
    scenario.roomNodes.find((node) => node.inspectActionId === action.id)?.id ??
    state.selectedNodeId;

  const discoveredNodeIds = matchingNodeId
    ? appendUniqueString(state.discoveredNodeIds, matchingNodeId)
    : state.discoveredNodeIds;

  const extraIds = action.extraEvidenceIds ?? [];
  let nextEvidenceIds = appendUniqueString(state.evidenceIds, action.evidenceId);
  for (const extraId of extraIds) {
    nextEvidenceIds = appendUniqueString(nextEvidenceIds, extraId);
  }

  const nextClues = state.clueSummaries.some((c) => c.id === action.evidenceId)
    ? state.clueSummaries
    : [
        ...state.clueSummaries,
        {
          id: action.evidenceId,
          plain: action.plainClue,
          ops: action.opsClue,
        },
      ];

  const logUpdate = appendTerminalEntry(
    state,
    rawCommand,
    action.output,
    "neutral"
  );

  const nextPhase: IncidentPhase =
    state.phase === "alert" ? "investigating" : state.phase;

  const nextGuideLine =
    state.phase === "verifying" || state.phase === "resolved"
      ? state.guideLine
      : action.guideReaction;

  return {
    ...state,
    started: true,
    phase: nextPhase,
    selectedNodeId: matchingNodeId ?? null,
    discoveredNodeIds,
    evidenceIds: nextEvidenceIds,
    clueSummaries: nextClues,
    wrongFixFeedback: null,
    actionsCount: state.actionsCount + 1,
    guideLine: nextGuideLine,
    terminalEntries: logUpdate.terminalEntries,
    nextEntryId: logUpdate.nextEntryId,
  };
}

function applyRepairAction(
  scenario: IncidentScenario,
  state: MissionSessionState,
  repair: RepairActionSpec,
  rawCommand: string
): MissionSessionState {
  if (state.phase === "resolved") {
    const logUpdate = appendTerminalEntry(
      state,
      rawCommand,
      [
        `${scenario.debrief.badgeLabel}. Run 'reset' or click Replay to practice again.`,
      ],
      "neutral"
    );
    return {
      ...state,
      terminalEntries: logUpdate.terminalEntries,
      nextEntryId: logUpdate.nextEntryId,
    };
  }

  if (state.phase === "verifying") {
    const remaining = scenario.verificationGates
      .filter((g) => !state.passedGateIds.includes(g.id))
      .map((g) => g.opsLabel)
      .join(" and ");
    const logUpdate = appendTerminalEntry(
      state,
      rawCommand,
      [
        "A repair is already active.",
        remaining
          ? `Run remaining verification checks: ${remaining}`
          : "All verification checks complete.",
      ],
      "neutral"
    );
    return {
      ...state,
      terminalEntries: logUpdate.terminalEntries,
      nextEntryId: logUpdate.nextEntryId,
    };
  }

  if (repair.outcome === "safe") {
    const logUpdate = appendTerminalEntry(
      state,
      rawCommand,
      repair.output,
      "success"
    );
    return {
      ...state,
      started: true,
      phase: "verifying",
      appliedFixId: repair.id,
      wrongFixFeedback: null,
      actionsCount: state.actionsCount + 1,
      guideLine: repair.guideReaction,
      terminalEntries: logUpdate.terminalEntries,
      nextEntryId: logUpdate.nextEntryId,
    };
  }

  const logUpdate = appendTerminalEntry(
    state,
    rawCommand,
    [...repair.output, repair.whyStillBroken],
    repair.outcome === "unsafe" ? "warn" : "error"
  );

  return {
    ...state,
    started: true,
    phase: "investigating",
    wrongAttempts: state.wrongAttempts + 1,
    wrongFixFeedback: {
      id: repair.id,
      outcome: repair.outcome,
      title:
        repair.outcome === "unsafe"
          ? "Unsafe choice blocked"
          : "Still stuck — try another fix",
      whatChanged: repair.whatChanged,
      whyStillBroken: repair.whyStillBroken,
    },
    actionsCount: state.actionsCount + 1,
    guideLine: repair.guideReaction,
    terminalEntries: logUpdate.terminalEntries,
    nextEntryId: logUpdate.nextEntryId,
  };
}

function applyVerificationGate(
  scenario: IncidentScenario,
  state: MissionSessionState,
  gate: VerificationGateSpec,
  rawCommand: string
): MissionSessionState {
  if (state.phase === "resolved") {
    const logUpdate = appendTerminalEntry(
      state,
      rawCommand,
      [...gate.output, `${scenario.debrief.badgeLabel} — all checks passed.`],
      "success"
    );
    return {
      ...state,
      terminalEntries: logUpdate.terminalEntries,
      nextEntryId: logUpdate.nextEntryId,
    };
  }

  if (state.phase !== "verifying") {
    const logUpdate = appendTerminalEntry(
      state,
      rawCommand,
      [
        "Cannot verify recovery yet: the service still needs a safe repair first.",
      ],
      "error"
    );
    return {
      ...state,
      started: true,
      guideLine: "Pick a safe fix first before running the recovery checks.",
      terminalEntries: logUpdate.terminalEntries,
      nextEntryId: logUpdate.nextEntryId,
    };
  }

  const nextPassed = appendUniqueString(state.passedGateIds, gate.id);
  const allGatesPassed = scenario.verificationGates.every((g) =>
    nextPassed.includes(g.id)
  );

  const logUpdate = appendTerminalEntry(
    state,
    rawCommand,
    [...gate.output, gate.passMessage],
    "success"
  );

  return {
    ...state,
    started: true,
    phase: allGatesPassed ? "resolved" : "verifying",
    passedGateIds: nextPassed,
    wrongFixFeedback: null,
    actionsCount: state.actionsCount + 1,
    guideLine: allGatesPassed
      ? `${scenario.debrief.badgeLabel}! Review what happened below or try the next mission.`
      : gate.guideReactionPartial,
    terminalEntries: logUpdate.terminalEntries,
    nextEntryId: logUpdate.nextEntryId,
  };
}

export type MissionAction =
  | { readonly type: "START_GUIDED" }
  | { readonly type: "INSPECT_NODE"; readonly nodeId: string }
  | { readonly type: "RUN_INSPECT"; readonly actionId: string }
  | { readonly type: "APPLY_REPAIR"; readonly repairId: string }
  | { readonly type: "CLEAR_WRONG_FEEDBACK" }
  | { readonly type: "PASS_GATE"; readonly gateId: string }
  | { readonly type: "REQUEST_HINT" }
  | { readonly type: "RUN_TYPED_COMMAND"; readonly rawCommand: string }
  | { readonly type: "CLEAR_TERMINAL" }
  | { readonly type: "RESET" };

export function reduceMissionState(
  scenario: IncidentScenario,
  state: MissionSessionState,
  action: MissionAction
): MissionSessionState {
  switch (action.type) {
    case "START_GUIDED": {
      if (state.started) return state;
      return {
        ...state,
        started: true,
        phase: state.phase === "alert" ? "investigating" : state.phase,
        guideLine: scenario.startGuideLine,
      };
    }

    case "INSPECT_NODE": {
      const node = scenario.roomNodes.find((item) => item.id === action.nodeId);
      if (!node) return state;
      const inspectSpec = scenario.inspectActions.find(
        (item) => item.id === node.inspectActionId
      );
      if (!inspectSpec) return state;
      return applyInspectAction(
        scenario,
        state,
        inspectSpec,
        inspectSpec.command,
        node.id
      );
    }

    case "RUN_INSPECT": {
      const inspectSpec = scenario.inspectActions.find(
        (item) => item.id === action.actionId
      );
      if (!inspectSpec) return state;
      return applyInspectAction(
        scenario,
        state,
        inspectSpec,
        inspectSpec.command
      );
    }

    case "APPLY_REPAIR": {
      const repair = scenario.repairActions.find(
        (item) => item.id === action.repairId
      );
      if (!repair) return state;
      return applyRepairAction(scenario, state, repair, repair.command);
    }

    case "CLEAR_WRONG_FEEDBACK": {
      if (!state.wrongFixFeedback) return state;
      return {
        ...state,
        wrongFixFeedback: null,
      };
    }

    case "PASS_GATE": {
      const gate = scenario.verificationGates.find(
        (item) => item.id === action.gateId
      );
      if (!gate) return state;
      return applyVerificationGate(scenario, state, gate, gate.command);
    }

    case "REQUEST_HINT": {
      const nextHintLevel: 0 | 1 | 2 = state.hintLevel === 0 ? 1 : 2;
      const hintLine =
        nextHintLevel === 1 ? scenario.hintStep1 : scenario.hintStep2;
      return {
        ...state,
        started: true,
        phase: state.phase === "alert" ? "investigating" : state.phase,
        hintLevel: nextHintLevel,
        guideLine: hintLine,
      };
    }

    case "CLEAR_TERMINAL": {
      return {
        ...state,
        terminalEntries: [],
      };
    }

    case "RESET": {
      const fresh = createInitialMissionState(scenario, state.version + 1);
      return {
        ...fresh,
        terminalEntries: [
          {
            id: 1,
            command: "reset",
            output: [
              `Mission ${scenario.code} reset on ${scenario.host}.`,
              "Metrics, clues, checks, and terminal history restored to initial alert.",
            ],
            tone: "neutral",
          },
        ],
        nextEntryId: 2,
      };
    }

    case "RUN_TYPED_COMMAND": {
      const trimmed = action.rawCommand.trim().replace(/\s+/g, " ");
      if (!trimmed) return state;
      const lower = trimmed.toLowerCase();

      if (lower === "clear") {
        return {
          ...state,
          terminalEntries: [],
        };
      }

      if (lower === "reset") {
        return reduceMissionState(scenario, state, { type: "RESET" });
      }

      if (lower === "help") {
        const inspectList = scenario.inspectActions
          .map((c) => c.opsLabel)
          .join(" | ");
        const verifyList = scenario.verificationGates
          .map((g) => g.opsLabel)
          .join(" | ");
        const logUpdate = appendTerminalEntry(
          state,
          trimmed,
          [
            `Inspect: ${inspectList}`,
            `Verify (after fix): ${verifyList}`,
            "Built-ins: help | clear | reset",
          ],
          "neutral"
        );
        return {
          ...state,
          started: true,
          terminalEntries: logUpdate.terminalEntries,
          nextEntryId: logUpdate.nextEntryId,
        };
      }

      if (state.phase === "verifying") {
        const matchedGate = matchByCommandOrPattern(
          scenario.verificationGates,
          trimmed
        );
        if (matchedGate) {
          return applyVerificationGate(scenario, state, matchedGate, trimmed);
        }
      }

      const matchedInspect = matchByCommandOrPattern(
        scenario.inspectActions,
        trimmed
      );
      if (matchedInspect) {
        return applyInspectAction(scenario, state, matchedInspect, trimmed);
      }

      const matchedRepair = matchByCommandOrPattern(
        scenario.repairActions,
        trimmed
      );
      if (matchedRepair) {
        return applyRepairAction(scenario, state, matchedRepair, trimmed);
      }

      const matchedGateFallback = matchByCommandOrPattern(
        scenario.verificationGates,
        trimmed
      );
      if (matchedGateFallback) {
        return applyVerificationGate(
          scenario,
          state,
          matchedGateFallback,
          trimmed
        );
      }

      const logUpdate = appendTerminalEntry(
        state,
        trimmed,
        [
          `bash: "${trimmed}" is not an allowlisted command on ${scenario.host}.`,
          "Type 'help' or tap one of the action buttons below.",
        ],
        "error"
      );
      return {
        ...state,
        started: true,
        terminalEntries: logUpdate.terminalEntries,
        nextEntryId: logUpdate.nextEntryId,
      };
    }
  }
}

export function computeMissionScore(
  scenario: IncidentScenario,
  state: MissionSessionState
): ScoreBreakdown {
  const evidenceCollectedCount = scenario.requiredEvidenceIds.filter((id) =>
    state.evidenceIds.includes(id)
  ).length;
  const evidenceTargetCount = scenario.minRequiredEvidenceCount;

  const isResolved = state.phase === "resolved";
  const verifiedRestoration = isResolved ? 40 : 0;
  const requiredEvidence =
    evidenceCollectedCount >= evidenceTargetCount ? 30 : 0;
  const safeRepair = isResolved && state.appliedFixId !== null ? 20 : 0;
  const noHints = isResolved && state.hintLevel === 0 ? 10 : 0;

  return {
    verifiedRestoration,
    requiredEvidence,
    safeRepair,
    noHints,
    total: verifiedRestoration + requiredEvidence + safeRepair + noHints,
    evidenceCollectedCount,
    evidenceTargetCount,
  };
}

export function sampleMetricDeterministic(
  spec: LiveMetricSpec,
  healthy: boolean,
  tick: number,
  seed: number
): number {
  const [min, max] = healthy ? spec.healthyRange : spec.brokenRange;
  if (min === max) return min;
  const span = max - min;

  if (!healthy && spec.pattern === "sawtooth") {
    const cycle = (tick + seed) % 6;
    return Math.round((min + (cycle / 5) * span) * 10) / 10;
  }
  if (!healthy && spec.pattern === "pegged") {
    return Math.round((min + ((tick + seed) % 2) * span) * 10) / 10;
  }
  const wave = (Math.sin((tick + seed) * 1.15) + 1) / 2;
  const raw = min + wave * span;
  return spec.unit === "GiB"
    ? Math.round(raw * 10) / 10
    : Math.round(raw);
}

export function buildDeterministicSeries(
  scenario: IncidentScenario,
  healthy: boolean,
  length = 18
): Record<string, number[]> {
  const map: Record<string, number[]> = {};
  scenario.metrics.forEach((metric, idx) => {
    const pts: number[] = [];
    for (let i = 0; i < length; i += 1) {
      pts.push(sampleMetricDeterministic(metric, healthy, i, idx * 3));
    }
    map[metric.id] = pts;
  });
  return map;
}
