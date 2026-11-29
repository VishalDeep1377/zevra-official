'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Award,
  Globe,
  QrCode,
  RotateCcw,
} from 'lucide-react';

function GithubIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.7 1.25 3.36.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.59.23 2.76.11 3.05.74.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.39-5.26 5.68.42.36.79 1.06.79 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

function LinkedinIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
    </svg>
  );
}

function XIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}
import type { AvailabilityStatus, PublicBuilderProfile, VerifiedBadge } from '../types';

const AVAILABILITY_META: Record<
  AvailabilityStatus,
  { label: string; toneClass: string }
> = {
  open_hackathon: {
    label: 'Open for Hackathon Team',
    toneClass: 'is-open',
  },
  building: {
    label: 'Currently Building',
    toneClass: 'is-building',
  },
  open_internships: {
    label: 'Open for Internships',
    toneClass: 'is-open',
  },
  mentoring: {
    label: 'Available to Mentor',
    toneClass: 'is-mentoring',
  },
  unavailable: {
    label: 'Heads Down · Unavailable',
    toneClass: 'is-unavailable',
  },
};

function getInitials(name: string, username: string): string {
  const source = (name || username || 'Z').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function formatMemberNumber(num: number | null | undefined): string {
  const safe = typeof num === 'number' && Number.isFinite(num) && num > 0 ? num : 1;
  return `ZVR-${String(safe).padStart(4, '0')}`;
}

function formatRoleLabel(role: string | null | undefined): string {
  const clean = (role || 'member').trim().toUpperCase();
  if (clean === 'MEMBER') return 'MEMBER';
  return clean.replace(/_/g, ' ');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImageWithCors(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

export async function exportMemberCardPng(
  profile: PublicBuilderProfile,
  qrUrl: string
): Promise<void> {
  const width = 920;
  const height = 1160;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // Background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#131b2e');
  bgGrad.addColorStop(0.55, '#0b101d');
  bgGrad.addColorStop(1, '#070a14');
  ctx.fillStyle = bgGrad;
  drawRoundedRect(ctx, 0, 0, width, height, 48);
  ctx.fill();

  // Radial gold & blue aurora glows
  const goldGlow = ctx.createRadialGradient(width * 0.82, height * 0.14, 10, width * 0.82, height * 0.14, 420);
  goldGlow.addColorStop(0, 'rgba(226, 191, 124, 0.24)');
  goldGlow.addColorStop(1, 'rgba(226, 191, 124, 0)');
  ctx.fillStyle = goldGlow;
  ctx.fillRect(0, 0, width, height);

  const blueGlow = ctx.createRadialGradient(width * 0.16, height * 0.84, 10, width * 0.16, height * 0.84, 440);
  blueGlow.addColorStop(0, 'rgba(79, 134, 247, 0.22)');
  blueGlow.addColorStop(1, 'rgba(79, 134, 247, 0)');
  ctx.fillStyle = blueGlow;
  ctx.fillRect(0, 0, width, height);

  // Outer rim
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 1.5, 1.5, width - 3, height - 3, 48);
  ctx.stroke();

  // Top wordmark + member number
  ctx.fillStyle = 'rgba(244, 232, 205, 0.94)';
  ctx.font = '700 30px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ZEVRA', 56, 78);

  const memberCode = formatMemberNumber(profile.member_number);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(230, 236, 248, 0.88)';
  ctx.font = '600 24px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(memberCode, width - 56, 76);

  // Avatar ring
  const cx = width / 2;
  const cy = 270;
  const ringR = 112;
  const ringGrad = ctx.createLinearGradient(cx - ringR, cy - ringR, cx + ringR, cy + ringR);
  ringGrad.addColorStop(0, '#f8e3b0');
  ringGrad.addColorStop(0.5, '#c89d54');
  ringGrad.addColorStop(1, '#7d5b24');
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.fill();

  const innerR = 102;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.clip();

  let drewAvatar = false;
  if (profile.avatar_url) {
    try {
      const img = await loadImageWithCors(profile.avatar_url);
      ctx.drawImage(img, cx - innerR, cy - innerR, innerR * 2, innerR * 2);
      // Verify canvas is not tainted
      ctx.getImageData(cx, cy, 1, 1);
      drewAvatar = true;
    } catch {
      drewAvatar = false;
    }
  }

  if (!drewAvatar) {
    const orbGrad = ctx.createRadialGradient(cx - 28, cy - 34, 12, cx, cy, innerR);
    orbGrad.addColorStop(0, '#2a395c');
    orbGrad.addColorStop(1, '#0d1323');
    ctx.fillStyle = orbGrad;
    ctx.fillRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2);

    ctx.fillStyle = '#f3d699';
    ctx.font = '700 72px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      getInitials(profile.full_name ?? '', profile.username),
      cx,
      cy + 4
    );
  }
  ctx.restore();

  // Name & handle
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 48px system-ui, -apple-system, sans-serif';
  ctx.fillText(profile.full_name || profile.username, cx, 456);

  ctx.fillStyle = 'rgba(188, 200, 224, 0.85)';
  ctx.font = '500 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(`@${profile.username}`, cx, 502);

  const deptParts: string[] = [];
  if (profile.department) deptParts.push(profile.department);
  if (profile.graduation_year) deptParts.push(`Class of ${profile.graduation_year}`);
  const deptText = deptParts.join(' · ') || 'ZEVRA Builder';
  ctx.fillStyle = 'rgba(226, 232, 245, 0.88)';
  ctx.font = '500 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(deptText, cx, 552);

  // Role & Availability badges
  const roleLabel = formatRoleLabel(profile.role);
  ctx.font = '700 21px system-ui, -apple-system, sans-serif';
  const roleWidth = ctx.measureText(roleLabel).width + 52;
  drawRoundedRect(ctx, cx - roleWidth / 2, 588, roleWidth, 46, 23);
  ctx.fillStyle = 'rgba(217, 179, 108, 0.2)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 198, 132, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f6ddb0';
  ctx.fillText(roleLabel, cx, 619);

  const avail = AVAILABILITY_META[profile.availability_status] ?? AVAILABILITY_META.open_hackathon;
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  const availW = ctx.measureText(avail.label).width + 64;
  drawRoundedRect(ctx, cx - availW / 2, 654, availW, 48, 24);
  ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.38)';
  ctx.stroke();
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText(avail.label, cx, 686);

  // QR Code block at bottom
  const qrDataUrl = await QRCode.toDataURL(qrUrl, {
    width: 240,
    margin: 1,
    color: {
      dark: '#f8fafc',
      light: '#090d18',
    },
  });
  const qrImg = await loadImageWithCors(qrDataUrl);

  drawRoundedRect(ctx, cx - 135, 748, 270, 270, 28);
  ctx.fillStyle = 'rgba(9, 13, 24, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 198, 132, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.drawImage(qrImg, cx - 110, 773, 220, 220);

  ctx.fillStyle = '#f3d699';
  ctx.font = '500 23px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(qrUrl.replace(/^https?:\/\//, ''), cx, 1072);

  ctx.fillStyle = 'rgba(186, 198, 222, 0.65)';
  ctx.font = '500 19px system-ui, -apple-system, sans-serif';
  ctx.fillText('VERIFIED ZEVRA BUILDER CREDENTIAL', cx, 1112);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png')
  );
  if (!blob) {
    throw new Error('Failed to encode PNG');
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `zevra-card-${profile.username}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

interface MemberIdCard3DProps {
  profile: PublicBuilderProfile;
  publicUrl: string;
  verifiedBadges?: VerifiedBadge[];
}

export function MemberIdCard3D({
  profile,
  publicUrl,
  verifiedBadges = [],
}: MemberIdCard3DProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [imgFailed, setImgFailed] = useState(false);
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    setImgFailed(false);
  }, [profile.avatar_url]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  }, []);

  useEffect(() => {
    let active = true;
    QRCode.toString(publicUrl, {
      type: 'svg',
      margin: 1,
      color: {
        dark: '#f8fafc',
        light: '#00000000',
      },
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg('');
      });
    return () => {
      active = false;
    };
  }, [publicUrl]);

  const initials = useMemo(
    () => getInitials(profile.full_name ?? '', profile.username),
    [profile.full_name, profile.username]
  );

  const avail =
    AVAILABILITY_META[profile.availability_status] ?? AVAILABILITY_META.open_hackathon;

  const deptLine = useMemo(() => {
    const parts: string[] = [];
    if (profile.department) parts.push(profile.department);
    if (profile.graduation_year) parts.push(`Class of ${profile.graduation_year}`);
    return parts.join(' · ') || 'ZEVRA Builder';
  }, [profile.department, profile.graduation_year]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotionRef.current || !tiltRef.current) return;
    const rect = tiltRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * 16; // ±8deg
    const rotateX = (0.5 - py) * 16;
    setTiltStyle({
      transform: `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`,
      ['--mx' as string]: `${Math.round(px * 100)}%`,
      ['--my' as string]: `${Math.round(py * 100)}%`,
      ['--sheen-x' as string]: `${Math.round(px * 100)}%`,
      ['--sheen-y' as string]: `${Math.round(py * 100)}%`,
    });
  };

  const handlePointerLeave = () => {
    setTiltStyle({
      transform: 'rotateX(0deg) rotateY(0deg)',
      ['--mx' as string]: '50%',
      ['--my' as string]: '30%',
      ['--sheen-x' as string]: '50%',
      ['--sheen-y' as string]: '30%',
    });
  };

  const socialItems = [
    { key: 'github', href: profile.social_links?.github, label: 'GitHub', Icon: GithubIcon },
    { key: 'linkedin', href: profile.social_links?.linkedin, label: 'LinkedIn', Icon: LinkedinIcon },
    { key: 'x', href: profile.social_links?.x, label: 'X / Twitter', Icon: XIcon },
    { key: 'website', href: profile.social_links?.website, label: 'Website', Icon: Globe },
  ].filter((item): item is { key: string; href: string; label: string; Icon: typeof Globe } =>
    Boolean(item.href)
  );

  return (
    <div
      className="zd-prof-id-perspective"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div ref={tiltRef} className="zd-prof-id-tilt" style={tiltStyle}>
        <div className={`zd-prof-id-flipper${isFlipped ? ' is-flipped' : ''}`}>
          {/* FRONT FACE */}
          <section className="zd-prof-id-face zd-prof-id-front" aria-label="ZEVRA Member ID Card Front">
            <div className="zd-prof-id-sheen" aria-hidden="true" />

            <div className="zd-prof-id-top">
              <span className="zd-prof-id-wordmark">ZEVRA</span>
              <button
                type="button"
                className="zd-prof-flip-btn"
                onClick={() => setIsFlipped(true)}
                aria-label="Flip card to QR code"
              >
                <QrCode size={14} />
                <span>Flip QR</span>
              </button>
            </div>

            <div className="zd-prof-id-center">
              <div className="zd-prof-avatar-ring">
                <div className="zd-prof-avatar-inner">
                  {profile.avatar_url && !imgFailed ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={profile.avatar_url}
                      alt={profile.full_name || profile.username}
                      className="zd-prof-avatar-img"
                      onError={() => setImgFailed(true)}
                    />
                  ) : (
                    <span className="zd-prof-avatar-initials">{initials}</span>
                  )}
                </div>
              </div>

              <h2 className="zd-prof-name">{profile.full_name || profile.username}</h2>
              <div className="zd-prof-handle">@{profile.username}</div>
              <div className="zd-prof-dept">{deptLine}</div>

              <div className="zd-prof-badges-row">
                <span className="zd-prof-role-pill">{formatRoleLabel(profile.role)}</span>
                <span className="zd-prof-num-pill">
                  {formatMemberNumber(profile.member_number)}
                </span>
              </div>

              {verifiedBadges.length > 0 && (
                <div className="zd-prof-card-verified-strip" aria-label="Verified Skill Badges">
                  {verifiedBadges.slice(0, 3).map((badge) => (
                    <span
                      key={badge.id}
                      className="zd-prof-verified-chip"
                      title={badge.description || badge.name}
                    >
                      <Award size={11} />
                      <span>{badge.name}</span>
                    </span>
                  ))}
                  {verifiedBadges.length > 3 && (
                    <span className="zd-prof-verified-chip is-more">
                      +{verifiedBadges.length - 3}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="zd-prof-id-bottom">
              <span className={`zd-prof-avail-pill ${avail.toneClass}`}>
                <span className="zd-prof-avail-dot" aria-hidden="true" />
                <span>{avail.label}</span>
              </span>

              {socialItems.length > 0 && (
                <div className="zd-prof-socials">
                  {socialItems.map(({ key, href, label, Icon }) => (
                    <a
                      key={key}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="zd-prof-social-btn"
                      aria-label={label}
                      title={label}
                    >
                      <Icon size={14} />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* BACK FACE */}
          <section className="zd-prof-id-face zd-prof-id-back" aria-label="ZEVRA Member ID Card QR Back">
            <div className="zd-prof-id-sheen" aria-hidden="true" />

            <div className="zd-prof-id-top">
              <span className="zd-prof-id-wordmark">ZEVRA</span>
              <button
                type="button"
                className="zd-prof-flip-btn"
                onClick={() => setIsFlipped(false)}
                aria-label="Flip card to front"
              >
                <RotateCcw size={14} />
                <span>Front</span>
              </button>
            </div>

            <div className="zd-prof-qr-box">
              <div
                className="zd-prof-qr-frame"
                aria-label={`QR code for ${publicUrl}`}
                dangerouslySetInnerHTML={qrSvg ? { __html: qrSvg } : undefined}
              />
              <span className="zd-prof-qr-url">
                {publicUrl.replace(/^https?:\/\//, '')}
              </span>
              <p className="zd-prof-qr-caption">
                Scan to verify {profile.full_name || `@${profile.username}`}’s ZEVRA builder
                profile &amp; 52-week proof of work.
              </p>
            </div>

            <div className="zd-prof-id-bottom">
              <span className="zd-prof-num-pill">
                {formatMemberNumber(profile.member_number)}
              </span>
              <span className="zd-prof-role-pill">{formatRoleLabel(profile.role)}</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
