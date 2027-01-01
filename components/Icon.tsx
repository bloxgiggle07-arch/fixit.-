const paths = {
  menu: "M4 7h16M4 12h16M4 17h10",
  close: "M6 6l12 12M18 6L6 18",
  settings: "M12 15a3 3 0 100-6 3 3 0 000 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1",
  logout: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9",
  search: "M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4",
  clip: "M8 12l6-6a3 3 0 014 4l-8 8a5 5 0 01-7-7l8-8",
  crown: "M4 18h16M4 15L3 6l5 4 4-6 4 6 5-4-1 9z",
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  compass: "M12 21a9 9 0 100-18 9 9 0 000 18zM15.5 8.5l-2 5-5 2 2-5z",
  plus: "M12 5v14M5 12h14",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6",
  bell: "M6 10a6 6 0 0112 0c0 5 2 6 2 7H4c0-1 2-2 2-7zM10 20a2 2 0 004 0",
  chat: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
  shield: "M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4",
  check: "M12 21a9 9 0 100-18 9 9 0 000 18zM8 12l3 3 5-6",
  flag: "M5 21V4h11l-1 4 4 0v7H9l0-3",
  star: "M12 3l2.500 6 6.500.500-5 4.500 1.500 6.500L12 17l-5.500 3.500L8 14 3 9.500 9.500 9z",
  send: "M4 12l16-8-6 16-3-6z",
  spark: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
  trophy: "M8 4h8v5a4 4 0 01-8 0zM8 6H4c0 3 2 5 4 5M16 6h4c0 3-2 5-4 5M12 13v4M8 21h8M9 21c0-3 1-4 3-4s3 1 3 4",
  Home: "M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6",
  Tech: "M5 5h14v10H5zM2 19h20",
  Study: "M12 6c-2-2-5-2-9-1v13c4-1 7-1 9 1 2-2 5-2 9-1V5c-4-1-7-1-9 1zM12 6v13",
  Money: "M12 21a9 9 0 100-18 9 9 0 000 18zM9 8h6M9 11h6M9 8c5 0 5 6 0 6l5 4",
  Health: "M12 20s-8-5-8-11a4.500 4.500 0 018-3 4.500 4.500 0 018 3c0 6-8 11-8 11zM7 12h3l1-2 2 4 1-2h3",
  Travel: "M3 13l18-9-6 17-3-6zM12 15l9-11",
  Work: "M4 8h16v12H4zM9 8V5h6v3M4 13h16",
  Other: "M12 3l2.500 6 6.500.500-5 4.500 1.500 6.500L12 17l-5.500 3.500L8 14 3 9.500 9.500 9z",
} as const;

export type IconName = keyof typeof paths;

export default function Icon({ name, className = "size-5" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" className={`inline-block shrink-0 ${className}`}>
      <path d={paths[name as IconName] ?? paths.Other} />
    </svg>
  );
}
