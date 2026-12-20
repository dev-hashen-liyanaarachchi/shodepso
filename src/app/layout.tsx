import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { MarketplaceProvider } from "@/context/MarketplaceContext";
import { ToastViewport } from "@/components/ui/ToastViewport";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SHODEPSO — Multi-Vendor E-Commerce Marketplace",
  description:
    "Shop Smarter, Live Better. Sri Lanka's next-generation multi-vendor marketplace with verified sellers, live flash drops, and islandwide express delivery.",
  icons: {
    icon: "/shodepso-logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="antialiased selection:bg-[#22A8E3]/25 selection:text-[#091322]">
        <MarketplaceProvider>
          {children}
          <ToastViewport />
        </MarketplaceProvider>
      </body>
    </html>
  );
}
