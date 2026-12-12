import React from 'react';
import { motion } from 'motion/react';

export function BmLogo({ size = 40, variant = 'full' }: { size?: number; variant?: 'full' | 'light' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Business Mitra Logo"
      className="shrink-0"
    >
      <rect
        width="64"
        height="64"
        rx="16"
        fill={variant === 'light' ? '#FFFFFF' : '#183153'}
      />
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="13"
        stroke={variant === 'light' ? '#168B68' : '#168B68'}
        strokeOpacity={variant === 'light' ? '0.2' : '0.45'}
        strokeWidth="1.5"
      />
      {/* Emerald rising ledger accent */}
      <path
        d="M14 45V19H27.5C32.2 19 35 21.5 35 25.4C35 28.2 33.4 30.3 30.8 31.2C34 32 36 34.4 36 37.8C36 42.3 32.7 45 27.6 45H14ZM20.5 29.3H26.3C28.3 29.3 29.4 28.3 29.4 26.6C29.4 25 28.3 24 26.3 24H20.5V29.3ZM20.5 40H26.7C29 40 30.3 38.9 30.3 37C30.3 35.1 29 34 26.7 34H20.5V40Z"
        fill={variant === 'light' ? '#183153' : '#FFFFFF'}
      />
      {/* Stylized M + upward growth chevron in Emerald Green */}
      <path
        d="M39 45V23.5L45.5 32.8L52 23.5V45H46.8V35.2L45.5 37.1L44.2 35.2V45H39Z"
        fill="#168B68"
      />
      <path
        d="M41 18L45.5 14L50 18"
        stroke="#168B68"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SplashScreen({ onFinish }: { onFinish: () => void }) {
  React.useEffect(() => {
    const timer = setTimeout(onFinish, 1400);
    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#183153] text-white px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center text-center max-w-sm"
      >
        <div className="p-3 rounded-3xl bg-white/10 border border-white/15 mb-6">
          <BmLogo size={76} variant="light" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white">Business Mitra</h1>
        <p className="mt-2 text-base font-medium text-[#5CD6B0]">आपका कारोबार, आपका डिजिटल साथी।</p>
        <p className="mt-1 text-sm text-slate-300">Your Business, Your Digital Partner</p>

        <div className="mt-8 w-44 h-1 rounded-full bg-white/15 overflow-hidden">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '0%' }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
            className="h-full w-full bg-[#168B68]"
          />
        </div>
      </motion.div>
    </div>
  );
}
