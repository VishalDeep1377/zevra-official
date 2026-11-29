'use client';

import Link from 'next/link';
import type { CommunityAuthor } from '../types';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (name.slice(0, 2) || 'ZB').toUpperCase();
}

export function AuthorBadge({
  author,
  subtitle,
}: {
  author: CommunityAuthor;
  subtitle?: string;
}) {
  const memberTag = author.member_number
    ? `ZVR-${String(author.member_number).padStart(4, '0')}`
    : `@${author.username}`;

  return (
    <Link href={`/u/${encodeURIComponent(author.username)}`} className="zd-comm-author">
      <span className="zd-comm-avatar">
        {author.avatar_url ? (
          <img src={author.avatar_url} alt={author.full_name} />
        ) : (
          getInitials(author.full_name)
        )}
      </span>
      <span className="zd-comm-author-meta">
        <span className="zd-comm-author-name">{author.full_name}</span>
        <span className="zd-comm-author-sub">
          {subtitle ? `${memberTag} · ${subtitle}` : memberTag}
        </span>
      </span>
    </Link>
  );
}
