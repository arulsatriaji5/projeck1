import React from 'react';
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { MotionGraphicItem } from '../types';
import { formatInterpolatedMetric } from './motionCanvasRenderer';

export interface ClipMotionCompositionProps {
  items?: MotionGraphicItem[];
}

const MotionGraphicCard: React.FC<{ item: MotionGraphicItem }> = ({ item }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const entrySpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.9 },
  });

  const exitFrames = Math.min(10, Math.floor(durationInFrames * 0.25));
  const exitOpacity =
    exitFrames > 0
      ? interpolate(
          frame,
          [Math.max(0, durationInFrames - exitFrames), durationInFrames],
          [1, 0],
          { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
        )
      : 1;

  const opacity = Math.min(1, entrySpring * 1.35) * exitOpacity;
  const accent = item.accentColor || '#2563EB';
  const countDurationFrames = Math.max(12, Math.min(42, Math.round(durationInFrames * 0.55)));
  const countProgress = interpolate(frame, [2, countDurationFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const easedCount = 1 - Math.pow(1 - countProgress, 3);

  if (item.type === 'growth-chart') {
    const startValText = item.startValue || '300 Rb';
    const endValText = item.endValue || '1 Miliar';
    const liveNumberLabel = formatInterpolatedMetric(startValText, endValText, easedCount, 300, 1000);
    const bar1HeightPct = interpolate(entrySpring, [0, 1], [6, 38], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const bar2Spring = spring({
      frame: Math.max(0, frame - 4),
      fps,
      config: { damping: 14, stiffness: 110 },
    });
    const bar2HeightPct = interpolate(bar2Spring, [0, 1], [6, 94], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const popScale = interpolate(entrySpring, [0, 1], [0.86, 1]);
    const slideY = interpolate(entrySpring, [0, 1], [24, 0]);

    return (
      <div
        style={{
          position: 'absolute',
          top: '13%',
          left: '50%',
          transform: `translate(-50%, ${slideY}px) scale(${popScale})`,
          opacity,
          width: '84%',
          maxWidth: 780,
          backgroundColor: 'rgba(10, 25, 47, 0.90)',
          border: `2.5px solid ${accent}`,
          borderRadius: 22,
          padding: '18px 20px',
          boxShadow: '0 22px 44px -10px rgba(10, 25, 47, 0.55)',
          backdropFilter: 'blur(10px)',
          color: '#FFFFFF',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 'clamp(13px, 2.8vw, 24px)', fontWeight: 800, lineHeight: 1.15 }}>
              {item.title || 'Pertumbuhan Pesat'}
            </div>
            <div style={{ fontSize: 'clamp(10px, 1.9vw, 15px)', fontWeight: 600, color: '#CBD5E1', marginTop: 4 }}>
              {item.subtitle || 'Perbandingan Performa'}
            </div>
          </div>
          <div
            style={{
              fontSize: 'clamp(15px, 3.3vw, 28px)',
              fontWeight: 900,
              color: accent,
              fontFamily: "'JetBrains Mono', monospace",
              whiteSpace: 'nowrap',
            }}
          >
            {liveNumberLabel}
          </div>
        </div>

        <div
          style={{
            marginTop: 14,
            height: 'clamp(80px, 14vh, 140px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            gap: 'clamp(20px, 5vw, 48px)',
            paddingTop: 8,
            borderBottom: '1px solid rgba(255,255,255,0.16)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
            <div
              style={{
                width: 'clamp(34px, 7vw, 64px)',
                height: `${bar1HeightPct}%`,
                backgroundColor: 'rgba(148, 163, 184, 0.5)',
                borderRadius: '8px 8px 0 0',
              }}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
            <div
              style={{
                width: 'clamp(34px, 7vw, 64px)',
                height: `${bar2HeightPct}%`,
                background: `linear-gradient(180deg, ${accent} 0%, #1D4ED8 100%)`,
                borderRadius: '8px 8px 0 0',
                boxShadow: `0 0 18px ${accent}66`,
              }}
            />
          </div>
        </div>

        <div
          style={{
            marginTop: 6,
            display: 'flex',
            justifyContent: 'center',
            gap: 'clamp(20px, 5vw, 48px)',
            fontSize: 'clamp(10px, 1.8vw, 14px)',
            fontWeight: 700,
          }}
        >
          <span style={{ color: '#94A3B8', minWidth: 'clamp(34px, 7vw, 64px)', textAlign: 'center' }}>{startValText}</span>
          <span style={{ color: '#FFFFFF', minWidth: 'clamp(34px, 7vw, 64px)', textAlign: 'center' }}>{endValText}</span>
        </div>
      </div>
    );
  }

  if (item.type === 'lower-third') {
    const slideX = interpolate(entrySpring, [0, 1], [-80, 0]);
    return (
      <div
        style={{
          position: 'absolute',
          bottom: '18%',
          left: '7%',
          transform: `translateX(${slideX}px)`,
          opacity,
          maxWidth: '84%',
          background: 'linear-gradient(135deg, rgba(10, 25, 47, 0.95) 0%, rgba(22, 43, 77, 0.92) 100%)',
          border: '1px solid rgba(255, 255, 255, 0.22)',
          borderRadius: 16,
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          boxShadow: '0 16px 32px rgba(10, 25, 47, 0.45)',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
        }}
      >
        <div
          style={{
            width: 6,
            alignSelf: 'stretch',
            minHeight: 36,
            borderRadius: 99,
            backgroundColor: accent,
            boxShadow: `0 0 12px ${accent}`,
          }}
        />
        <div style={{ minWidth: 0 }}>
          <div style={{ color: '#FFFFFF', fontSize: 'clamp(13px, 2.8vw, 24px)', fontWeight: 800, lineHeight: 1.15 }}>
            {item.title || 'Pembicara Utama'}
          </div>
          <div style={{ color: accent, fontSize: 'clamp(10px, 2vw, 16px)', fontWeight: 700, marginTop: 2 }}>
            {item.subtitle || 'Founder & Content Strategist'}
          </div>
        </div>
      </div>
    );
  }

  if (item.type === 'callout-card') {
    const popScale = interpolate(entrySpring, [0, 1], [0.84, 1]);
    const slideY = interpolate(entrySpring, [0, 1], [-22, 0]);
    return (
      <div
        style={{
          position: 'absolute',
          top: '14%',
          left: '50%',
          transform: `translate(-50%, ${slideY}px) scale(${popScale})`,
          opacity,
          width: '84%',
          maxWidth: 740,
          backgroundColor: 'rgba(230, 236, 245, 0.96)',
          border: `2px solid ${accent}`,
          borderRadius: 20,
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          boxShadow: '0 18px 38px rgba(10, 25, 47, 0.32)',
          backdropFilter: 'blur(8px)',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
        }}
      >
        <div
          style={{
            width: 'clamp(34px, 6vw, 48px)',
            height: 'clamp(34px, 6vw, 48px)',
            borderRadius: 12,
            backgroundColor: accent,
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            fontSize: 'clamp(16px, 3vw, 24px)',
            fontWeight: 900,
          }}
        >
          ★
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ color: '#0A192F', fontSize: 'clamp(12px, 2.6vw, 22px)', fontWeight: 900, lineHeight: 1.2 }}>
            {item.title || 'Poin Penting'}
          </div>
          <div
            style={{
              color: '#334155',
              fontSize: 'clamp(10px, 1.9vw, 15px)',
              fontWeight: 600,
              marginTop: 2,
              lineHeight: 1.3,
            }}
          >
            {item.subtitle || 'Ringkasan utama dari pembahasan ini.'}
          </div>
        </div>
      </div>
    );
  }

  // counter-badge
  const popScale = interpolate(entrySpring, [0, 1], [0.78, 1]);
  const targetText = item.endValue || item.title || '94%';
  const animatedVal = formatInterpolatedMetric(item.startValue || '0', targetText, easedCount, 0, 100);

  return (
    <div
      style={{
        position: 'absolute',
        top: '14%',
        left: '50%',
        transform: `translateX(-50%) scale(${popScale})`,
        opacity,
        minWidth: 'clamp(150px, 38%, 340px)',
        maxWidth: '82%',
        backgroundColor: 'rgba(10, 25, 47, 0.92)',
        border: `3px solid ${accent}`,
        borderRadius: 9999,
        padding: '10px 24px',
        textAlign: 'center',
        boxShadow: `0 16px 34px rgba(10, 25, 47, 0.48), 0 0 20px ${accent}44`,
        fontFamily: "'Plus Jakarta Sans', sans-serif",
      }}
    >
      <div
        style={{
          color: accent,
          fontSize: 'clamp(18px, 4.2vw, 34px)',
          fontWeight: 900,
          lineHeight: 1.05,
          fontFamily: "'JetBrains Mono', monospace",
        }}
      >
        {animatedVal}
      </div>
      <div
        style={{
          color: '#E2E8F0',
          fontSize: 'clamp(10px, 1.9vw, 15px)',
          fontWeight: 700,
          marginTop: 2,
        }}
      >
        {item.subtitle || item.title || 'Pencapaian'}
      </div>
    </div>
  );
};

export const ClipMotionComposition: React.FC<ClipMotionCompositionProps> = ({ items = [] }) => {
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: 'transparent', pointerEvents: 'none' }}>
      {items.map((item) => {
        const fromFrame = Math.max(0, Math.round((Number(item.startTime) || 0) * fps));
        const durationInFrames = Math.max(15, Math.round((Number(item.duration) || 4) * fps));
        return (
          <Sequence key={item.id} from={fromFrame} durationInFrames={durationInFrames}>
            <AbsoluteFill style={{ backgroundColor: 'transparent', pointerEvents: 'none' }}>
              <MotionGraphicCard item={item} />
            </AbsoluteFill>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
