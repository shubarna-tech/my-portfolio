export const INTRO_DURATION = 1;
export const EASE_OUT = [0.23, 1, 0.32, 1] as const;
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;

export const OPENING_HOLD_END = 0.19;
export const FIRST_INCIDENT_START = 0.19;
export const OPENING_EXIT_END = 0.24;

export const CLOSING_ENTER_START = 0.84;
export const CLOSING_ENTER_END = 0.865;
export const CLOSING_EXIT_START = 0.905;
export const CLOSING_EXIT_END = 0.93;

export const SIGNATURE_START = 0.93;
export const SIGNATURE_END = 0.955;

export const OPENING_COPY = {
  title: "Failure leaves clues.",
  accent: "Failure",
  observation: "Every outage leaves a trail across builds, hosts, and logs.",
} as const;

export const beats = [
  {
    enterStart: 0.19,
    start: 0.24,
    end: 0.34,
    exitEnd: 0.39,
    title: "Pipeline jobs stalled.",
    accent: "stalled.",
    observation: "Build logs pointed straight to overloaded CI workers competing for the same jobs.",
    incident: {
      category: "Pipeline",
      date: "May 2025",
      title: "Build queue",
      signals: ["Job starts delayed", "Duplicate assignments reduced build capacity"],
      response: "Expand the runner pool",
      statuses: ["Queued", "Capacity lost", "Recovery"],
    },
  },
  {
    enterStart: 0.34,
    start: 0.39,
    end: 0.49,
    exitEnd: 0.54,
    title: "Server connection lost.",
    accent: "lost.",
    observation: "Healthy nodes stayed online while network traffic dropped before reaching the edge.",
    incident: {
      category: "Server",
      date: "Jun 2022",
      title: "Servers unreachable",
      signals: ["Servers became unreachable", "A routing change withdrew critical routes"],
      response: "Revert the routing change",
      statuses: ["Offline", "Routes lost", "Restored"],
    },
  },
  {
    enterStart: 0.49,
    start: 0.54,
    end: 0.64,
    exitEnd: 0.69,
    title: "Messages stopped sending.",
    accent: "stopped sending.",
    observation: "Retried requests piled up across upstream proxies until incoming queues saturated.",
    incident: {
      category: "Application",
      date: "Jan 2021",
      title: "Messaging unavailable",
      signals: ["Web servers reached capacity", "Packet loss overwhelmed the web tier"],
      response: "Bring healthy servers online",
      statuses: ["Saturated", "Packet loss", "Recovery"],
    },
  },
  {
    enterStart: 0.64,
    start: 0.69,
    end: 0.79,
    exitEnd: 0.84,
    title: "Production data was deleted.",
    accent: "deleted.",
    observation: "Replication lag alerts uncovered a destructive command run against the wrong host.",
    incident: {
      category: "Database",
      date: "Jan 2017",
      title: "Primary database deleted",
      signals: ["Replica stopped syncing", "Production data was removed"],
      response: "Restore a six-hour-old snapshot",
      statuses: ["Stopped", "Data lost", "Recovery"],
    },
  },
] as const;

export type Incident = (typeof beats)[number]["incident"];
