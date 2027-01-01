import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap py-28 text-center">
      <h1 className="page-title">Page not found</h1>
      <Link href="/" className="btn-primary mt-8">Back home</Link>
    </div>
  );
}
