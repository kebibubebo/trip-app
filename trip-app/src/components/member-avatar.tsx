export const icons = [
  "🐯",
  "🦆",
  "🐶",
  "🐱",
  "🐰",
  "🦊",
  "🐻",
  "🐼",
  "🐨",
  "🦁",
  "🐮",
  "🐷",
  "🐸",
  "🐵",
  "🐧",
  "🐤",
  "🦉",
  "🦄",
  "🐴",
  "🐺",
  "🐹",
  "🐭",
  "🐙",
  "🐢",
  "🐳",
  "🐬",
  "🦈",
  "🐠",
  "🦀",
  "🐝",
  "🦋",
  "🐞",
  "🐘",
  "🦒",
  "🦓",
  "🦌",
  "🐏",
  "🦔",
  "🦦",
  "🦥",
  "🐊",
  "🐍",
  "🦜",
  "🦩",
  "🦚",
  "🦝",
  "🦖",
  "🐫",
] as const;
export const colors = [
  "#BDEBDD",
  "#FFD6C2",
  "#D2E4FF",
  "#FFEBAB",
  "#E3D6FF",
] as const;

export function MemberAvatar({
  icon,
  color,
  small,
}: {
  icon: string;
  color: string;
  small?: boolean;
}) {
  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-full ${small ? "size-6 text-sm" : "size-11 text-xl"}`}
      style={{ backgroundColor: color }}
    >
      {icon}
    </span>
  );
}
