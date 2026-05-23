import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Print Studio — Gestión 3D',
  description: 'Gestión de cotizaciones, ventas y gastos para tu emprendimiento de impresión 3D',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Sora:wght@300;400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
