import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FitLetter",
  description: "Score your fit for a job post and draft a cover letter from your own resume.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
