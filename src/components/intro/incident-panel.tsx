"use client";

import { memo, useState, type ReactNode } from "react";
import {
  motion,
  useMotionTemplate,
  useTransform,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/utils";
import { useCardTravel } from "./card-travel";
import type { Incident } from "./sequence";
import styles from "./player.module.css";

function IncidentCardContent({
  incident,
  focusableRows = false,
  sheen,
}: {
  incident: Incident;
  focusableRows?: boolean | undefined;
  sheen?: ReactNode | undefined;
}) {
  const rows = [...incident.signals, incident.response];
  const [selectedRow, setSelectedRow] = useState<number | null>(null);

  return (
    <>
      <div className={styles.incidentPanelBacking} aria-hidden="true" />
      <article className={styles.incidentPanelFace}>
        {sheen}
        <p className={styles.incidentPanelMeta}>
          {incident.category} / {incident.date}
        </p>
        <h3 className={styles.incidentPanelTitle}>{incident.title}</h3>
        <ul className={styles.incidentPanelRows}>
          {rows.map((row, index) => {
            const recovery = index === incident.signals.length;
            const status = incident.statuses[index] ?? "";
            const isSelected = selectedRow === index;
            const rowContent = (
              <>
                <span className={styles.incidentPanelMark} aria-hidden="true">
                  {recovery ? "✓" : "!"}
                </span>
                <span>{row}</span>
                <span className={styles.incidentPanelStatus}>{status}</span>
              </>
            );

            if (focusableRows) {
              return (
                <li key={row} className={styles.incidentPanelRowItem}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    className={cn(
                      styles.incidentPanelRow,
                      styles.incidentPanelRowButton,
                      recovery && styles.incidentPanelRecovery,
                      isSelected && styles.incidentPanelRowSelected,
                    )}
                    onClick={() => {
                      setSelectedRow((prev) => (prev === index ? null : index));
                    }}
                  >
                    {rowContent}
                  </button>
                </li>
              );
            }

            return (
              <li
                key={row}
                className={cn(
                  styles.incidentPanelRow,
                  recovery && styles.incidentPanelRecovery,
                )}
              >
                {rowContent}
              </li>
            );
          })}
        </ul>
      </article>
    </>
  );
}

export function IncidentCard({
  incident,
  focusableRows = false,
}: {
  incident: Incident;
  focusableRows?: boolean | undefined;
}) {
  return (
    <div className={styles.incidentPanel}>
      <IncidentCardContent incident={incident} focusableRows={focusableRows} />
    </div>
  );
}

export const IncidentPanel = memo(function IncidentPanel({
  incident,
  enterStart,
  start,
  end,
  exitEnd,
  time,
  pointerX,
  pointerY,
}: {
  incident: Incident;
  enterStart: number;
  start: number;
  end: number;
  exitEnd: number;
  time: MotionValue<number>;
  pointerX: MotionValue<number>;
  pointerY: MotionValue<number>;
}) {
  const travel = useCardTravel(time, enterStart, start, end, exitEnd);
  const pointerEvents = useTransform(travel.opacity, (value) =>
    value > 0.5 ? "auto" : "none",
  );
  const visibility = useTransform(travel.opacity, (value) =>
    value > 0.001 ? "visible" : "hidden",
  );
  const rotateX = useTransform(pointerY, [-1, 1], [5, -5]);
  const rotateY = useTransform(pointerX, [-1, 1], [-6, 6]);
  const sheenX = useTransform(pointerX, [-1, 1], [-17.5, 17.5]);
  const sheenY = useTransform(pointerY, [-1, 1], [-17.5, 17.5]);
  const sheenTransform = useMotionTemplate`translate3d(${sheenX}%, ${sheenY}%, 0)`;

  return (
    <motion.div
      className={styles.incidentPanelPosition}
      style={{ ...travel, pointerEvents, visibility }}
    >
      <motion.div
        className={styles.incidentPanel}
        style={{ rotateX, rotateY }}
      >
        <IncidentCardContent
          incident={incident}
          sheen={
            <div className={styles.incidentPanelSheen} aria-hidden="true">
              <motion.div
                className={styles.incidentPanelSheenGlow}
                style={{ transform: sheenTransform }}
              />
            </div>
          }
        />
      </motion.div>
    </motion.div>
  );
});
