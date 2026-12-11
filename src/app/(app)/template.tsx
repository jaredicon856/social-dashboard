/** Re-mounts on every navigation, so each page eases in instead of snapping. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-[rise_.22s_ease-out]">{children}</div>;
}
