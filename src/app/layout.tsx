import type { Metadata } from "next";
import { Caveat, Fraunces, IBM_Plex_Mono, Public_Sans } from "next/font/google";
import "./globals.css";

const serif = Fraunces({ variable: "--font-serif", subsets: ["latin"], axes: ["SOFT", "opsz"] });
const body = Public_Sans({ variable: "--font-body", subsets: ["latin"] });
const script = Caveat({ variable: "--font-script", subsets: ["latin"], weight: ["500", "700"] });
const code = IBM_Plex_Mono({ variable: "--font-code", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://cartping.pages.dev"),
  title: { default: "CartPing: win back abandoned carts on WhatsApp", template: "%s · CartPing" },
  description: "Shoppers who leave their cart get a friendly WhatsApp message in their own language. Free for 25 carts a month. By Talha Labs.",
  openGraph: { images: ["/og.png"] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${serif.variable} ${body.variable} ${script.variable} ${code.variable} antialiased`}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
