export default function Logo() {
  return (
    <span className="font-display inline-flex items-center gap-2 text-xl font-black tracking-widest">
      <img src="/logo.svg" alt="" className="size-8 drop-shadow-[0_0_10px_rgba(52,211,153,0.6)]" />
      <span className="gold-text">FIXIT</span>
    </span>
  );
}
