import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

export const metadata: Metadata = {
  title: "IncidentPilot",
  description: "Autonomous AI incident response",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      appearance={{
        variables: { colorBackground: "#030712", colorPrimary: "#ef4444" },
      }}
    >
      <html lang="en" className="dark">
        <body className="bg-gray-950 text-gray-100 antialiased">{children}</body>
      </html>
    </ClerkProvider>
  );
}
