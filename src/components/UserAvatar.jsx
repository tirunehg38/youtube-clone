import React, { useState } from "react";

export function nameInitials(name = "") {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => Array.from(part)[0]).join("").toLocaleUpperCase() || "?";
}

export default function UserAvatar({ name = "", src = "", size = 34, className = "" }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const colors = ["#9c2847", "#315da8", "#246c58", "#7944a5", "#986220"];
  const colorIndex = Array.from(name).reduce((sum, letter) => sum + letter.codePointAt(0), 0) % colors.length;
  const style = {
    width: size, height: size, borderRadius: "50%", flexShrink: 0,
    display: "inline-flex", alignItems: "center", justifyContent: "center",
    backgroundColor: colors[colorIndex], color: "#fff", fontSize: Math.round(size * 0.38),
    fontWeight: 600, lineHeight: 1, objectFit: "cover", verticalAlign: "middle",
  };
  if (src && failedSrc !== src) return (
    <img src={src} alt={name || "Profile picture"} className={className} style={style} onError={() => setFailedSrc(src)} />
  );
  return <span role="img" aria-label={name ? `${name} profile initials` : "Profile initials"} className={className} style={style}>{nameInitials(name)}</span>;
}
