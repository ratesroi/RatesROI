import './globals.css';

export const metadata = {
  title: 'Rates ROI — Palmerston North',
  description:
    'Tell your council where Palmerston North rates should go. Anonymous collective signal that councils can act on.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
