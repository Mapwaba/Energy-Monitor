import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Enegry Monitor — KingTech Energie SARL Admin Panel',
  description: 'Bilingual Field Service Management & CMDB Administration Portal',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, width: '100%', height: '100dvh', overflow: 'hidden' }}>
        {children}
      </body>
    </html>
  );
}
