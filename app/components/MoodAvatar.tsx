'use client';

import { getMoodTier, getMoodProgress, AVAILABLE_MOOD_ASSET_KEYS } from '@/lib/avatar-mood';
import { TorOsoSVG } from './AvatarSVG';
import type { UserAvatar, OwnedItem } from './AvatarSVG';

export function MoodAvatar({
  returnPct, avatar, ownedItems,
}: {
  returnPct: number;
  avatar: UserAvatar | null;
  ownedItems: OwnedItem[];
}) {
  const gender = avatar?.gender ?? 'bull';
  const tier = getMoodTier(returnPct);
  const { pct, nextTier, remaining } = getMoodProgress(returnPct, tier);
  const hasArt = AVAILABLE_MOOD_ASSET_KEYS.has(tier.assetKey);
  const imgSrc = `/avatar-moods/${gender}-${tier.assetKey}.jpg`;

  return (
    <div>
      <div style={{ padding: '0 16px', marginBottom: 10 }}>
        <div className="row" style={{ marginBottom: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: tier.color }}>{tier.label}</span>
          <span className="spacer" />
          <span style={{ fontSize: 11, color: 'var(--sub)' }}>
            {nextTier ? `עוד ${remaining.toFixed(1)}% ל'${nextTier.label}'` : 'בשיא כל הזמנים'}
          </span>
        </div>
        <div className="xp-bar-track">
          <div className="xp-bar-fill" style={{ width: `${pct}%`, background: tier.color }} />
        </div>
      </div>

      <div style={{ padding: '0 16px' }}>
        <div className="card mood-zone" style={{ borderColor: `${tier.color}33` }}>
          {hasArt ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imgSrc} alt={tier.label} className="mood-img" />
          ) : (
            <TorOsoSVG avatar={avatar} ownedItems={ownedItems} width={150} />
          )}
          <div className="mood-label" style={{ color: tier.color }}>{tier.label}</div>
          <div className="mood-sub">{tier.sub}</div>
        </div>
      </div>
    </div>
  );
}
