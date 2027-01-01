import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ next?: string; confirm?: string }>;
}) {
  const { next, confirm } = await searchParams;
  return (
    <div className="wrap !max-w-md py-10 text-center sm:py-16">
      <img src="/logo.svg" alt="" className="mx-auto mb-4 size-14 drop-shadow-[0_0_18px_rgba(52,211,153,0.6)]" />
      <h1 className="page-title">Welcome back</h1>
      <p className="mt-2 text-muted">Log in to keep fixing things together.</p>
      {confirm === "failed" && (
        <p className="mt-3 text-sm text-amber-400">
          That confirmation link could not sign you in. Your email may already be confirmed, so try logging in.
        </p>
      )}
      <AuthForm mode="login" next={next} />
    </div>
  );
}
