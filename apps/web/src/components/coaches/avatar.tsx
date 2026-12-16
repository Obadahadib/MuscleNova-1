import { COACH_AVATARS, type CoachAvatarId } from "@/lib/coach-avatars";

/**
 * Original MuscleNova coach avatars, drawn here as simple vector
 * illustrations. They depict no real person and use no outside artwork.
 */
type Look = { skin: string; shade: string; hair: string; top: string; bg: string; style: "crop" | "fade" | "curly" | "ponytail" | "bun" | "long" };

const looks: Record<CoachAvatarId, Look> = {
  atlas: { skin: "#e8b48c", shade: "#c98f66", hair: "#2a1d14", top: "#1f5bff", bg: "#e4ecff", style: "crop" },
  rio: { skin: "#b9794c", shade: "#93592f", hair: "#17110d", top: "#0b1f3f", bg: "#dff8ea", style: "fade" },
  kai: { skin: "#f1c9a5", shade: "#d3a37c", hair: "#6b4423", top: "#12a35d", bg: "#eef1f6", style: "curly" },
  nova: { skin: "#f0c6a0", shade: "#d29f78", hair: "#7a3b1d", top: "#1f5bff", bg: "#dff8ea", style: "ponytail" },
  maya: { skin: "#c98a5b", shade: "#a66a3e", hair: "#1c130e", top: "#12a35d", bg: "#e4ecff", style: "bun" },
  zuri: { skin: "#8a5633", shade: "#6c3f22", hair: "#120c08", top: "#0b1f3f", bg: "#eef1f6", style: "long" },
};

const cap = "M33 37C31 22 40 17 48 17C56 17 65 22 63 37C59 28 54 26 48 26C42 26 37 28 33 37Z";

function Hair({ look }: { look: Look }) {
  const fill = look.hair;
  switch (look.style) {
    case "fade":
      return <path d="M35 32C35 22 41 19 48 19C55 19 61 22 61 32C57 26 53 25 48 25C43 25 39 26 35 32Z" fill={fill} />;
    case "curly":
      return (
        <g fill={fill}>
          {[[36, 30], [38, 23], [44, 19], [52, 19], [58, 23], [60, 30], [48, 22]].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="5.5" />
          ))}
        </g>
      );
    case "ponytail":
      return (
        <g fill={fill}>
          <path d="M60 24C73 24 76 40 69 54C69 43 66 36 60 33Z" />
          <path d={cap} />
        </g>
      );
    case "bun":
      return (
        <g fill={fill}>
          <circle cx="48" cy="13" r="7" />
          <path d={cap} />
        </g>
      );
    case "long":
      return <path d="M32 40C29 20 40 15 48 15C56 15 67 20 64 40L66 62C61 59 60 50 60 40C56 29 40 29 36 40C36 50 35 59 30 62Z" fill={fill} />;
    default:
      return <path d={cap} fill={fill} />;
  }
}

export function CoachAvatar({ avatar, size = 64, className = "" }: { avatar: string; size?: number; className?: string }) {
  const meta = COACH_AVATARS.find((a) => a.id === avatar) ?? COACH_AVATARS[0];
  const look = looks[meta.id];
  const male = meta.build === "male";
  const id = `clip-${meta.id}-${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" role="img" aria-label={`Coach avatar: ${meta.label}`} className={`shrink-0 rounded-full ${className}`}>
      <defs>
        <clipPath id={id}>
          <circle cx="48" cy="48" r="48" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width="96" height="96" fill={look.bg} />
        {/* Shoulders and arms */}
        <path d={male ? "M4 100C4 76 20 67 37 63L59 63C76 67 92 76 92 100Z" : "M11 100C11 78 25 69 39 65L57 65C71 69 85 78 85 100Z"} fill={look.skin} />
        {/* Shoulder definition */}
        <path d={male ? "M21 74q5 9 3 24M75 74q-5 9-3 24" : "M25 77q4 8 3 21M71 77q-4 8-3 21"} stroke={look.shade} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        {/* Training top */}
        <path d={male ? "M27 100L31 69C37 77 59 77 65 69L69 100Z" : "M30 100L33 72L38 70C40 78 56 78 58 70L63 72L66 100Z"} fill={look.top} />
        <path d={male ? "M38 50h20v14c-5 6-15 6-20 0Z" : "M40 50h16v15c-4 5-12 5-16 0Z"} fill={look.shade} />
        <ellipse cx="48" cy="38" rx={male ? 14 : 13} ry="16" fill={look.skin} />
        <Hair look={look} />
        <circle cx="42.5" cy="39" r="1.5" fill="#0b1f3f" />
        <circle cx="53.5" cy="39" r="1.5" fill="#0b1f3f" />
        <path d="M43 46q5 4 10 0" stroke="#0b1f3f" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}
