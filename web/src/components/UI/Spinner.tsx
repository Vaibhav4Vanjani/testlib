import React from 'react';
import { Loader2 } from 'lucide-react';

interface ISpinnerProps {
  size?: number;
  color?: string;
  className?: string;
}

export const Spinner: React.FC<ISpinnerProps> = ({ size = 20, color = '#4F46E5', className = '' }) => {
  return (
    <Loader2
      size={size}
      color={color}
      className={`spin ${className}`}
      style={{
        animation: 'spin 1s linear infinite',
      }}
    />
  );
};

interface ISpinnerOverlayProps {
  loading: boolean;
  message?: string;
  subMessage?: string;
}

export const SpinnerOverlay: React.FC<ISpinnerOverlayProps> = ({
  loading,
  message = 'Processing request...',
  subMessage,
}) => {
  if (!loading) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(6px)',
        zIndex: 9998,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '16px',
        animation: 'fadeIn 0.2s ease-out',
      }}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '20px',
          padding: '28px 36px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '14px',
          maxWidth: '360px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            backgroundColor: '#EEF2FF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Spinner size={32} color="#4F46E5" />
        </div>
        <div>
          <div style={{ fontSize: '16px', fontWeight: 700, color: '#0F172A', marginBottom: '4px' }}>
            {message}
          </div>
          {subMessage ? (
            <div style={{ fontSize: '13px', color: '#64748B' }}>{subMessage}</div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
