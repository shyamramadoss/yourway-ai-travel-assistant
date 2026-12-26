import type { Metadata } from 'next';
import './globals.css';
import { FamilyProvider } from '@/context/FamilyContext';

export const metadata: Metadata = {
  title: 'YourWay — Verified Family Trips from Bengaluru',
  description:
    'Go from "let’s go somewhere" to a verified, co-decider-approved family shortlist in under 5 minutes.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <FamilyProvider>{children}</FamilyProvider>
      </body>
    </html>
  );
}
