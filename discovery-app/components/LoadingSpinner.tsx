import React from 'react';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-5 h-5', border: 'border-2', maskInset: '2px', maskOuter: '1.5px' },
  md: { box: 'w-8 h-8', border: 'border-[3px]', maskInset: '3px', maskOuter: '2.5px' },
  lg: { box: 'w-14 h-14', border: 'border-4', maskInset: '4px', maskOuter: '3.5px' },
} as const;

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'lg',
  className = '',
}) => {
  const s = SIZE_MAP[size];

  return (
    <div className={`relative flex items-center justify-center ${s.box} ${className}`}>
      <style>{`
        @keyframes soloberty-accel-spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
      <div
        className={`absolute inset-0 rounded-full ${s.border} border-slate-200/80 dark:border-slate-800`}
      />
      <div
        className={`${s.box} rounded-full`}
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, rgba(0, 122, 187, 0.25) 35deg, #007ABB 85deg, #007ABB 125deg, rgba(0, 122, 187, 0.25) 175deg, transparent 210deg, transparent 360deg)',
          WebkitMask: `radial-gradient(farthest-side, transparent calc(100% - ${s.maskInset}), #000 calc(100% - ${s.maskOuter}))`,
          mask: `radial-gradient(farthest-side, transparent calc(100% - ${s.maskInset}), #000 calc(100% - ${s.maskOuter}))`,
          animation: 'soloberty-accel-spin 0.95s cubic-bezier(0.7, 0.05, 0.3, 0.95) infinite',
        }}
      />
    </div>
  );
};
