import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap py-32 text-center">
      <h1 className="text-4xl font-black">Page not found</h1>
      <Link href="/" className="btn-primary mt-8">Back home</Link>
    </div>
  );
}
