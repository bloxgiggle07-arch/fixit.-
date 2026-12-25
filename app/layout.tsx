import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource/cinzel/700.css";
import "@fontsource/cinzel/900.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Particles from "@/components/Particles";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FIXIT — Solve everyday problems together", template: "%s · FIXIT" },
  description: "Post everyday problems, share solutions, earn reputation and climb the leaderboard.",
};
export const viewport: Viewport = { themeColor: "#030d0a", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="flex min-h-screen flex-col font-sans max-md:pb-16">
        <Particles />
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
