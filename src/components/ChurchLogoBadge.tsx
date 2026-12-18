import React, { useState } from 'react';
import churchLogoImg from '../assets/church-logo.jpg';

const FALLBACK_CHURCH_LOGO_URL =
  'https://scontent.fadd1-1.fna.fbcdn.net/v/t39.30808-6/481996311_1008111001378763_8545212345910106770_n.jpg?stp=dst-jpg_tt6&cstp=mx640x641&ctp=s640x641&_nc_cat=110&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=6ee11a&_nc_eui2=AeETzYBju-sKQNNQgRR_S5TL1z2sU-46ambXPaxT7jpqZs0ltgnSEBKPTM3fZ67MUWp_jDoqFLJoSMqcTDJRirRy&_nc_ohc=pf1Qj0iTmewQ7kNvwHYGQ7b&_nc_oc=AdqiA8sgI0x9NqxDvKzuc_-ouLQT_Xqn2gIinQLKu-VWRntbcnnZhyBvUAzzOvlSCZ8&_nc_zt=23&_nc_ht=scontent.fadd1-1.fna&_nc_gid=dWv_r1BDs_IZO8pnUQsc8g&_nc_ss=7b3a8&oh=00_AQV7wAr65k_JNyGCJaC1JUKcQsNf05FdR_hQ0UBP1CLcNw&oe=6B188385';

interface ChurchLogoBadgeProps {
  className?: string;
  alt?: string;
}

export const ChurchLogoBadge: React.FC<ChurchLogoBadgeProps> = ({
  className = 'w-14 h-14 rounded-2xl',
  alt = 'የብርብር ከተማ ቃለ ሕይወት ቤተ ክርስቲያን ሎጎ'
}) => {
  const [imgSrc, setImgSrc] = useState<string>(churchLogoImg);
  const [hasFailedAll, setHasFailedAll] = useState(false);

  if (hasFailedAll) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center font-extrabold text-xl border-2 border-amber-200 shadow-sm shrink-0`}
        aria-label={alt}
      >
        ✝
      </div>
    );
  }

  return (
    <div
      className={`${className} overflow-hidden bg-white border-2 border-amber-300/80 shadow-md shrink-0 flex items-center justify-center`}
    >
      <img
        src={imgSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => {
          if (imgSrc !== FALLBACK_CHURCH_LOGO_URL) {
            setImgSrc(FALLBACK_CHURCH_LOGO_URL);
          } else {
            setHasFailedAll(true);
          }
        }}
        className="w-full h-full object-cover"
      />
    </div>
  );
};
