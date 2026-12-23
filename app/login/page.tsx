import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ next?: string; confirm?: string }>;
}) {
  const { next, confirm } = await searchParams;
  return (
    <div className="wrap !max-w-md py-16">
      <h1 className="text-3xl font-black">Welcome back</h1>
      {confirm === "failed" && (
        <p className="mt-3 text-sm text-amber-400">
          That confirmation link could not sign you in. Your email may already be confirmed, so try logging in.
        </p>
      )}
      <AuthForm mode="login" next={next} />
    </div>
  );
}
