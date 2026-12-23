import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <div className="wrap !max-w-md py-16">
      <h1 className="text-3xl font-black">Join FIXIT</h1>
      <AuthForm mode="signup" />
    </div>
  );
}
