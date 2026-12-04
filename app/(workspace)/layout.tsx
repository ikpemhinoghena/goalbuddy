import type { ReactNode } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-8 py-8 sm:py-12">{children}</div>;
}
