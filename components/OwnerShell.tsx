import Crown from "./Crown";
import OwnerNav from "./OwnerNav";

export default function OwnerShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="wrap !max-w-4xl py-8">
      <p className="chip-gold"><Crown className="size-3.5" /> Owner dashboard</p>
      <OwnerNav />
      <h1 className="mt-6 page-title">{title}</h1>
      {children}
    </div>
  );
}
