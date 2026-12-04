import { motion } from 'framer-motion';
import type { MemberId } from '@/domain/types';

export function DockyMascot({ size = 84 }: { size?: number }) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      animate={{ y: [0, -6, 0] }}
      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      className="select-none drop-shadow-md"
    >
      {/* Orbit molecule ring */}
      <motion.ellipse
        cx="60"
        cy="62"
        rx="50"
        ry="19"
        stroke="#FDE68A"
        strokeWidth="2.5"
        strokeDasharray="6 6"
        transform="rotate(-18 60 62)"
        animate={{ rotate: [-18, -8, -18] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      />
      {/* Floating golden atom */}
      <motion.circle
        cx="102"
        cy="42"
        r="6.5"
        fill="#FBBF24"
        stroke="#FFFFFF"
        strokeWidth="2"
        animate={{ scale: [1, 1.25, 1] }}
        transition={{ duration: 2, repeat: Infinity }}
      />
      {/* Floating pink atom */}
      <motion.circle
        cx="18"
        cy="76"
        r="5.5"
        fill="#F472B6"
        stroke="#FFFFFF"
        strokeWidth="2"
        animate={{ scale: [1, 1.2, 1] }}
        transition={{ duration: 2.4, repeat: Infinity, delay: 0.4 }}
      />

      {/* Little feet */}
      <ellipse cx="46" cy="99" rx="9" ry="5" fill="#0F766E" />
      <ellipse cx="74" cy="99" rx="9" ry="5" fill="#0F766E" />

      {/* Waving arms */}
      <motion.path
        d="M28 65 C18 58, 16 48, 22 44"
        stroke="#2DD4BF"
        strokeWidth="8"
        strokeLinecap="round"
        animate={{ rotate: [0, 10, 0] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.path
        d="M92 65 C102 58, 104 48, 98 44"
        stroke="#2DD4BF"
        strokeWidth="8"
        strokeLinecap="round"
        animate={{ rotate: [0, -12, 0] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Cute chubby body */}
      <circle cx="60" cy="63" r="34" fill="url(#dockyGrad)" stroke="#FFFFFF" strokeWidth="3" />

      {/* Antenna */}
      <path d="M60 29 L60 18" stroke="#14B8A6" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="60" cy="15" r="5.5" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="2" />

      {/* Lab goggles */}
      <rect x="33" y="45" width="23" height="17" rx="8.5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="3" />
      <rect x="64" y="45" width="23" height="17" rx="8.5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="3" />
      <path d="M56 53 L64 53" stroke="#0284C7" strokeWidth="3" />

      {/* Blinking eyes */}
      <motion.g
        animate={{ scaleY: [1, 1, 0.15, 1, 1] }}
        transition={{ duration: 4, repeat: Infinity, times: [0, 0.45, 0.48, 0.52, 1] }}
        style={{ transformOrigin: '60px 53px' }}
      >
        <circle cx="44.5" cy="53.5" r="4" fill="#0F172A" />
        <circle cx="46" cy="52" r="1.4" fill="#FFFFFF" />
        <circle cx="75.5" cy="53.5" r="4" fill="#0F172A" />
        <circle cx="77" cy="52" r="1.4" fill="#FFFFFF" />
      </motion.g>

      {/* Rosy cheeks & big happy smile */}
      <ellipse cx="38" cy="68" rx="5.5" ry="3.2" fill="#FB7185" opacity="0.65" />
      <ellipse cx="82" cy="68" rx="5.5" ry="3.2" fill="#FB7185" opacity="0.65" />
      <path
        d="M50 70 Q60 79 70 70"
        stroke="#0F172A"
        strokeWidth="3.2"
        strokeLinecap="round"
        fill="none"
      />

      <defs>
        <linearGradient id="dockyGrad" x1="28" y1="30" x2="92" y2="96" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5EEAD4" />
          <stop offset="1" stopColor="#0D9488" />
        </linearGradient>
      </defs>
    </motion.svg>
  );
}

export function MemberMascot({
  memberId,
  size = 56,
}: {
  memberId: MemberId;
  size?: number;
}) {
  if (memberId === 'a1') {
    // Proti: Cute Sky-Blue Protein Buddy
    return (
      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        fill="none"
        whileHover={{ scale: 1.12, rotate: -4 }}
        transition={{ type: 'spring', stiffness: 320 }}
        className="select-none shrink-0"
      >
        <circle cx="40" cy="40" r="36" fill="#E0F2FE" stroke="#7DD3FC" strokeWidth="2.5" />
        {/* Cute protein ribbon ears */}
        <circle cx="22" cy="24" r="9" fill="#38BDF8" />
        <circle cx="58" cy="24" r="9" fill="#38BDF8" />
        <circle cx="40" cy="44" r="22" fill="#0EA5E9" />
        {/* Face */}
        <circle cx="33" cy="42" r="3" fill="#0F172A" />
        <circle cx="34" cy="40.8" r="1" fill="#FFFFFF" />
        <circle cx="47" cy="42" r="3" fill="#0F172A" />
        <circle cx="48" cy="40.8" r="1" fill="#FFFFFF" />
        <ellipse cx="27" cy="48" rx="4" ry="2.2" fill="#FDA4AF" />
        <ellipse cx="53" cy="48" rx="4" ry="2.2" fill="#FDA4AF" />
        <path d="M35 50 Q40 55 45 50" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        {/* Tiny star badge */}
        <circle cx="62" cy="58" r="8" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="2" />
        <text x="62" y="61" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#78350F">
          1D
        </text>
      </motion.svg>
    );
  }

  if (memberId === 'a2') {
    // Ligi: Cute Lavender-Pink Benzene Ligand Buddy
    return (
      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        fill="none"
        whileHover={{ scale: 1.12, rotate: 4 }}
        transition={{ type: 'spring', stiffness: 320 }}
        className="select-none shrink-0"
      >
        <circle cx="40" cy="40" r="36" fill="#F3E8FF" stroke="#D8B4FE" strokeWidth="2.5" />
        {/* Hexagon ligand body */}
        <polygon
          points="40,14 62,27 62,53 40,66 18,53 18,27"
          fill="url(#ligiGrad)"
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
        {/* Cute glasses */}
        <circle cx="32" cy="39" r="6.5" fill="#FFFFFF" fillOpacity="0.85" stroke="#581C87" strokeWidth="2" />
        <circle cx="48" cy="39" r="6.5" fill="#FFFFFF" fillOpacity="0.85" stroke="#581C87" strokeWidth="2" />
        <path d="M38.5 39 L41.5 39" stroke="#581C87" strokeWidth="2" />
        <circle cx="32" cy="39" r="2.5" fill="#1E1B4B" />
        <circle cx="48" cy="39" r="2.5" fill="#1E1B4B" />
        <ellipse cx="26" cy="47" rx="3.8" ry="2" fill="#F472B6" />
        <ellipse cx="54" cy="47" rx="3.8" ry="2" fill="#F472B6" />
        <path d="M35 49 Q40 54 45 49" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        <defs>
          <linearGradient id="ligiGrad" x1="18" y1="14" x2="62" y2="66" gradientUnits="userSpaceOnUse">
            <stop stopColor="#A855F7" />
            <stop offset="1" stopColor="#EC4899" />
          </linearGradient>
        </defs>
      </motion.svg>
    );
  }

  // Analisa: Cute Mint-Sunny Star QC Buddy
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      whileHover={{ scale: 1.12, rotate: -4 }}
      transition={{ type: 'spring', stiffness: 320 }}
      className="select-none shrink-0"
    >
      <circle cx="40" cy="40" r="36" fill="#D1FAE5" stroke="#6EE7B7" strokeWidth="2.5" />
      <rect x="19" y="20" width="42" height="42" rx="18" fill="url(#analisaGrad)" stroke="#FFFFFF" strokeWidth="2.5" />
      {/* Little sprout on top */}
      <path d="M40 20 Q40 12 46 11" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="47" cy="11" rx="4" ry="2.3" fill="#34D399" />
      {/* Eyes */}
      <circle cx="33" cy="39" r="3" fill="#0F172A" />
      <circle cx="34" cy="37.8" r="1" fill="#FFFFFF" />
      <circle cx="47" cy="39" r="3" fill="#0F172A" />
      <circle cx="48" cy="37.8" r="1" fill="#FFFFFF" />
      <ellipse cx="27" cy="45" rx="3.8" ry="2.2" fill="#FDA4AF" />
      <ellipse cx="53" cy="45" rx="3.8" ry="2.2" fill="#FDA4AF" />
      <path d="M35 47 Q40 52 45 47" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
      {/* Tiny sunny checkmark */}
      <circle cx="61" cy="58" r="8" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="2" />
      <path d="M57.5 58 L60 60.5 L64.5 55.5" stroke="#78350F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <defs>
        <linearGradient id="analisaGrad" x1="19" y1="20" x2="61" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34D399" />
          <stop offset="1" stopColor="#0D9488" />
        </linearGradient>
      </defs>
    </motion.svg>
  );
}

export function SparkleStars() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute right-8 top-4 h-3 w-3 rounded-full bg-amber-300/80"
        animate={{ scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 2.5, repeat: Infinity }}
      />
      <motion.div
        className="absolute right-28 bottom-4 h-2.5 w-2.5 rounded-full bg-pink-300/80"
        animate={{ scale: [1, 1.4, 1], opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 3, repeat: Infinity, delay: 0.6 }}
      />
      <motion.div
        className="absolute left-1/3 top-3 h-2 w-2 rounded-full bg-sky-200/80"
        animate={{ y: [0, -6, 0], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 2.8, repeat: Infinity, delay: 0.3 }}
      />
    </div>
  );
}
