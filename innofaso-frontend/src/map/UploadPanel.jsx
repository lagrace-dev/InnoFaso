'use client';
import React from 'react';

export default function TopBar({ activeFile }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px',
      height: 46, background: '#ffffff', borderBottom: '1px solid #e2e8f0',
      fontFamily: 'Inter, Arial, sans-serif', flexShrink: 0,
    }}>
      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{
          width: 28, height: 28, borderRadius: 8,
          background: 'linear-gradient(135deg,#3b82f6,#2563eb)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="white">
            <path d="M12 2 L14.2 9.8 L22 12 L14.2 14.2 L12 22 L9.8 14.2 L2 12 L9.8 9.8 Z" />
          </svg>
        </div>
        <span style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', letterSpacing: '-0.3px' }}>
          InnoFaso
        </span>
      </div>

      <div style={{ width: 1, height: 20, background: '#e2e8f0' }}/>

      {activeFile ? (
        <span style={{ fontSize: 12, color: '#475569' }}>
          Affichage : <strong style={{ color: '#0f172a' }}>
            {activeFile.parameter === 'enterobacteries' ? 'Entérobactéries' : activeFile.parameter === 'cronobacter' ? 'Cronobacter' : 'Salmonelles'}
          </strong>
          {activeFile.weekNum && ` · Semaine ${activeFile.weekNum}`}
          {activeFile.date && ` · ${activeFile.date}`}
        </span>
      ) : (
        <span style={{ fontSize: 12, color: '#94a3b8' }}>Importez un bulletin depuis le panneau gauche</span>
      )}
    </div>
  );
}
