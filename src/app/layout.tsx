import type { Metadata } from "next";
import { Inter, Poppins } from "next/font/google";
import { Providers } from "@/components/shared/Providers";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    template: "%s | JRG Cart",
    default: "JRG Cart — Hyperlocal Marketplace in Jangareddygudem",
  },
  description: "Everything Local, Delivered Fast. Order food, groceries, bakery items, fruits, vegetables, dairy, and local essentials in Jangareddygudem, Andhra Pradesh.",
  metadataBase: new URL("https://jrgcart.com"),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "JRG Cart — Hyperlocal Marketplace in Jangareddygudem",
    description: "Everything Local, Delivered Fast. Order from your favorite restaurants and stores in Jangareddygudem.",
    url: "https://jrgcart.com",
    siteName: "JRG Cart",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "JRG Cart — Hyperlocal Marketplace",
    description: "Everything Local, Delivered Fast. Order from Jangareddygudem's top local merchants.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${poppins.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
