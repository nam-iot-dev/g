import {
  Apple,
  Armchair,
  Backpack,
  Book,
  BookOpen,
  Camera,
  Clock,
  Coffee,
  Footprints,
  Glasses,
  Headphones,
  KeyRound,
  Keyboard,
  LampDesk,
  Milk,
  PenTool,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Umbrella,
  Utensils,
  Wallet,
  Watch,
} from 'lucide-react';

interface DexSilhouetteIconProps {
  slug: string;
  discovered: boolean;
  className?: string;
}

export function DexSilhouetteIcon({
  slug,
  discovered,
  className = 'w-10 h-10',
}: DexSilhouetteIconProps) {
  const tone = discovered
    ? 'text-[#2563EB] dark:text-[#60A5FA]'
    : 'text-[#0F172A]/35 dark:text-[#94A3B8]/35';

  const props = {
    className: `${className} ${tone} shrink-0 transition-transform duration-150`,
    strokeWidth: discovered ? 1.8 : 2.1,
    'aria-hidden': true as const,
  };

  switch (slug) {
    case 'pen':
      return <PenTool {...props} />;
    case 'apple':
      return <Apple {...props} />;
    case 'key':
      return <KeyRound {...props} />;
    case 'cup':
    case 'mug':
      return <Coffee {...props} />;
    case 'notebook':
      return <BookOpen {...props} />;
    case 'book':
      return <Book {...props} />;
    case 'headphones':
      return <Headphones {...props} />;
    case 'bottle':
      return <Milk {...props} />;
    case 'keyboard':
      return <Keyboard {...props} />;
    case 'backpack':
      return <Backpack {...props} />;
    case 'lamp':
      return <LampDesk {...props} />;
    case 'sunglasses':
    case 'glasses':
      return <Glasses {...props} />;
    case 'watch':
      return <Watch {...props} />;
    case 'clock':
      return <Clock {...props} />;
    case 'phone':
      return <Smartphone {...props} />;
    case 'umbrella':
      return <Umbrella {...props} />;
    case 'shoe':
      return <Footprints {...props} />;
    case 'menu':
    case 'spoon':
      return <Utensils {...props} />;
    case 'chair':
      return <Armchair {...props} />;
    case 'wallet':
      return <Wallet {...props} />;
    case 'passport':
      return <ShieldCheck {...props} />;
    case 'camera':
      return <Camera {...props} />;
    default:
      return <Sparkles {...props} />;
  }
}
