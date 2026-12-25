import Crown from "./Crown";
import OwnerNav from "./OwnerNav";

export default function OwnerShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="wrap !max-w-4xl py-8">
      <p className="chip !border-gold/50 !text-gold"><Crown className="size-3.5" /> Owner dashboard</p>
      <OwnerNav />
      <h1 className="mt-6 text-2xl font-black sm:text-3xl">{title}</h1>
      {children}
    </div>
  );
}
