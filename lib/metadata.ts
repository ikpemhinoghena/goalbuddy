import type { Metadata } from 'next';

export const siteDescription =
  'Plan meaningful goals, organize milestones and tasks, and track your progress in a private workspace.';

export function metadataOrigin(): URL {
  const configured =
    process.env.SITE_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
  const url = new URL(configured);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw new Error('SITE_URL must be an HTTP or HTTPS site origin.');
  return new URL(url.origin);
}

export function privateMetadata(title: string, description: string): Metadata {
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title: `${title} | GoalBuddy`, description, type: 'website' },
    twitter: { card: 'summary_large_image', title: `${title} | GoalBuddy`, description },
  };
}
