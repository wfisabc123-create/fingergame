/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Black Han Sans"', '"Pretendard"', '"Noto Sans KR"', 'sans-serif'],
        sans: ['"Pretendard"', '"Noto Sans KR"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        table: '0 24px 60px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        card: '0 10px 30px rgba(0, 0, 0, 0.35)',
        'glow-amber': '0 0 28px rgba(251, 191, 36, 0.45)',
        'glow-emerald': '0 0 28px rgba(16, 185, 129, 0.45)',
        'glow-rose': '0 0 28px rgba(244, 63, 94, 0.5)',
      },
      keyframes: {
        'table-shake': {
          '0%, 100%': { transform: 'translate(0, 0)' },
          '20%': { transform: 'translate(-5px, 3px)' },
          '40%': { transform: 'translate(5px, -3px)' },
          '60%': { transform: 'translate(-3px, -2px)' },
          '80%': { transform: 'translate(3px, 2px)' },
        },
        'table-shake-hard': {
          '0%, 100%': { transform: 'translate(0, 0) rotate(0deg)' },
          '15%': { transform: 'translate(-9px, 5px) rotate(-0.6deg)' },
          '30%': { transform: 'translate(9px, -5px) rotate(0.6deg)' },
          '45%': { transform: 'translate(-6px, -4px) rotate(-0.4deg)' },
          '65%': { transform: 'translate(6px, 4px) rotate(0.4deg)' },
          '85%': { transform: 'translate(-3px, 2px) rotate(0deg)' },
        },
        'impact-ring': {
          '0%': { transform: 'translate(-50%, -50%) scale(0.3)', opacity: '1' },
          '100%': { transform: 'translate(-50%, -50%) scale(2.4)', opacity: '0' },
        },
        'float-pop': {
          '0%': { transform: 'translate(-50%, 8px) scale(0.6)', opacity: '0' },
          '25%': { transform: 'translate(-50%, -12px) scale(1.15)', opacity: '1' },
          '80%': { transform: 'translate(-50%, -28px) scale(1)', opacity: '1' },
          '100%': { transform: 'translate(-50%, -42px) scale(0.9)', opacity: '0' },
        },
        'hand-breathe': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-4px)' },
        },
        'pulse-ring': {
          '0%, 100%': { transform: 'scale(0.96)', opacity: '0.55' },
          '50%': { transform: 'scale(1.06)', opacity: '1' },
        },
        'emote-pop': {
          '0%': { transform: 'scale(0.4) translateY(10px)', opacity: '0' },
          '25%': { transform: 'scale(1.12) translateY(-4px)', opacity: '1' },
          '80%': { transform: 'scale(1) translateY(-6px)', opacity: '1' },
          '100%': { transform: 'scale(0.85) translateY(-16px)', opacity: '0' },
        },
      },
      animation: {
        'table-shake': 'table-shake 0.32s ease-out',
        'table-shake-hard': 'table-shake-hard 0.48s ease-out',
        'impact-ring': 'impact-ring 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'float-pop': 'float-pop 0.95s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'hand-breathe': 'hand-breathe 2.6s ease-in-out infinite',
        'pulse-ring': 'pulse-ring 1.4s ease-in-out infinite',
        'emote-pop': 'emote-pop 2.1s ease-out forwards',
      },
    },
  },
  plugins: [],
};
