import Link from "next/link";

export const metadata = { title: "Community rules" };

const RULES = [
  ["Be kind", "Disagree with ideas, not people. No insults, harassment or hate."],
  ["Post real problems", "Describe what is wrong and what you have tried. Don't post the same thing twice."],
  ["Give answers you'd trust", "Share what worked or what you know. Say so when you are guessing."],
  ["Keep people safe", "Nothing dangerous or illegal. For health, money or legal trouble, answers here don't replace a qualified professional."],
  ["Protect privacy", "Don't post phone numbers, addresses, passwords or other people's personal details."],
  ["No spam or point farming", "No adverts, and no extra accounts or swapped approvals to collect points."],
  ["Only share what's yours", "Don't pretend to be someone else or post other people's photos without their permission."],
];

export default function RulesPage() {
  return (
    <div className="wrap !max-w-2xl py-8 sm:py-12">
      <h1 className="page-title">Community rules</h1>
      <p className="mt-2 text-muted">FIXIT works when people feel safe asking for help.</p>
      <ol className="card mt-6 divide-y divide-line !py-2">
        {RULES.map(([title, text], i) => (
          <li key={title} className="flex gap-4 py-4">
            <span className="font-display w-6 shrink-0 font-bold text-brand">{i + 1}</span>
            <span>
              <h2 className="text-base font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </span>
          </li>
        ))}
      </ol>
      <section className="card mt-4">
        <h2 className="text-base font-semibold">If someone breaks a rule</h2>
        <p className="mt-1 text-sm text-muted">
          Use Report on the problem or on their profile. The site owner reviews reports and may remove posts or suspend accounts.
        </p>
        <Link href="/problems" className="btn-ghost mt-4">Back to problems</Link>
      </section>
    </div>
  );
}
