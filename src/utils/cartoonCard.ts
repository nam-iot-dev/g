export interface CartoonPalette {
  id: string;
  labelVi: string;
  bg: string;
  bgAccent: string;
  blob: string;
  badgeBg: string;
  badgeText: string;
  stroke: string;
}

export type CartoonMotif =
  | 'mug'
  | 'bottle'
  | 'book'
  | 'laptop'
  | 'phone'
  | 'pen'
  | 'mouse'
  | 'keyboard'
  | 'glasses'
  | 'watch'
  | 'bag'
  | 'shoe'
  | 'plant'
  | 'lamp'
  | 'chair'
  | 'desk'
  | 'apple'
  | 'banana'
  | 'orange'
  | 'bread'
  | 'egg'
  | 'pizza'
  | 'cake'
  | 'camera'
  | 'headphones'
  | 'key'
  | 'umbrella'
  | 'wallet'
  | 'cat'
  | 'dog'
  | 'bird'
  | 'fish'
  | 'car'
  | 'bicycle'
  | 'bowl'
  | 'spoon'
  | 'star'
  | 'heart'
  | 'photo-pop';

export const CARTOON_PALETTES: CartoonPalette[] = [
  {
    id: 'lemon-fizz',
    labelVi: 'Chanh bùng nổ',
    bg: '#FEF08A',
    bgAccent: '#FDE047',
    blob: '#FFFFFF',
    badgeBg: '#1D4ED8',
    badgeText: '#FFFFFF',
    stroke: '#0F172A',
  },
  {
    id: 'sky-candy',
    labelVi: 'Xanh kẹo ngọt',
    bg: '#BAE6FD',
    bgAccent: '#7DD3FC',
    blob: '#E0F2FE',
    badgeBg: '#EA580C',
    badgeText: '#FFFFFF',
    stroke: '#0F172A',
  },
  {
    id: 'mint-pop',
    labelVi: 'Bạc hà tươi',
    bg: '#A7F3D0',
    bgAccent: '#6EE7B7',
    blob: '#ECFDF5',
    badgeBg: '#7C3AED',
    badgeText: '#FFFFFF',
    stroke: '#0F172A',
  },
  {
    id: 'peach-burst',
    labelVi: 'Đào rực rỡ',
    bg: '#FED7AA',
    bgAccent: '#FDBA74',
    blob: '#FFF7ED',
    badgeBg: '#0284C7',
    badgeText: '#FFFFFF',
    stroke: '#0F172A',
  },
  {
    id: 'bubblegum',
    labelVi: 'Hồng kẹo cao su',
    bg: '#FBCFE8',
    bgAccent: '#F9A8D4',
    blob: '#FDF2F8',
    badgeBg: '#059669',
    badgeText: '#FFFFFF',
    stroke: '#0F172A',
  },
  {
    id: 'lavender-zing',
    labelVi: 'Tím mộng mơ',
    bg: '#DDD6FE',
    bgAccent: '#C4B5FD',
    blob: '#F5F3FF',
    badgeBg: '#DB2777',
    badgeText: '#FFFFFF',
    stroke: '#0F172A',
  },
];

const MOTIF_RULES: Array<{ motif: CartoonMotif; keywords: string[] }> = [
  { motif: 'mug', keywords: ['mug', 'cup', 'coffee', 'tea', 'espresso', 'latte', 'ly', 'cốc', 'tách', 'cà phê', 'trà'] },
  { motif: 'bottle', keywords: ['bottle', 'flask', 'thermos', 'water bottle', 'tumbler', 'chai', 'bình nước', 'lọ'] },
  { motif: 'book', keywords: ['book', 'notebook', 'journal', 'diary', 'magazine', 'textbook', 'sách', 'vở', 'sổ'] },
  { motif: 'laptop', keywords: ['laptop', 'macbook', 'computer', 'notebook pc', 'máy tính', 'lap'] },
  { motif: 'headphones', keywords: ['headphone', 'headphones', 'earphone', 'earbuds', 'headset', 'tai nghe'] },
  { motif: 'phone', keywords: ['phone', 'smartphone', 'iphone', 'mobile', 'cellphone', 'điện thoại'] },
  { motif: 'pen', keywords: ['pen', 'pencil', 'marker', 'highlighter', 'crayon', 'bút'] },
  { motif: 'mouse', keywords: ['mouse', 'trackpad', 'chuột'] },
  { motif: 'keyboard', keywords: ['keyboard', 'bàn phím'] },
  { motif: 'glasses', keywords: ['glasses', 'sunglasses', 'eyeglasses', 'spectacles', 'kính'] },
  { motif: 'watch', keywords: ['watch', 'clock', 'alarm', 'đồng hồ'] },
  { motif: 'bag', keywords: ['bag', 'backpack', 'purse', 'handbag', 'tote', 'ba lô', 'túi', 'cặp'] },
  { motif: 'shoe', keywords: ['shoe', 'sneaker', 'boot', 'sandal', 'slipper', 'giày', 'dép'] },
  { motif: 'plant', keywords: ['plant', 'flower', 'leaf', 'cactus', 'tree', 'bouquet', 'cây', 'hoa', 'lá'] },
  { motif: 'lamp', keywords: ['lamp', 'light', 'bulb', 'lantern', 'đèn'] },
  { motif: 'chair', keywords: ['chair', 'stool', 'armchair', 'sofa', 'ghế'] },
  { motif: 'desk', keywords: ['desk', 'table', 'bàn'] },
  { motif: 'apple', keywords: ['apple', 'táo'] },
  { motif: 'banana', keywords: ['banana', 'chuối'] },
  { motif: 'orange', keywords: ['orange', 'lemon', 'lime', 'citrus', 'tangerine', 'cam', 'chanh'] },
  { motif: 'bread', keywords: ['bread', 'toast', 'baguette', 'sandwich', 'croissant', 'bánh mì'] },
  { motif: 'egg', keywords: ['egg', 'trứng'] },
  { motif: 'pizza', keywords: ['pizza'] },
  { motif: 'cake', keywords: ['cake', 'donut', 'doughnut', 'cupcake', 'cookie', 'bánh ngọt', 'bánh kem'] },
  { motif: 'camera', keywords: ['camera', 'lens', 'máy ảnh'] },
  { motif: 'key', keywords: ['key', 'keys', 'keychain', 'chìa khóa'] },
  { motif: 'umbrella', keywords: ['umbrella', 'parasol', 'ô ', 'cái ô', 'dù'] },
  { motif: 'wallet', keywords: ['wallet', 'ví'] },
  { motif: 'cat', keywords: ['cat', 'kitten', 'mèo'] },
  { motif: 'dog', keywords: ['dog', 'puppy', 'chó'] },
  { motif: 'bird', keywords: ['bird', 'duck', 'owl', 'chim', 'vịt', 'cú'] },
  { motif: 'fish', keywords: ['fish', 'cá'] },
  { motif: 'car', keywords: ['car', 'taxi', 'van', 'truck', 'bus', 'ô tô', 'xe hơi'] },
  { motif: 'bicycle', keywords: ['bike', 'bicycle', 'xe đạp'] },
  { motif: 'bowl', keywords: ['bowl', 'plate', 'dish', 'bát', 'chén', 'đĩa', 'tô'] },
  { motif: 'spoon', keywords: ['spoon', 'fork', 'chopstick', 'thìa', 'muỗng', 'nĩa', 'đũa'] },
  { motif: 'star', keywords: ['star', 'ngôi sao'] },
  { motif: 'heart', keywords: ['heart', 'trái tim'] },
];

export const CARTOON_REACTIONS = [
  'SIÊU ĐỈNH!',
  'BẮT TRÚNG!',
  'QUÁ XINH!',
  'NHỚ NGAY!',
  '100 ĐIỂM!',
  'ĐỘC LẠ!',
];

export function hashWordSeed(input: string): number {
  const clean = input.trim().toLowerCase();
  let h = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function resolveCartoonMotif(word: string, meaningVi = ''): CartoonMotif {
  const haystack = ` ${word.toLowerCase()} ${meaningVi.toLowerCase()} `;
  for (const rule of MOTIF_RULES) {
    for (const kw of rule.keywords) {
      const normalized = kw.trim().toLowerCase();
      if (!normalized) continue;
      if (!normalized.includes(' ')) {
        // Avoid accidental substring matches like "cat" in "category" or "phone" in "headphones"
        const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(^|[^\\p{L}])${escaped}([^\\p{L}]|$)`, 'iu');
        if (re.test(haystack)) return rule.motif;
      } else if (haystack.includes(normalized)) {
        return rule.motif;
      }
    }
  }
  return 'photo-pop';
}

export function pickCartoonPalette(word: string, offset = 0): CartoonPalette {
  const idx = (hashWordSeed(word) + Math.max(0, offset)) % CARTOON_PALETTES.length;
  return CARTOON_PALETTES[idx];
}

export function getCartoonReactionLine(word: string, offset = 0): string {
  const idx = (hashWordSeed(word) + Math.max(0, offset)) % CARTOON_REACTIONS.length;
  return CARTOON_REACTIONS[idx];
}
