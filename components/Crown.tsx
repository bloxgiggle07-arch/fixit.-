export default function Crown({ className = "size-4" }: { className?: string }) {
  return <img src="/owner-crown.png" alt="" aria-hidden className={`inline-block ${className}`} />;
}
