// A template re-mounts on every navigation, which gives each page a soft entrance.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-page">{children}</div>;
}
