"use client";

import { motion, type MotionValue } from "motion/react";
import { cn } from "@/lib/utils";
import { useCardTravel } from "./card-travel";
import type { Incident } from "./sequence";
import styles from "./player.module.css";

export function IncidentCard({ incident }: { incident: Incident }) {
  const rows = [...incident.signals, incident.response];

  return (
    <div className={styles.incidentPanel}>
      <div className={styles.incidentPanelBacking} aria-hidden="true" />
      <article className={styles.incidentPanelFace}>
        <p className={styles.incidentPanelMeta}>
          {incident.category} / {incident.date}
        </p>
        <h3 className={styles.incidentPanelTitle}>{incident.title}</h3>
        <ul className={styles.incidentPanelRows}>
          {rows.map((row, index) => {
            const recovery = index === incident.signals.length;
            const status = incident.statuses[index] ?? "";
            return (
              <li
                key={row}
                className={cn(
                  styles.incidentPanelRow,
                  recovery && styles.incidentPanelRecovery,
                )}
              >
                <span className={styles.incidentPanelMark} aria-hidden="true">
                  {recovery ? "✓" : "!"}
                </span>
                <span>{row}</span>
                <span className={styles.incidentPanelStatus}>{status}</span>
              </li>
            );
          })}
        </ul>
      </article>
    </div>
  );
}

export function IncidentPanel({
  incident,
  enterStart,
  start,
  end,
  exitEnd,
  time,
}: {
  incident: Incident;
  enterStart: number;
  start: number;
  end: number;
  exitEnd: number;
  time: MotionValue<number>;
}) {
  const travel = useCardTravel(time, enterStart, start, end, exitEnd);

  return (
    <motion.div className={styles.incidentPanelPosition} style={travel}>
      <IncidentCard incident={incident} />
    </motion.div>
  );
}
