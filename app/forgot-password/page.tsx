import PasswordForm from "@/components/PasswordForms";

export const metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <div className="wrap !max-w-md py-16">
      <h1 className="text-3xl font-black">Reset your password</h1>
      <PasswordForm mode="request" />
    </div>
  );
}
