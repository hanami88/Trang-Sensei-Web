import { useState } from 'react';

/**
 * Để thay minh họa SVG bằng ảnh PNG thật trong thư mục /public/images/:
 * 1. Đặt các file trang-sensei.png, maneki-neko.png, daruma.png vào /public/images/
 * 2. Đổi USE_PNG_IMAGES = true bên dưới.
 * Nếu ảnh chưa có hoặc lỗi tải, component sẽ tự động quay về SVG vẽ tay.
 */
const USE_PNG_IMAGES = false;

const DEFAULT_PNG_PATHS = {
  sensei: '/images/trang-sensei.png',
  maneki: '/images/maneki-neko.png',
  daruma: '/images/daruma.png',
};

function SenseiSvg({ className = 'w-28 h-28' }) {
  return (
    <svg
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Cô giáo Trang Sensei"
    >
      {/* Warm paper circle backdrop */}
      <circle cx="80" cy="84" r="68" fill="#F2EDE2" />
      <circle cx="32" cy="40" r="6" fill="#F4C7B8" opacity="0.7" />
      <circle cx="132" cy="46" r="4.5" fill="#C7DEC9" opacity="0.9" />

      {/* Hair bun */}
      <circle cx="80" cy="30" r="14" fill="#4A3B32" stroke="#362B25" strokeWidth="2.5" />
      <path d="M68 32 C74 26, 86 26, 92 32" stroke="#E07A5F" strokeWidth="4" strokeLinecap="round" />

      {/* Back hair */}
      <path
        d="M44 76 C44 46, 116 46, 116 76 L118 106 C118 112, 108 114, 104 108 L56 108 C52 114, 42 112, 42 106 Z"
        fill="#4A3B32"
        stroke="#362B25"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Body / Matcha cardigan */}
      <path
        d="M42 146 C44 118, 60 108, 80 108 C100 108, 116 118, 118 146 Z"
        fill="#4A7C59"
        stroke="#362B25"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Cream shirt collar */}
      <path
        d="M66 109 L80 128 L94 109 Z"
        fill="#FAF7F2"
        stroke="#362B25"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Neck */}
      <rect x="73" y="98" width="14" height="14" rx="5" fill="#FCE2CC" stroke="#362B25" strokeWidth="2.2" />

      {/* Face */}
      <ellipse cx="80" cy="74" rx="28" ry="27" fill="#FCE2CC" stroke="#362B25" strokeWidth="2.5" />

      {/* Bangs */}
      <path
        d="M52 68 C54 45, 106 45, 108 68 C101 60, 92 58, 84 62 C78 56, 65 57, 52 68 Z"
        fill="#4A3B32"
        stroke="#362B25"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />

      {/* Round Glasses */}
      <circle cx="68" cy="75" r="8.5" fill="#FFFFFF" fillOpacity="0.45" stroke="#5A463A" strokeWidth="2.2" />
      <circle cx="92" cy="75" r="8.5" fill="#FFFFFF" fillOpacity="0.45" stroke="#5A463A" strokeWidth="2.2" />
      <line x1="76.5" y1="75" x2="83.5" y2="75" stroke="#5A463A" strokeWidth="2.2" />

      {/* Eyes */}
      <circle cx="68" cy="75" r="2.6" fill="#362B25" />
      <circle cx="92" cy="75" r="2.6" fill="#362B25" />

      {/* Warm rosy cheeks */}
      <ellipse cx="59" cy="84" rx="5" ry="3" fill="#F2A490" opacity="0.7" />
      <ellipse cx="101" cy="84" rx="5" ry="3" fill="#F2A490" opacity="0.7" />

      {/* Smile */}
      <path d="M72 86 C76 92, 84 92, 88 86" stroke="#362B25" strokeWidth="2.4" strokeLinecap="round" fill="none" />

      {/* Notebook in hand */}
      <g transform="translate(98, 108) rotate(-10)">
        <rect x="0" y="0" width="30" height="34" rx="4" fill="#FFFDF9" stroke="#362B25" strokeWidth="2.2" />
        <rect x="0" y="0" width="7" height="34" rx="2" fill="#E07A5F" stroke="#362B25" strokeWidth="2" />
        <line x1="12" y1="10" x2="25" y2="10" stroke="#9EA6A1" strokeWidth="2" strokeLinecap="round" />
        <line x1="12" y1="17" x2="23" y2="17" stroke="#9EA6A1" strokeWidth="2" strokeLinecap="round" />
        <line x1="12" y1="24" x2="20" y2="24" stroke="#9EA6A1" strokeWidth="2" strokeLinecap="round" />
      </g>
      {/* Hand */}
      <circle cx="102" cy="126" r="6.5" fill="#FCE2CC" stroke="#362B25" strokeWidth="2.2" />
    </svg>
  );
}

function ManekiNekoSvg({ className = 'w-24 h-24' }) {
  return (
    <svg
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Mèo Maneki-neko may mắn"
    >
      <circle cx="80" cy="84" r="66" fill="#EDF4EE" />

      {/* Ears */}
      <path d="M46 60 L38 30 L64 46 Z" fill="#FFFDF9" stroke="#362B25" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M48 54 L44 38 L58 47 Z" fill="#F4B3A4" />
      <path d="M114 60 L122 30 L96 46 Z" fill="#FFFDF9" stroke="#362B25" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M112 54 L116 38 L102 47 Z" fill="#F4B3A4" />

      {/* Body */}
      <path
        d="M44 138 C42 104, 52 88, 80 88 C108 88, 118 104, 116 138 C116 144, 44 144, 44 138 Z"
        fill="#FFFDF9"
        stroke="#362B25"
        strokeWidth="2.6"
      />

      {/* Raised left paw (beckoning!) */}
      <path
        d="M110 98 C126 88, 134 68, 128 56 C122 48, 110 54, 108 68 C106 78, 102 86, 98 92"
        fill="#FFFDF9"
        stroke="#362B25"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Head */}
      <ellipse cx="80" cy="70" rx="36" ry="30" fill="#FFFDF9" stroke="#362B25" strokeWidth="2.6" />

      {/* Calico spots */}
      <path d="M52 49 C60 44, 68 46, 67 54 C60 58, 52 55, 52 49 Z" fill="#E07A5F" opacity="0.85" />
      <circle cx="105" cy="54" r="6" fill="#4A3B32" opacity="0.75" />

      {/* Happy curved eyes */}
      <path d="M61 68 C64 62, 70 62, 73 68" stroke="#362B25" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M87 68 C90 62, 96 62, 99 68" stroke="#362B25" strokeWidth="2.6" strokeLinecap="round" />

      {/* Nose & Mouth */}
      <ellipse cx="80" cy="75" rx="3.2" ry="2.2" fill="#E07A5F" />
      <path d="M74 80 C77 84, 80 81, 80 78 C80 81, 83 84, 86 80" stroke="#362B25" strokeWidth="2.2" strokeLinecap="round" />

      {/* Rosy cheeks */}
      <ellipse cx="56" cy="76" rx="5.5" ry="3.2" fill="#F4B3A4" opacity="0.8" />
      <ellipse cx="104" cy="76" rx="5.5" ry="3.2" fill="#F4B3A4" opacity="0.8" />

      {/* Whiskers */}
      <line x1="40" y1="71" x2="52" y2="73" stroke="#362B25" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="40" y1="78" x2="52" y2="78" stroke="#362B25" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="120" y1="71" x2="108" y2="73" stroke="#362B25" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="120" y1="78" x2="108" y2="78" stroke="#362B25" strokeWidth="1.8" strokeLinecap="round" />

      {/* Red collar & gold bell */}
      <path d="M52 94 Q80 104 108 94" stroke="#E07A5F" strokeWidth="6" strokeLinecap="round" />
      <circle cx="80" cy="103" r="6.5" fill="#F2C94C" stroke="#362B25" strokeWidth="2" />
      <line x1="76" y1="104" x2="84" y2="104" stroke="#362B25" strokeWidth="1.5" />

      {/* Golden Koban coin */}
      <ellipse cx="66" cy="124" rx="13" ry="17" fill="#F4D06F" stroke="#362B25" strokeWidth="2.2" />
      <text x="66" y="129" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7C5318">
        福
      </text>
      {/* Right paw holding coin */}
      <circle cx="54" cy="124" r="7" fill="#FFFDF9" stroke="#362B25" strokeWidth="2.2" />
    </svg>
  );
}

function DarumaSvg({ className = 'w-24 h-24' }) {
  return (
    <svg
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Búp bê Daruma chúc mừng"
    >
      {/* Soft celebration backdrop */}
      <circle cx="80" cy="84" r="66" fill="#FDF0EC" />
      {/* Confetti / sakura */}
      <circle cx="30" cy="42" r="5" fill="#E07A5F" opacity="0.6" />
      <circle cx="132" cy="38" r="6" fill="#F2C94C" opacity="0.8" />
      <circle cx="134" cy="112" r="4.5" fill="#4A7C59" opacity="0.6" />
      <circle cx="28" cy="116" r="4" fill="#F2C94C" opacity="0.7" />

      {/* Daruma Body */}
      <path
        d="M36 92 C36 52, 54 34, 80 34 C106 34, 124 52, 124 92 C124 126, 108 140, 80 140 C52 140, 36 126, 36 92 Z"
        fill="#D95D43"
        stroke="#362B25"
        strokeWidth="2.8"
      />

      {/* Gold belly stripes */}
      <path d="M58 116 L58 136" stroke="#F4D06F" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M102 116 L102 136" stroke="#F4D06F" strokeWidth="3.5" strokeLinecap="round" />
      <rect x="66" y="114" width="28" height="22" rx="6" fill="#FAF7F2" stroke="#F4D06F" strokeWidth="2.2" />
      <text x="80" y="130" textAnchor="middle" fontSize="14" fontWeight="800" fill="#D95D43">
        合格
      </text>

      {/* Face oval */}
      <ellipse cx="80" cy="76" rx="30" ry="24" fill="#FCEAD8" stroke="#F4D06F" strokeWidth="2.6" />

      {/* Bold cheerful eyebrows */}
      <path d="M56 64 C62 58, 69 59, 73 64" stroke="#362B25" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M87 64 C91 59, 98 58, 104 64" stroke="#362B25" strokeWidth="3.5" strokeLinecap="round" />

      {/* Both eyes filled in (goal achieved!) */}
      <circle cx="67" cy="74" r="6" fill="#FFFFFF" stroke="#362B25" strokeWidth="2.2" />
      <circle cx="67" cy="74" r="3.4" fill="#362B25" />
      <circle cx="93" cy="74" r="6" fill="#FFFFFF" stroke="#362B25" strokeWidth="2.2" />
      <circle cx="93" cy="74" r="3.4" fill="#362B25" />

      {/* Cute blush */}
      <ellipse cx="56" cy="83" rx="4.5" ry="2.6" fill="#F29F8F" opacity="0.75" />
      <ellipse cx="104" cy="83" rx="4.5" ry="2.6" fill="#F29F8F" opacity="0.75" />

      {/* Mustache / smile */}
      <path d="M68 88 C74 84, 86 84, 92 88" stroke="#362B25" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M74 92 C78 96, 82 96, 86 92" stroke="#D95D43" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function Illustration({ name = 'sensei', className = 'w-28 h-28', imageSrc, alt }) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedSrc = imageSrc || (USE_PNG_IMAGES ? DEFAULT_PNG_PATHS[name] : null);

  if (resolvedSrc && !imgFailed) {
    return (
      <img
        src={resolvedSrc}
        alt={alt || name}
        onError={() => setImgFailed(true)}
        className={`${className} object-contain select-none`}
      />
    );
  }

  if (name === 'maneki') return <ManekiNekoSvg className={className} />;
  if (name === 'daruma') return <DarumaSvg className={className} />;
  return <SenseiSvg className={className} />;
}

export function TrangSenseiIllustration(props) {
  return <Illustration name="sensei" {...props} />;
}

export function ManekiNekoIllustration(props) {
  return <Illustration name="maneki" {...props} />;
}

export function DarumaIllustration(props) {
  return <Illustration name="daruma" {...props} />;
}
