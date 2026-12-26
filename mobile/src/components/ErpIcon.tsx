import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

export type ErpIconName =
  | 'book'
  | 'alert'
  | 'refresh'
  | 'inbox'
  | 'check-circle'
  | 'support'
  | 'users'
  | 'login'
  | 'verified'
  | 'fact-check'
  | 'schedule'
  | 'qr'
  | 'receipt'
  | 'search'
  | 'person-add'
  | 'campaign'
  | 'close';

interface ErpIconProps {
  name: ErpIconName;
  size?: number;
  color?: string;
}

/**
 * Lightweight vector icon primitive using react-native-svg (no extra icon font dependency).
 */
export function ErpIcon({ name, size = 18, color = '#0F172A' }: ErpIconProps) {
  const stroke = {
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  switch (name) {
    case 'book':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" {...stroke} />
          <Path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" {...stroke} />
        </Svg>
      );
    case 'alert':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx="12" cy="12" r="10" {...stroke} />
          <Path d="M12 8v4M12 16h.01" {...stroke} />
        </Svg>
      );
    case 'refresh':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M23 4v6h-6" {...stroke} />
          <Path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" {...stroke} />
        </Svg>
      );
    case 'check-circle':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx="12" cy="12" r="10" {...stroke} />
          <Path d="M9 12l2 2 4-4" {...stroke} />
        </Svg>
      );
    case 'users':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" {...stroke} />
          <Circle cx="9" cy="7" r="4" {...stroke} />
          <Path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" {...stroke} />
        </Svg>
      );
    case 'login':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" {...stroke} />
          <Path d="M10 17l5-5-5-5M15 12H3" {...stroke} />
        </Svg>
      );
    case 'verified':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" {...stroke} />
          <Path d="M9 12l2 2 4-4" {...stroke} />
        </Svg>
      );
    case 'fact-check':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x="3" y="4" width="18" height="16" rx="2" {...stroke} />
          <Path d="M7 9h5M7 14h3M15 13l2 2 3-4" {...stroke} />
        </Svg>
      );
    case 'schedule':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx="12" cy="12" r="10" {...stroke} />
          <Path d="M12 6v6l4 2" {...stroke} />
        </Svg>
      );
    case 'qr':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x="3" y="3" width="7" height="7" {...stroke} />
          <Rect x="14" y="3" width="7" height="7" {...stroke} />
          <Rect x="3" y="14" width="7" height="7" {...stroke} />
          <Path d="M14 14h3v3h-3zM19 19h2v2h-2zM14 20h3" {...stroke} />
        </Svg>
      );
    case 'receipt':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2z" {...stroke} />
          <Path d="M9 7h6M9 11h6M9 15h4" {...stroke} />
        </Svg>
      );
    case 'search':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx="11" cy="11" r="8" {...stroke} />
          <Path d="M21 21l-4.35-4.35" {...stroke} />
        </Svg>
      );
    case 'person-add':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" {...stroke} />
          <Circle cx="8.5" cy="7" r="4" {...stroke} />
          <Path d="M20 8v6M23 11h-6" {...stroke} />
        </Svg>
      );
    case 'campaign':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3 11l12-5v12L3 13v-2z" {...stroke} />
          <Path d="M19 8v8" {...stroke} />
        </Svg>
      );
    case 'close':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M18 6L6 18M6 6l12 12" {...stroke} />
        </Svg>
      );
    case 'support':
    case 'inbox':
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x="3" y="4" width="18" height="16" rx="2" {...stroke} />
          <Path d="M3 13h5l2 3h4l2-3h5" {...stroke} />
        </Svg>
      );
  }
}
