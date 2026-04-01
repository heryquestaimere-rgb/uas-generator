import "./globals.css";

export const metadata = {
  title: "UAS Generator Pro",
  description: "Generator modul ajar dan soal otomatis AI",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
