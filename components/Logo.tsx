export default function Logo() {
  return (
    <span className="font-display inline-flex items-center gap-2 text-lg font-extrabold tracking-[0.04em]">
      <img src="/logo.svg" alt="" className="size-8 drop-shadow-[0_0_10px_rgba(52,211,153,0.5)]" />
      <span className="text-fg">FIX<span className="green-text">IT</span></span>
    </span>
  );
}
