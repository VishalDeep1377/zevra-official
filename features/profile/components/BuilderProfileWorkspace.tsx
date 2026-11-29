'use client';

import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Pencil,
} from 'lucide-react';
import type {
  BuilderProfile,
  ProfileVisibility,
  PublicBuilderProfile,
  StreakStats,
  VerifiedBadge,
} from '../types';
import { EditProfileDrawer } from './EditProfileDrawer';
import { exportMemberCardPng, MemberIdCard3D } from './MemberIdCard3D';
import { ProofOfWorkCard } from './ProofOfWorkCard';
import '../profile.css';

interface BuilderProfileWorkspaceProps {
  initialProfile: BuilderProfile | PublicBuilderProfile;
  stats: StreakStats;
  isOwner: boolean;
  siteOrigin?: string;
  verifiedBadges?: VerifiedBadge[];
}

const VISIBILITY_LABEL: Record<ProfileVisibility, string> = {
  public: 'Public',
  club_only: 'Club Only',
  private: 'Private',
};

export function BuilderProfileWorkspace({
  initialProfile,
  stats,
  isOwner,
  siteOrigin = 'https://zevra-official.vercel.app',
  verifiedBadges = [],
}: BuilderProfileWorkspaceProps) {
  const [profile, setProfile] = useState<BuilderProfile | PublicBuilderProfile>(
    initialProfile
  );
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const normalizedOrigin = siteOrigin.replace(/\/+$/, '');
  const displayHost = normalizedOrigin.replace(/^https?:\/\//, '');
  const publicPath = `/u/${profile.username}`;
  const publicUrl = `${normalizedOrigin}${publicPath}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const handleShareCard = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportMemberCardPng(profile, publicUrl);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="zd-prof-root">
      {/* Top Slim Builder Profile Header Bar */}
      <header className="zd-prof-header">
        <div className="zd-prof-header-left">
          <h1 className="zd-prof-title">
            {isOwner ? 'Builder Profile' : profile.full_name || `@${profile.username}`}
          </h1>
          <span className={`zd-prof-vis-pill is-${profile.profile_visibility}`}>
            <span className="zd-prof-vis-dot" aria-hidden="true" />
            <span>{VISIBILITY_LABEL[profile.profile_visibility]}</span>
          </span>
        </div>

        <div className="zd-prof-header-actions">
          <div className="zd-prof-link-pill">
            <Link2 size={14} />
            <span className="zd-prof-link-text">{displayHost}{publicPath}</span>
            <button
              type="button"
              className="zd-prof-icon-btn"
              onClick={handleCopy}
              aria-label="Copy public profile link"
              title="Copy link"
            >
              {copied ? <Check size={13} color="#86efac" /> : <Copy size={13} />}
            </button>
            <a
              href={publicPath}
              target="_blank"
              rel="noopener noreferrer"
              className="zd-prof-icon-btn"
              aria-label="Open public profile in new tab"
              title="Open public view"
            >
              <ExternalLink size={13} />
            </a>
          </div>

          <button
            type="button"
            className="zd-prof-btn-glass"
            onClick={handleShareCard}
            disabled={exporting}
          >
            <Download size={14} />
            <span>{exporting ? 'Rendering…' : 'Share Card'}</span>
          </button>

          {isOwner && (
            <button
              type="button"
              className="zd-prof-btn-gold"
              onClick={() => setDrawerOpen(true)}
            >
              <Pencil size={14} />
              <span>Edit Profile</span>
            </button>
          )}
        </div>
      </header>

      {/* Clean 2-Column Asymmetric Stage: ONLY 2 Flagship Cards */}
      <div className="zd-prof-stage">
        <MemberIdCard3D profile={profile} publicUrl={publicUrl} verifiedBadges={verifiedBadges} />
        <ProofOfWorkCard stats={stats} verifiedBadges={verifiedBadges} />
      </div>

      {isOwner && 'email' in profile && (
        <EditProfileDrawer
          open={drawerOpen}
          profile={profile}
          onClose={() => setDrawerOpen(false)}
          onSaved={(updated) => setProfile(updated)}
        />
      )}
    </div>
  );
}
