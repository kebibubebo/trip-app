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

export function MemberAvatar({ icon, color }: { icon: string; color: string }) {
  return (
    <span
      className="inline-grid size-11 place-items-center rounded-full text-xl"
      style={{ backgroundColor: color }}
    >
      {icon}
    </span>
  );
}
