import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/sora";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Backdrop from "@/components/Backdrop";
import Boot from "@/components/Boot";
import Effects from "@/components/Effects";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FIXIT — Solve everyday problems together", template: "%s · FIXIT" },
  description: "Post everyday problems, share solutions, earn reputation and climb the leaderboard.",
};
export const viewport: Viewport = { themeColor: "#07130f", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col font-sans max-md:pb-24">
        <Boot />
        <Backdrop />
        <Effects />
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
