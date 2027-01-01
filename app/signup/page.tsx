import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <div className="wrap !max-w-md py-10 text-center sm:py-16">
      <img src="/logo.svg" alt="" className="mx-auto mb-4 size-14 drop-shadow-[0_0_18px_rgba(52,211,153,0.6)]" />
      <h1 className="page-title">Join FIXIT</h1>
      <p className="mt-2 text-muted">Create an account to post problems and share fixes.</p>
      <AuthForm mode="signup" />
    </div>
  );
}
