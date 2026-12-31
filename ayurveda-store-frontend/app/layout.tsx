import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { Leaf, Search, ShoppingCart, User } from "lucide-react";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "AyurVeda Store - Premium Ayurvedic Products",
  description: "Discover authentic Ayurvedic products for natural wellness and holistic health. Shop premium herbs, oils, and supplements.",
  keywords: "ayurveda, natural wellness, herbal products, ayurvedic medicine, holistic health",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <nav className="border-b border-stone-200 bg-white/80 backdrop-blur dark:border-stone-800 dark:bg-stone-950/80">
          <div className="container mx-auto flex h-16 items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <Leaf className="h-6 w-6 text-amber-700 dark:text-amber-500" />
              <span className="text-xl font-semibold text-stone-900 dark:text-stone-50">
                AyurVeda
              </span>
            </div>
            
            <div className="hidden items-center gap-8 md:flex">
              <Link href="/" className="text-sm font-medium text-stone-700 transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-500">
                Home
              </Link>
              <Link href="/products" className="text-sm font-medium text-stone-700 transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-500">
                Products
              </Link>
              <Link href="/about" className="text-sm font-medium text-stone-700 transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-500">
                About
              </Link>
              <Link href="/blog" className="text-sm font-medium text-stone-700 transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-500">
                Blog
              </Link>
              <Link href="/contact" className="text-sm font-medium text-stone-700 transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-500">
                Contact
              </Link>
            </div>
            
            <div className="flex items-center gap-4">
              <button className="rounded-full p-2 text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800">
                <Search className="h-5 w-5" />
              </button>
              <button className="rounded-full p-2 text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800">
                <ShoppingCart className="h-5 w-5" />
              </button>
              <button className="rounded-full p-2 text-stone-700 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800">
                <User className="h-5 w-5" />
              </button>
            </div>
          </div>
        </nav>
        
        {children}
        
        <footer className="border-t border-stone-200 bg-white py-12 dark:border-stone-800 dark:bg-stone-950">
          <div className="container mx-auto px-4">
            <div className="grid gap-8 md:grid-cols-4">
              <div>
                <div className="mb-4 flex items-center gap-2">
                  <Leaf className="h-6 w-6 text-amber-700 dark:text-amber-500" />
                  <span className="text-lg font-semibold text-stone-900 dark:text-stone-50">
                    AyurVeda
                  </span>
                </div>
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  Bringing ancient Ayurvedic wisdom to modern wellness seekers.
                </p>
              </div>
              
              <div>
                <h4 className="mb-4 font-semibold text-stone-900 dark:text-stone-50">Quick Links</h4>
                <ul className="space-y-2 text-sm text-stone-600 dark:text-stone-400">
                  <li><Link href="/about" className="hover:text-amber-700 dark:hover:text-amber-500">About Us</Link></li>
                  <li><Link href="/products" className="hover:text-amber-700 dark:hover:text-amber-500">Products</Link></li>
                  <li><Link href="/blog" className="hover:text-amber-700 dark:hover:text-amber-500">Blog</Link></li>
                  <li><Link href="/contact" className="hover:text-amber-700 dark:hover:text-amber-500">Contact</Link></li>
                </ul>
              </div>
              
              <div>
                <h4 className="mb-4 font-semibold text-stone-900 dark:text-stone-50">Support</h4>
                <ul className="space-y-2 text-sm text-stone-600 dark:text-stone-400">
                  <li><Link href="/faq" className="hover:text-amber-700 dark:hover:text-amber-500">FAQ</Link></li>
                  <li><Link href="/shipping" className="hover:text-amber-700 dark:hover:text-amber-500">Shipping</Link></li>
                  <li><Link href="/returns" className="hover:text-amber-700 dark:hover:text-amber-500">Returns</Link></li>
                  <li><Link href="/privacy" className="hover:text-amber-700 dark:hover:text-amber-500">Privacy Policy</Link></li>
                </ul>
              </div>
              
              <div>
                <h4 className="mb-4 font-semibold text-stone-900 dark:text-stone-50">Contact</h4>
                <ul className="space-y-2 text-sm text-stone-600 dark:text-stone-400">
                  <li>Email: hello@ayurveda.com</li>
                  <li>Phone: +91 123 456 7890</li>
                  <li>Address: Varanasi, India</li>
                </ul>
              </div>
            </div>
            
            <div className="mt-8 border-t border-stone-200 pt-8 text-center text-sm text-stone-600 dark:border-stone-800 dark:text-stone-400">
              © 2024 AyurVeda Store. All rights reserved.
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}