import type { ReactNode } from 'react';
import type { CartoonMotif } from '../utils/cartoonCard';

export function CuteFace({
  cx = 120,
  cy = 126,
  scale = 1,
}: {
  cx?: number;
  cy?: number;
  scale?: number;
}) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      <ellipse cx="-24" cy="10" rx="9" ry="5.5" fill="#FB7185" opacity="0.65" />
      <ellipse cx="24" cy="10" rx="9" ry="5.5" fill="#FB7185" opacity="0.65" />
      <circle cx="-16" cy="-4" r="9.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="3.5" />
      <circle cx="16" cy="-4" r="9.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="3.5" />
      <circle cx="-14" cy="-3" r="4.8" fill="#0F172A" />
      <circle cx="18" cy="-3" r="4.8" fill="#0F172A" />
      <circle cx="-12.2" cy="-5.2" r="2" fill="#FFFFFF" />
      <circle cx="19.8" cy="-5.2" r="2" fill="#FFFFFF" />
      <path
        d="M -11 10 Q 0 21 11 10"
        fill="none"
        stroke="#0F172A"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
    </g>
  );
}

export function renderMotifArt(
  motif: CartoonMotif,
  showEyes: boolean,
  stroke = '#0F172A',
): ReactNode {
  switch (motif) {
    case 'mug':
      return (
        <g>
          <path d="M98 62 C92 50, 108 42, 102 30" fill="none" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
          <path d="M126 58 C120 46, 136 38, 130 26" fill="none" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
          <path d="M168 106 C204 106, 204 156, 166 156" fill="none" stroke={stroke} strokeWidth="18" strokeLinecap="round" />
          <path d="M168 106 C198 106, 198 156, 166 156" fill="none" stroke="#38BDF8" strokeWidth="10" strokeLinecap="round" />
          <rect x="64" y="76" width="108" height="106" rx="26" fill="#FFFFFF" stroke={stroke} strokeWidth="7" />
          <rect x="64" y="76" width="108" height="32" rx="16" fill="#38BDF8" stroke={stroke} strokeWidth="7" />
          <ellipse cx="118" cy="84" rx="44" ry="11" fill="#78350F" stroke={stroke} strokeWidth="5" />
          <rect x="78" y="114" width="11" height="46" rx="5.5" fill="#E0F2FE" />
          {showEyes && <CuteFace cx={118} cy={136} scale={0.95} />}
        </g>
      );
    case 'bottle':
      return (
        <g>
          <rect x="100" y="34" width="40" height="24" rx="8" fill="#EF4444" stroke={stroke} strokeWidth="7" />
          <path d="M96 58 L144 58 L156 88 L156 182 A22 22 0 0 1 134 204 L106 204 A22 22 0 0 1 84 182 L84 88 Z" fill="#38BDF8" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <rect x="84" y="116" width="72" height="48" fill="#FFFFFF" stroke={stroke} strokeWidth="6" />
          <rect x="96" y="72" width="10" height="32" rx="5" fill="#E0F2FE" />
          {showEyes && <CuteFace cx={120} cy={139} scale={0.85} />}
        </g>
      );
    case 'book':
      return (
        <g>
          <rect x="62" y="48" width="116" height="146" rx="16" fill="#3B82F6" stroke={stroke} strokeWidth="7" />
          <rect x="76" y="48" width="102" height="146" rx="14" fill="#60A5FA" stroke={stroke} strokeWidth="7" />
          <rect x="82" y="168" width="90" height="18" rx="8" fill="#FEF3C7" stroke={stroke} strokeWidth="5" />
          <rect x="96" y="68" width="56" height="16" rx="8" fill="#FDE047" stroke={stroke} strokeWidth="4" />
          <path d="M148 48 L148 92 L158 82 L168 92 L168 48 Z" fill="#F43F5E" stroke={stroke} strokeWidth="4" strokeLinejoin="round" />
          {showEyes && <CuteFace cx={128} cy={126} scale={0.9} />}
        </g>
      );
    case 'laptop':
      return (
        <g>
          <rect x="44" y="62" width="152" height="102" rx="16" fill="#1E293B" stroke={stroke} strokeWidth="7" />
          <rect x="56" y="74" width="128" height="78" rx="8" fill="#38BDF8" stroke={stroke} strokeWidth="5" />
          <path d="M28 166 L212 166 L198 188 L42 188 Z" fill="#CBD5E1" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <rect x="100" y="172" width="40" height="6" rx="3" fill="#64748B" />
          {showEyes && <CuteFace cx={120} cy={112} scale={0.98} />}
        </g>
      );
    case 'phone':
      return (
        <g>
          <rect x="74" y="34" width="92" height="172" rx="22" fill="#1E293B" stroke={stroke} strokeWidth="7" />
          <rect x="84" y="54" width="72" height="132" rx="10" fill="#38BDF8" stroke={stroke} strokeWidth="4" />
          <rect x="106" y="42" width="28" height="6" rx="3" fill="#64748B" />
          <circle cx="120" cy="195" r="5" fill="#94A3B8" />
          {showEyes && <CuteFace cx={120} cy={118} scale={0.86} />}
        </g>
      );
    case 'pen':
      return (
        <g transform="rotate(-32 120 120)">
          <rect x="98" y="46" width="44" height="122" rx="10" fill="#FACC15" stroke={stroke} strokeWidth="7" />
          <rect x="98" y="40" width="44" height="24" rx="8" fill="#FB7185" stroke={stroke} strokeWidth="7" />
          <polygon points="98,168 142,168 120,206" fill="#FDE68A" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <polygon points="112,190 128,190 120,206" fill={stroke} />
          <rect x="108" y="68" width="8" height="90" rx="4" fill="#FEF08A" />
          {showEyes && <CuteFace cx={120} cy={112} scale={0.68} />}
        </g>
      );
    case 'mouse':
      return (
        <g>
          <path d="M120 48 C120 26, 152 24, 158 40" fill="none" stroke={stroke} strokeWidth="7" strokeLinecap="round" />
          <rect x="68" y="48" width="104" height="148" rx="52" fill="#F8FAFC" stroke={stroke} strokeWidth="7" />
          <path d="M68 106 Q120 116 172 106" fill="none" stroke={stroke} strokeWidth="6" />
          <line x1="120" y1="48" x2="120" y2="108" stroke={stroke} strokeWidth="6" />
          <rect x="111" y="66" width="18" height="30" rx="9" fill="#38BDF8" stroke={stroke} strokeWidth="5" />
          {showEyes && <CuteFace cx={120} cy={148} scale={0.92} />}
        </g>
      );
    case 'keyboard':
      return (
        <g>
          <path d="M120 72 C120 50, 146 40, 156 54" fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round" />
          <rect x="26" y="72" width="188" height="106" rx="20" fill="#E2E8F0" stroke={stroke} strokeWidth="7" />
          <rect x="42" y="88" width="22" height="20" rx="5" fill="#FFFFFF" stroke={stroke} strokeWidth="4" />
          <rect x="70" y="88" width="22" height="20" rx="5" fill="#FFFFFF" stroke={stroke} strokeWidth="4" />
          <rect x="98" y="88" width="22" height="20" rx="5" fill="#FFFFFF" stroke={stroke} strokeWidth="4" />
          <rect x="126" y="88" width="22" height="20" rx="5" fill="#FFFFFF" stroke={stroke} strokeWidth="4" />
          <rect x="154" y="88" width="44" height="20" rx="5" fill="#38BDF8" stroke={stroke} strokeWidth="4" />
          <rect x="42" y="116" width="32" height="20" rx="5" fill="#FFFFFF" stroke={stroke} strokeWidth="4" />
          <rect x="80" y="116" width="22" height="20" rx="5" fill="#FFFFFF" stroke={stroke} strokeWidth="4" />
          <rect x="108" y="116" width="22" height="20" rx="5" fill="#FFFFFF" stroke={stroke} strokeWidth="4" />
          <rect x="136" y="116" width="22" height="20" rx="5" fill="#FFFFFF" stroke={stroke} strokeWidth="4" />
          <rect x="164" y="116" width="34" height="20" rx="5" fill="#FACC15" stroke={stroke} strokeWidth="4" />
          <rect x="66" y="144" width="108" height="18" rx="6" fill="#FFFFFF" stroke={stroke} strokeWidth="4" />
          {showEyes && <CuteFace cx={120} cy={126} scale={0.78} />}
        </g>
      );
    case 'lamp':
      return (
        <g>
          <rect x="82" y="182" width="76" height="20" rx="10" fill="#334155" stroke={stroke} strokeWidth="7" />
          <rect x="112" y="114" width="16" height="70" fill="#94A3B8" stroke={stroke} strokeWidth="6" />
          <polygon points="64,122 176,122 152,50 88,50" fill="#FACC15" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <ellipse cx="120" cy="122" rx="56" ry="9" fill="#FEF08A" stroke={stroke} strokeWidth="5" />
          {showEyes && <CuteFace cx={120} cy={88} scale={0.8} />}
        </g>
      );
    case 'plant':
      return (
        <g>
          <path d="M120 126 C92 98, 70 84, 78 52 C108 58, 120 84, 120 126 Z" fill="#22C55E" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <path d="M120 122 C148 94, 174 82, 166 50 C136 56, 120 82, 120 122 Z" fill="#4ADE80" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <path d="M120 116 C106 82, 108 52, 120 34 C132 52, 134 82, 120 116 Z" fill="#16A34A" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <polygon points="74,126 166,126 154,200 86,200" fill="#FB923C" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <rect x="66" y="116" width="108" height="22" rx="8" fill="#F97316" stroke={stroke} strokeWidth="7" />
          {showEyes && <CuteFace cx={120} cy={166} scale={0.82} />}
        </g>
      );
    case 'apple':
      return (
        <g>
          <path d="M120 68 C122 46, 134 38, 142 36" fill="none" stroke="#78350F" strokeWidth="9" strokeLinecap="round" />
          <path d="M124 58 C142 38, 166 42, 160 66 C142 74, 128 66, 124 58 Z" fill="#22C55E" stroke={stroke} strokeWidth="6" strokeLinejoin="round" />
          <path d="M120 76 C84 54, 48 82, 54 134 C60 182, 92 204, 120 192 C148 204, 180 182, 186 134 C192 82, 156 54, 120 76 Z" fill="#EF4444" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <ellipse cx="82" cy="108" rx="9" ry="20" transform="rotate(-18 82 108)" fill="#FCA5A5" opacity="0.8" />
          {showEyes && <CuteFace cx={120} cy={136} scale={0.96} />}
        </g>
      );
    case 'banana':
      return (
        <g>
          <path d="M72 64 C94 128, 146 154, 192 146 C182 182, 122 206, 76 172 C42 146, 48 92, 72 64 Z" fill="#FACC15" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <path d="M64 60 L78 52 L84 68 L68 74 Z" fill="#78350F" stroke={stroke} strokeWidth="5" />
          {showEyes && <CuteFace cx={106} cy={142} scale={0.78} />}
        </g>
      );
    case 'orange':
      return (
        <g>
          <path d="M120 56 C138 36, 160 38, 156 60 C140 66, 126 62, 120 56 Z" fill="#22C55E" stroke={stroke} strokeWidth="6" />
          <circle cx="120" cy="128" r="68" fill="#F97316" stroke={stroke} strokeWidth="7" />
          <ellipse cx="90" cy="96" rx="12" ry="18" transform="rotate(24 90 96)" fill="#FED7AA" opacity="0.7" />
          {showEyes && <CuteFace cx={120} cy={132} scale={1} />}
        </g>
      );
    case 'bread':
      return (
        <g>
          <path d="M62 114 C38 112, 34 62, 76 54 C96 42, 144 42, 164 54 C206 62, 202 112, 178 114 L178 184 A18 18 0 0 1 160 202 L80 202 A18 18 0 0 1 62 184 Z" fill="#D97706" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <path d="M74 114 C56 112, 54 74, 86 68 C102 58, 138 58, 154 68 C186 74, 184 112, 166 114 L166 184 A8 8 0 0 1 158 192 L82 192 A8 8 0 0 1 74 184 Z" fill="#FEF3C7" stroke={stroke} strokeWidth="5" strokeLinejoin="round" />
          {showEyes && <CuteFace cx={120} cy={134} scale={0.95} />}
        </g>
      );
    case 'egg':
      return (
        <g>
          <path d="M120 34 C166 34, 190 102, 186 146 C182 188, 156 208, 120 208 C84 208, 58 188, 54 146 C50 102, 74 34, 120 34 Z" fill="#FFFBEB" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <ellipse cx="94" cy="92" rx="11" ry="22" transform="rotate(20 94 92)" fill="#FFFFFF" opacity="0.9" />
          {showEyes && <CuteFace cx={120} cy={136} scale={0.95} />}
        </g>
      );
    case 'headphones':
      return (
        <g>
          <path d="M58 134 C58 58, 182 58, 182 134" fill="none" stroke={stroke} strokeWidth="22" strokeLinecap="round" />
          <path d="M58 134 C58 64, 182 64, 182 134" fill="none" stroke="#8B5CF6" strokeWidth="12" strokeLinecap="round" />
          <rect x="40" y="118" width="38" height="68" rx="18" fill="#EC4899" stroke={stroke} strokeWidth="7" />
          <rect x="162" y="118" width="38" height="68" rx="18" fill="#EC4899" stroke={stroke} strokeWidth="7" />
          {showEyes && <CuteFace cx={120} cy={146} scale={0.84} />}
        </g>
      );
    case 'glasses':
      return (
        <g>
          <rect x="34" y="88" width="76" height="62" rx="22" fill="#38BDF8" stroke={stroke} strokeWidth="8" />
          <rect x="130" y="88" width="76" height="62" rx="22" fill="#38BDF8" stroke={stroke} strokeWidth="8" />
          <path d="M110 112 Q120 100 130 112" fill="none" stroke={stroke} strokeWidth="8" strokeLinecap="round" />
          <line x1="50" y1="104" x2="72" y2="128" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.75" />
          <line x1="146" y1="104" x2="168" y2="128" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.75" />
          {showEyes && (
            <g>
              <circle cx="72" cy="118" r="10" fill="#0F172A" />
              <circle cx="168" cy="118" r="10" fill="#0F172A" />
              <circle cx="76" cy="114" r="3.5" fill="#FFFFFF" />
              <circle cx="172" cy="114" r="3.5" fill="#FFFFFF" />
            </g>
          )}
        </g>
      );
    case 'watch':
      return (
        <g>
          <rect x="92" y="30" width="56" height="180" rx="16" fill="#0EA5E9" stroke={stroke} strokeWidth="7" />
          <circle cx="120" cy="120" r="56" fill="#FFFFFF" stroke={stroke} strokeWidth="8" />
          <line x1="120" y1="120" x2="120" y2="86" stroke={stroke} strokeWidth="7" strokeLinecap="round" />
          <line x1="120" y1="120" x2="148" y2="128" stroke="#EF4444" strokeWidth="6" strokeLinecap="round" />
          <circle cx="120" cy="120" r="7" fill={stroke} />
          {showEyes && <CuteFace cx={120} cy={140} scale={0.58} />}
        </g>
      );
    case 'bag':
      return (
        <g>
          <path d="M88 86 C88 46, 152 46, 152 86" fill="none" stroke={stroke} strokeWidth="14" strokeLinecap="round" />
          <path d="M88 86 C88 52, 152 52, 152 86" fill="none" stroke="#F43F5E" strokeWidth="6" strokeLinecap="round" />
          <rect x="58" y="84" width="124" height="114" rx="28" fill="#FB7185" stroke={stroke} strokeWidth="7" />
          <rect x="78" y="136" width="84" height="44" rx="14" fill="#FDA4AF" stroke={stroke} strokeWidth="6" />
          {showEyes && <CuteFace cx={120} cy={116} scale={0.86} />}
        </g>
      );
    case 'shoe':
      return (
        <g>
          <path d="M36 146 C36 106, 62 76, 86 78 L112 104 C128 118, 152 124, 186 126 C204 128, 212 142, 208 164 L36 164 Z" fill="#EF4444" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <rect x="30" y="156" width="182" height="26" rx="12" fill="#FFFFFF" stroke={stroke} strokeWidth="7" />
          <path d="M108 104 L126 122 M126 112 L142 126" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
          {showEyes && <CuteFace cx={92} cy={128} scale={0.68} />}
        </g>
      );
    case 'key':
      return (
        <g transform="rotate(-30 120 120)">
          <rect x="112" y="106" width="86" height="28" rx="10" fill="#FACC15" stroke={stroke} strokeWidth="7" />
          <rect x="158" y="132" width="16" height="28" rx="5" fill="#FACC15" stroke={stroke} strokeWidth="6" />
          <rect x="180" y="132" width="16" height="22" rx="5" fill="#FACC15" stroke={stroke} strokeWidth="6" />
          <circle cx="80" cy="120" r="46" fill="#FACC15" stroke={stroke} strokeWidth="7" />
          <circle cx="64" cy="120" r="14" fill="#FFFFFF" stroke={stroke} strokeWidth="6" />
          {showEyes && <CuteFace cx={90} cy={122} scale={0.58} />}
        </g>
      );
    case 'umbrella':
      return (
        <g>
          <path d="M120 112 L120 182 C120 202, 92 202, 92 184" fill="none" stroke={stroke} strokeWidth="10" strokeLinecap="round" />
          <path d="M120 40 L120 56" stroke={stroke} strokeWidth="8" strokeLinecap="round" />
          <path d="M36 122 C44 64, 80 44, 120 44 C160 44, 196 64, 204 122 Q182 106 160 122 Q140 106 120 122 Q100 106 80 122 Q58 106 36 122 Z" fill="#EC4899" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          {showEyes && <CuteFace cx={120} cy={88} scale={0.82} />}
        </g>
      );
    case 'wallet':
      return (
        <g>
          <rect x="40" y="66" width="160" height="118" rx="22" fill="#B45309" stroke={stroke} strokeWidth="7" />
          <rect x="64" y="48" width="112" height="24" rx="8" fill="#22C55E" stroke={stroke} strokeWidth="6" />
          <rect x="136" y="106" width="70" height="42" rx="14" fill="#D97706" stroke={stroke} strokeWidth="7" />
          <circle cx="158" cy="127" r="8" fill="#FACC15" stroke={stroke} strokeWidth="4" />
          {showEyes && <CuteFace cx={98} cy={126} scale={0.78} />}
        </g>
      );
    case 'camera':
      return (
        <g>
          <path d="M74 72 L90 50 L150 50 L166 72 Z" fill="#334155" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <rect x="38" y="72" width="164" height="114" rx="24" fill="#0EA5E9" stroke={stroke} strokeWidth="7" />
          <circle cx="120" cy="128" r="42" fill="#FFFFFF" stroke={stroke} strokeWidth="7" />
          <circle cx="120" cy="128" r="28" fill="#1E293B" />
          <circle cx="176" cy="96" r="8" fill="#FACC15" stroke={stroke} strokeWidth="4" />
          {showEyes ? <CuteFace cx={120} cy={128} scale={0.72} /> : <circle cx="130" cy="118" r="8" fill="#38BDF8" />}
        </g>
      );
    case 'cat':
      return (
        <g>
          <polygon points="62,92 78,36 112,74" fill="#FB923C" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <polygon points="178,92 162,36 128,74" fill="#FB923C" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <ellipse cx="120" cy="134" rx="68" ry="58" fill="#FDBA74" stroke={stroke} strokeWidth="7" />
          <line x1="42" y1="130" x2="72" y2="136" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
          <line x1="42" y1="148" x2="72" y2="146" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
          <line x1="198" y1="130" x2="168" y2="136" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
          <line x1="198" y1="148" x2="168" y2="146" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
          <CuteFace cx={120} cy={134} scale={1} />
        </g>
      );
    case 'dog':
      return (
        <g>
          <ellipse cx="56" cy="126" rx="22" ry="44" transform="rotate(14 56 126)" fill="#92400E" stroke={stroke} strokeWidth="7" />
          <ellipse cx="184" cy="126" rx="22" ry="44" transform="rotate(-14 184 126)" fill="#92400E" stroke={stroke} strokeWidth="7" />
          <circle cx="120" cy="128" r="64" fill="#D97706" stroke={stroke} strokeWidth="7" />
          <ellipse cx="120" cy="152" rx="34" ry="24" fill="#FEF3C7" stroke={stroke} strokeWidth="5" />
          <CuteFace cx={120} cy={126} scale={0.95} />
        </g>
      );
    case 'bird':
      return (
        <g>
          <ellipse cx="120" cy="128" rx="64" ry="54" fill="#38BDF8" stroke={stroke} strokeWidth="7" />
          <path d="M58 124 C44 102, 72 90, 92 114" fill="#0EA5E9" stroke={stroke} strokeWidth="6" strokeLinejoin="round" />
          <path d="M180 120 L212 132 L180 144 Z" fill="#FACC15" stroke={stroke} strokeWidth="6" strokeLinejoin="round" />
          <ellipse cx="122" cy="154" rx="36" ry="22" fill="#E0F2FE" />
          <line x1="102" y1="180" x2="96" y2="202" stroke="#F97316" strokeWidth="8" strokeLinecap="round" />
          <line x1="138" y1="180" x2="144" y2="202" stroke="#F97316" strokeWidth="8" strokeLinecap="round" />
          {showEyes && <CuteFace cx={124} cy={116} scale={0.92} />}
        </g>
      );
    case 'fish':
      return (
        <g>
          <polygon points="166,120 214,82 214,158" fill="#FB923C" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <ellipse cx="110" cy="120" rx="70" ry="48" fill="#F97316" stroke={stroke} strokeWidth="7" />
          <path d="M108 72 C122 44, 146 46, 146 76" fill="#FACC15" stroke={stroke} strokeWidth="6" strokeLinejoin="round" />
          <path d="M126 78 C118 112, 118 130, 126 164" fill="none" stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round" />
          {showEyes && <CuteFace cx={88} cy={118} scale={0.8} />}
        </g>
      );
    case 'car':
      return (
        <g>
          <path d="M56 116 L78 66 Q86 54 106 54 L148 54 Q166 54 174 66 L192 116 Z" fill="#EF4444" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <path d="M72 110 L88 74 L162 74 L178 110 Z" fill="#BAE6FD" stroke={stroke} strokeWidth="6" strokeLinejoin="round" />
          <rect x="26" y="110" width="188" height="58" rx="20" fill="#EF4444" stroke={stroke} strokeWidth="7" />
          <circle cx="72" cy="168" r="24" fill="#1E293B" stroke={stroke} strokeWidth="6" />
          <circle cx="72" cy="168" r="10" fill="#CBD5E1" />
          <circle cx="168" cy="168" r="24" fill="#1E293B" stroke={stroke} strokeWidth="6" />
          <circle cx="168" cy="168" r="10" fill="#CBD5E1" />
          {showEyes && <CuteFace cx={120} cy={132} scale={0.78} />}
        </g>
      );
    case 'bicycle':
      return (
        <g>
          <circle cx="62" cy="156" r="36" fill="#FFFFFF" stroke={stroke} strokeWidth="8" />
          <circle cx="178" cy="156" r="36" fill="#FFFFFF" stroke={stroke} strokeWidth="8" />
          <path d="M62 156 L108 100 L160 100 L178 156 M108 100 L122 156 L62 156 M160 100 L150 74 L170 74" fill="none" stroke="#3B82F6" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="88" y="88" width="32" height="10" rx="5" fill="#1E293B" />
          <circle cx="122" cy="156" r="10" fill="#FACC15" stroke={stroke} strokeWidth="4" />
          {showEyes && <CuteFace cx={120} cy={112} scale={0.62} />}
        </g>
      );
    case 'bowl':
      return (
        <g>
          <path d="M36 108 L204 108 C204 170, 168 196, 120 196 C72 196, 36 170, 36 108 Z" fill="#38BDF8" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <ellipse cx="120" cy="108" rx="84" ry="18" fill="#FEF3C7" stroke={stroke} strokeWidth="7" />
          <rect x="92" y="188" width="56" height="14" rx="7" fill="#0284C7" stroke={stroke} strokeWidth="5" />
          {showEyes && <CuteFace cx={120} cy={150} scale={0.88} />}
        </g>
      );
    case 'spoon':
      return (
        <g transform="rotate(34 120 120)">
          <rect x="108" y="114" width="24" height="94" rx="12" fill="#CBD5E1" stroke={stroke} strokeWidth="7" />
          <ellipse cx="120" cy="82" rx="38" ry="50" fill="#E2E8F0" stroke={stroke} strokeWidth="7" />
          <ellipse cx="110" cy="70" rx="10" ry="20" fill="#FFFFFF" opacity="0.85" />
          {showEyes && <CuteFace cx={120} cy={86} scale={0.72} />}
        </g>
      );
    case 'chair':
      return (
        <g>
          <rect x="76" y="42" width="88" height="72" rx="18" fill="#F97316" stroke={stroke} strokeWidth="7" />
          <rect x="64" y="114" width="112" height="24" rx="10" fill="#FB923C" stroke={stroke} strokeWidth="7" />
          <line x1="80" y1="138" x2="72" y2="200" stroke={stroke} strokeWidth="10" strokeLinecap="round" />
          <line x1="160" y1="138" x2="168" y2="200" stroke={stroke} strokeWidth="10" strokeLinecap="round" />
          {showEyes && <CuteFace cx={120} cy={80} scale={0.8} />}
        </g>
      );
    case 'desk':
      return (
        <g>
          <line x1="56" y1="118" x2="46" y2="196" stroke={stroke} strokeWidth="12" strokeLinecap="round" />
          <line x1="184" y1="118" x2="194" y2="196" stroke={stroke} strokeWidth="12" strokeLinecap="round" />
          <rect x="36" y="92" width="168" height="32" rx="12" fill="#D97706" stroke={stroke} strokeWidth="7" />
          <rect x="64" y="124" width="112" height="32" rx="8" fill="#F59E0B" stroke={stroke} strokeWidth="6" />
          <circle cx="120" cy="140" r="5" fill={stroke} />
          {showEyes && <CuteFace cx={120} cy={70} scale={0.78} />}
        </g>
      );
    case 'pizza':
      return (
        <g>
          <path d="M120 40 L194 184 Q120 208 46 184 Z" fill="#FACC15" stroke={stroke} strokeWidth="7" strokeLinejoin="round" />
          <path d="M46 178 Q120 204 194 178 L188 198 Q120 220 52 198 Z" fill="#D97706" stroke={stroke} strokeWidth="6" />
          <circle cx="118" cy="100" r="11" fill="#EF4444" stroke={stroke} strokeWidth="4" />
          <circle cx="96" cy="152" r="12" fill="#EF4444" stroke={stroke} strokeWidth="4" />
          <circle cx="146" cy="150" r="11" fill="#EF4444" stroke={stroke} strokeWidth="4" />
          {showEyes && <CuteFace cx={120} cy={136} scale={0.76} />}
        </g>
      );
    case 'cake':
      return (
        <g>
          <rect x="112" y="42" width="16" height="34" rx="6" fill="#38BDF8" stroke={stroke} strokeWidth="5" />
          <ellipse cx="120" cy="34" rx="8" ry="12" fill="#FACC15" stroke={stroke} strokeWidth="4" />
          <rect x="52" y="114" width="136" height="80" rx="18" fill="#FDE68A" stroke={stroke} strokeWidth="7" />
          <path d="M52 114 Q70 144 92 120 Q114 146 138 122 Q162 146 188 118 L188 106 A22 22 0 0 0 166 84 L74 84 A22 22 0 0 0 52 106 Z" fill="#F472B6" stroke={stroke} strokeWidth="7" />
          {showEyes && <CuteFace cx={120} cy={160} scale={0.85} />}
        </g>
      );
    case 'star':
      return (
        <g>
          <polygon
            points="120,28 148,88 214,96 164,142 178,206 120,174 62,206 76,142 26,96 92,88"
            fill="#FACC15"
            stroke={stroke}
            strokeWidth="7"
            strokeLinejoin="round"
          />
          {showEyes && <CuteFace cx={120} cy={128} scale={0.88} />}
        </g>
      );
    case 'heart':
      return (
        <g>
          <path
            d="M120 198 C64 160, 32 126, 36 86 C40 48, 86 38, 120 74 C154 38, 200 48, 204 86 C208 126, 176 160, 120 198 Z"
            fill="#F43F5E"
            stroke={stroke}
            strokeWidth="7"
            strokeLinejoin="round"
          />
          {showEyes && <CuteFace cx={120} cy={118} scale={0.95} />}
        </g>
      );
    default:
      return null;
  }
}

export function hasBuiltInMotifArt(motif: CartoonMotif): boolean {
  return motif !== 'photo-pop' && renderMotifArt(motif, false, '#0F172A') !== null;
}
