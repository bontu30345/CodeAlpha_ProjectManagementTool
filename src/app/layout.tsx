import "./globals.css";
import type { Metadata } from "next";
import { ToastProvider } from "@/components/Toast";
import SocketProvider from "@/components/SocketProvider";
export const metadata: Metadata = { title: "Project Board" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#06090e] text-slate-200 antialiased"><ToastProvider><SocketProvider>{children}</SocketProvider></ToastProvider></body>
    </html>
  );
}
