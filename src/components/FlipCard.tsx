/** A player card you can turn over: the front as everyone sees it, their numbers on the back. */
import React from 'react';
import { backStats, type Scored } from '@/lib/progress';
import { PlayerCard, type PlayerCardProps } from './PlayerCard';
import { CardBack, Flip } from './CardBack';
import { tierFor } from './TierFrame';
import { radius } from '@/theme/tokens';

export function FlipCard({ rows, ...card }: PlayerCardProps & { rows: Scored[] }) {
  const { width, info, look } = card;
  const height = Math.round(width * 0.66);
  return (
    <Flip
      width={width}
      height={height}
      label={`${card.name}'s card`}
      front={<PlayerCard {...card} />}
      back={
        <CardBack
          width={width} height={height} radius={radius.xl} tier={tierFor(info.level, info.legendLaps)} colors={look.kit.colors}
          name={card.name} username={card.username}
          levelLine={`LEVEL ${info.level} · ${info.title.toUpperCase()}${info.legendLaps ? ` ★${info.legendLaps}` : ''}`}
          progress={info.progress} toNext={`${info.toNext} XP to ${info.nextTitle}`}
          stats={backStats(rows)}
        />
      }
    />
  );
}
