import React from 'react';

/** Neutral full-screen loader, readable on both the light and dark pages. */
const PageLoader: React.FC<{ label?: string }> = ({ label = 'Loading your account…' }) => (
  <div
    role="status"
    aria-live="polite"
    style={{
      position: 'fixed', inset: 0, display: 'grid', placeItems: 'center',
      background: '#f7f3ec', color: '#17201e', fontFamily: 'Inter, system-ui, sans-serif', textAlign: 'center',
    }}
  >
    <div>
      <div
        aria-hidden="true"
        style={{
          width: 34, height: 34, margin: '0 auto 14px', borderRadius: '50%',
          border: '3px solid #bcd8d2', borderTopColor: '#0c6b5e', animation: 'pl-spin .8s linear infinite',
        }}
      />
      <div style={{ fontSize: 15, fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 13, color: '#5f6b67', marginTop: 4 }}>The server may take a few seconds to wake up.</div>
    </div>
    <style>{'@keyframes pl-spin{to{transform:rotate(360deg)}}'}</style>
  </div>
);

export default PageLoader;
