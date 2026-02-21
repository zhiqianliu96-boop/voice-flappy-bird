import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Voice Flappy Bird - Control with Your Voice!",
  description:
    "A Flappy Bird game where you control the bird with your voice pitch. Hum high to fly up, low to go down!",
  openGraph: {
    title: "Voice Flappy Bird",
    description: "Control the bird with your voice pitch!",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
