'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Upload, X } from 'lucide-react';
import type {
  AvailabilityStatus,
  BuilderProfile,
  ProfileVisibility,
} from '../types';

interface EditProfileDrawerProps {
  open: boolean;
  profile: BuilderProfile;
  onClose: () => void;
  onSaved: (updated: BuilderProfile) => void;
}

const AVAILABILITY_OPTIONS: { value: AvailabilityStatus; label: string }[] = [
  { value: 'open_hackathon', label: 'Open for Hackathon Team' },
  { value: 'building', label: 'Currently Building' },
  { value: 'open_internships', label: 'Open for Internships' },
  { value: 'mentoring', label: 'Available to Mentor' },
  { value: 'unavailable', label: 'Heads Down · Unavailable' },
];

const VISIBILITY_OPTIONS: { value: ProfileVisibility; label: string }[] = [
  { value: 'public', label: 'Public (Anyone with link)' },
  { value: 'club_only', label: 'Club Only (Signed-in ZEVRA members)' },
  { value: 'private', label: 'Private (Only you)' },
];

export function EditProfileDrawer({
  open,
  profile,
  onClose,
  onSaved,
}: EditProfileDrawerProps) {
  const [mounted, setMounted] = useState(false);
  const [fullName, setFullName] = useState(profile.full_name ?? '');
  const [username, setUsername] = useState(profile.username);
  const [department, setDepartment] = useState(profile.department ?? '');
  const [graduationYear, setGraduationYear] = useState(
    profile.graduation_year ? String(profile.graduation_year) : ''
  );
  const [availabilityStatus, setAvailabilityStatus] = useState<AvailabilityStatus>(
    profile.availability_status
  );
  const [visibility, setVisibility] = useState<ProfileVisibility>(
    profile.profile_visibility
  );
  const [github, setGithub] = useState(profile.social_links?.github ?? '');
  const [linkedin, setLinkedin] = useState(profile.social_links?.linkedin ?? '');
  const [xUrl, setXUrl] = useState(profile.social_links?.x ?? '');
  const [website, setWebsite] = useState(profile.social_links?.website ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setFullName(profile.full_name ?? '');
    setUsername(profile.username);
    setDepartment(profile.department ?? '');
    setGraduationYear(profile.graduation_year ? String(profile.graduation_year) : '');
    setAvailabilityStatus(profile.availability_status);
    setVisibility(profile.profile_visibility);
    setGithub(profile.social_links?.github ?? '');
    setLinkedin(profile.social_links?.linkedin ?? '');
    setXUrl(profile.social_links?.x ?? '');
    setWebsite(profile.social_links?.website ?? '');
    setAvatarUrl(profile.avatar_url ?? '');
    setError(null);
  }, [open, profile]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!mounted || !open) return null;

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (file.size > 2 * 1024 * 1024) {
      setError('Avatar image must be 2 MB or smaller.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to upload avatar.');
        return;
      }
      if (typeof json.avatarUrl === 'string') {
        setAvatarUrl(json.avatarUrl);
        onSaved({ ...profile, avatar_url: json.avatarUrl });
      }
    } catch {
      setError('Network error uploading avatar.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const parsedYear = graduationYear.trim()
      ? Number.parseInt(graduationYear.trim(), 10)
      : null;

    if (
      parsedYear !== null &&
      (!Number.isFinite(parsedYear) || parsedYear < 2000 || parsedYear > 2040)
    ) {
      setError('Graduation year must be between 2000 and 2040.');
      setSaving(false);
      return;
    }

    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          username: username.trim().toLowerCase(),
          department: department.trim() || null,
          graduation_year: parsedYear,
          availability_status: availabilityStatus,
          profile_visibility: visibility,
          social_links: {
            github: github.trim() || undefined,
            linkedin: linkedin.trim() || undefined,
            x: xUrl.trim() || undefined,
            website: website.trim() || undefined,
          },
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to save profile.');
        return;
      }

      if (json.profile) {
        onSaved(json.profile as BuilderProfile);
      }
      onClose();
    } catch {
      setError('Network error saving profile.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="zd-prof-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Builder Profile"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="zd-prof-drawer">
        <div className="zd-prof-drawer-head">
          <h2>Edit Builder Profile</h2>
          <button
            type="button"
            className="zd-prof-icon-btn"
            onClick={onClose}
            aria-label="Close drawer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'contents' }}>
          <div className="zd-prof-drawer-body">
            <div className="zd-prof-avatar-upload-row">
              <div className="zd-prof-avatar-mini">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt={fullName || username} />
                ) : (
                  <span style={{ fontWeight: 700, color: '#f3d699' }}>
                    {(fullName || username || 'Z').slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Profile Photo</div>
                <div style={{ fontSize: '0.74rem', color: 'rgba(203,213,225,0.72)' }}>
                  PNG, JPEG, or WebP up to 2 MB
                </div>
              </div>
              <label className="zd-prof-btn-glass" style={{ cursor: 'pointer' }}>
                {uploadingAvatar ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Upload size={14} />
                )}
                <span>{uploadingAvatar ? 'Uploading…' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarChange}
                  disabled={uploadingAvatar}
                  hidden
                />
              </label>
            </div>

            {error && <div className="zd-prof-error">{error}</div>}

            <div className="zd-prof-field-grid">
              <div className="zd-prof-field">
                <label htmlFor="zd-prof-fullname">Full Name</label>
                <input
                  id="zd-prof-fullname"
                  className="zd-prof-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  maxLength={80}
                  required
                />
              </div>

              <div className="zd-prof-field">
                <label htmlFor="zd-prof-username">Username</label>
                <input
                  id="zd-prof-username"
                  className="zd-prof-input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  minLength={3}
                  maxLength={30}
                  pattern="[a-z0-9][a-z0-9-]{1,28}[a-z0-9]"
                  required
                />
              </div>
            </div>

            <div className="zd-prof-field-grid">
              <div className="zd-prof-field">
                <label htmlFor="zd-prof-dept">Department / Campus</label>
                <input
                  id="zd-prof-dept"
                  className="zd-prof-input"
                  placeholder="SRMIST · Computer Applications"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  maxLength={100}
                />
              </div>

              <div className="zd-prof-field">
                <label htmlFor="zd-prof-grad">Graduation Year</label>
                <input
                  id="zd-prof-grad"
                  className="zd-prof-input"
                  type="number"
                  min={2000}
                  max={2040}
                  placeholder="2027"
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                />
              </div>
            </div>

            <div className="zd-prof-field">
              <label htmlFor="zd-prof-avail">Availability Status</label>
              <select
                id="zd-prof-avail"
                className="zd-prof-select"
                value={availabilityStatus}
                onChange={(e) =>
                  setAvailabilityStatus(e.target.value as AvailabilityStatus)
                }
              >
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="zd-prof-field">
              <label htmlFor="zd-prof-vis">Profile Visibility</label>
              <select
                id="zd-prof-vis"
                className="zd-prof-select"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as ProfileVisibility)}
              >
                {VISIBILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="zd-prof-field">
              <label htmlFor="zd-prof-github">GitHub URL (https://)</label>
              <input
                id="zd-prof-github"
                className="zd-prof-input"
                type="url"
                placeholder="https://github.com/username"
                value={github}
                onChange={(e) => setGithub(e.target.value)}
              />
            </div>

            <div className="zd-prof-field">
              <label htmlFor="zd-prof-linkedin">LinkedIn URL (https://)</label>
              <input
                id="zd-prof-linkedin"
                className="zd-prof-input"
                type="url"
                placeholder="https://linkedin.com/in/username"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
              />
            </div>

            <div className="zd-prof-field-grid">
              <div className="zd-prof-field">
                <label htmlFor="zd-prof-x">X / Twitter URL (https://)</label>
                <input
                  id="zd-prof-x"
                  className="zd-prof-input"
                  type="url"
                  placeholder="https://x.com/username"
                  value={xUrl}
                  onChange={(e) => setXUrl(e.target.value)}
                />
              </div>

              <div className="zd-prof-field">
                <label htmlFor="zd-prof-web">Website URL (https://)</label>
                <input
                  id="zd-prof-web"
                  className="zd-prof-input"
                  type="url"
                  placeholder="https://example.dev"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="zd-prof-drawer-foot">
            <button
              type="button"
              className="zd-prof-btn-glass"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="zd-prof-btn-gold"
              disabled={saving || uploadingAvatar}
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
