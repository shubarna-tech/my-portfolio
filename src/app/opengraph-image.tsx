import { ImageResponse } from "next/og";
import { SITE_CONFIG } from "@/data/portfolio";

export const dynamic = "force-static";
export const alt = `${SITE_CONFIG.name} — ${SITE_CONFIG.role}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#101522",
          color: "#f2f5ff",
          padding: "64px",
          borderTop: "8px solid #164fea",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 22,
            color: "#b3bfd3",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          <span>{SITE_CONFIG.role}</span>
          <span>{SITE_CONFIG.location}</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>
            {SITE_CONFIG.name}
          </div>
          <div style={{ fontSize: 28, color: "#b3bfd3", maxWidth: "920px", lineHeight: 1.4 }}>
            {SITE_CONFIG.tagline}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            fontSize: 20,
            color: "#87abff",
            borderTop: "1px solid #303d54",
            paddingTop: "24px",
          }}
        >
          <span>AWS · Linux · Terraform · GitLab CI/CD · Prometheus · Cloud Security</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
