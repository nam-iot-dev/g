import type { DexFieldTemplate, DexUnifiedEntry, VocabCard } from '../types/card';
import { classifyDexHabitat, formatDexNumber } from './dexLogic';

export const DEX_FIELD_CATALOG: DexFieldTemplate[] = [
  {
    dexOrder: 1,
    slug: 'pen',
    word: 'pen',
    phonetic: '/pen/',
    meaningVi: 'cây bút bi',
    habitat: 'work-tech',
    clueVi: 'Đặt một cây bút trên bàn học trước camera để ghi vào Dex.',
  },
  {
    dexOrder: 2,
    slug: 'apple',
    word: 'apple',
    phonetic: '/ˈæp.əl/',
    meaningVi: 'quả táo',
    habitat: 'food-cafe',
    clueVi: 'Quét một quả táo tươi hoặc chọn ảnh mẫu trong Quét Dex.',
  },
  {
    dexOrder: 3,
    slug: 'key',
    word: 'key',
    phonetic: '/kiː/',
    meaningVi: 'chìa khóa',
    habitat: 'home-objects',
    clueVi: 'Chụp chiếc chìa khóa nhà hoặc móc khóa hằng ngày.',
  },
  {
    dexOrder: 4,
    slug: 'cup',
    word: 'coffee cup',
    phonetic: '/ˈkɒf.i kʌp/',
    meaningVi: 'tách cà phê',
    habitat: 'food-cafe',
    clueVi: 'Quét tách cà phê sáng hoặc thử ảnh mẫu Tách cà phê ngay trong Quét Dex.',
  },
  {
    dexOrder: 5,
    slug: 'notebook',
    word: 'notebook',
    phonetic: '/ˈnəʊt.bʊk/',
    meaningVi: 'cuốn sổ tay',
    habitat: 'work-tech',
    clueVi: 'Hướng camera vào cuốn sổ ghi chép trên bàn làm việc.',
  },
  {
    dexOrder: 6,
    slug: 'headphones',
    word: 'headphones',
    phonetic: '/ˈhed.fəʊnz/',
    meaningVi: 'tai nghe chụp tai',
    habitat: 'work-tech',
    clueVi: 'Chụp tai nghe bạn dùng nghe nhạc hoặc luyện nghe tiếng Anh.',
  },
  {
    dexOrder: 7,
    slug: 'bottle',
    word: 'water bottle',
    phonetic: '/ˈwɔː.tər ˌbɒt.əl/',
    meaningVi: 'bình nước cá nhân',
    habitat: 'daily-life',
    clueVi: 'Đặt chai nước hoặc bình giữ nhiệt vào giữa khung ngắm.',
  },
  {
    dexOrder: 8,
    slug: 'keyboard',
    word: 'keyboard',
    phonetic: '/ˈkiː.bɔːd/',
    meaningVi: 'bàn phím máy tính',
    habitat: 'work-tech',
    clueVi: 'Chụp bàn phím laptop hoặc bàn phím cơ trên bàn.',
  },
  {
    dexOrder: 9,
    slug: 'backpack',
    word: 'backpack',
    phonetic: '/ˈbæk.pæk/',
    meaningVi: 'ba lô đeo vai',
    habitat: 'daily-life',
    clueVi: 'Chụp chiếc ba lô đi học hoặc đi làm của bạn.',
  },
  {
    dexOrder: 10,
    slug: 'lamp',
    word: 'desk lamp',
    phonetic: '/desk læmp/',
    meaningVi: 'đèn bàn học',
    habitat: 'home-objects',
    clueVi: 'Quét chiếc đèn học trên bàn để thu thập mẫu vật ánh sáng.',
  },
  {
    dexOrder: 11,
    slug: 'sunglasses',
    word: 'sunglasses',
    phonetic: '/ˈsʌnˌɡlɑː.sɪz/',
    meaningVi: 'kính râm',
    habitat: 'daily-life',
    clueVi: 'Chụp cặp kính râm hoặc kính mắt bạn hay đeo.',
  },
  {
    dexOrder: 12,
    slug: 'watch',
    word: 'wristwatch',
    phonetic: '/ˈrɪst.wɒtʃ/',
    meaningVi: 'đồng hồ đeo tay',
    habitat: 'daily-life',
    clueVi: 'Đặt đồng hồ đeo tay vào khung camera để AI nhận diện.',
  },
  {
    dexOrder: 13,
    slug: 'phone',
    word: 'smartphone',
    phonetic: '/ˈsmɑːt.fəʊn/',
    meaningVi: 'điện thoại thông minh',
    habitat: 'work-tech',
    clueVi: 'Quét chiếc điện thoại đặt trên bàn hoặc tra nhanh để mở khóa.',
  },
  {
    dexOrder: 14,
    slug: 'umbrella',
    word: 'umbrella',
    phonetic: '/ʌmˈbrel.ə/',
    meaningVi: 'cây dù / cái ô',
    habitat: 'home-objects',
    clueVi: 'Chụp chiếc ô gấp cạnh cửa ra vào.',
  },
  {
    dexOrder: 15,
    slug: 'shoe',
    word: 'sneaker',
    phonetic: '/ˈsniː.kər/',
    meaningVi: 'giày thể thao',
    habitat: 'daily-life',
    clueVi: 'Hướng camera vào đôi giày thể thao hằng ngày.',
  },
  {
    dexOrder: 16,
    slug: 'menu',
    word: 'menu',
    phonetic: '/ˈmen.juː/',
    meaningVi: 'thực đơn quán ăn',
    habitat: 'food-cafe',
    clueVi: 'Dùng chế độ Đọc chữ (OCR) quét thực đơn quán cà phê.',
  },
  {
    dexOrder: 17,
    slug: 'mug',
    word: 'mug',
    phonetic: '/mʌɡ/',
    meaningVi: 'cốc sứ có quai',
    habitat: 'food-cafe',
    clueVi: 'Chụp chiếc cốc sứ uống trà hoặc cà phê trên bàn.',
  },
  {
    dexOrder: 18,
    slug: 'passport',
    word: 'passport',
    phonetic: '/ˈpɑːs.pɔːt/',
    meaningVi: 'hộ chiếu du lịch',
    habitat: 'daily-life',
    clueVi: 'Mở khóa bằng từ điển hoặc chụp trang bìa hộ chiếu.',
  },
  {
    dexOrder: 19,
    slug: 'glasses',
    word: 'eyeglasses',
    phonetic: '/ˈaɪ.ɡlæs.ɪz/',
    meaningVi: 'kính mắt đọc sách',
    habitat: 'home-objects',
    clueVi: 'Đặt cặp kính mắt cạnh bàn học hoặc đầu giường trước camera.',
  },
  {
    dexOrder: 20,
    slug: 'spoon',
    word: 'spoon',
    phonetic: '/spuːn/',
    meaningVi: 'cái thìa / muỗng',
    habitat: 'food-cafe',
    clueVi: 'Quét chiếc thìa cà phê hoặc muỗng ăn trên bàn ăn.',
  },
  {
    dexOrder: 21,
    slug: 'book',
    word: 'book',
    phonetic: '/bʊk/',
    meaningVi: 'cuốn sách giấy',
    habitat: 'work-tech',
    clueVi: 'Chụp bìa một cuốn sách tiếng Anh hoặc tiểu thuyết bạn đang đọc.',
  },
  {
    dexOrder: 22,
    slug: 'chair',
    word: 'chair',
    phonetic: '/tʃer/',
    meaningVi: 'chiếc ghế ngồi',
    habitat: 'home-objects',
    clueVi: 'Hướng camera vào chiếc ghế bàn học hoặc ghế gỗ trong phòng.',
  },
  {
    dexOrder: 23,
    slug: 'clock',
    word: 'alarm clock',
    phonetic: '/əˈlɑːrm klɒk/',
    meaningVi: 'đồng hồ báo thức',
    habitat: 'home-objects',
    clueVi: 'Quét đồng hồ để bàn hoặc mở khóa nhanh để học từ vựng giờ giấc.',
  },
  {
    dexOrder: 24,
    slug: 'wallet',
    word: 'wallet',
    phonetic: '/ˈwɒl.ɪt/',
    meaningVi: 'chiếc ví tiền',
    habitat: 'daily-life',
    clueVi: 'Chụp chiếc ví cầm tay hoặc ví da thường mang theo.',
  },
];

const SLUG_KEYWORDS: Array<{ slug: string; pattern: RegExp }> = [
  { slug: 'pen', pattern: /\b(pen|pencil|marker)\b/i },
  { slug: 'apple', pattern: /\b(apple|fruit|banana|orange)\b/i },
  { slug: 'key', pattern: /\b(key|keychain)\b/i },
  { slug: 'cup', pattern: /\b(coffee cup|espresso|latte|tea cup|cup)\b/i },
  { slug: 'mug', pattern: /\bmug\b/i },
  { slug: 'notebook', pattern: /\b(notebook|journal|diary)\b/i },
  { slug: 'book', pattern: /\b(book|novel|textbook)\b/i },
  { slug: 'headphones', pattern: /\b(headphone|earphone|earbud|airpod)\b/i },
  { slug: 'bottle', pattern: /\b(bottle|flask|thermos)\b/i },
  { slug: 'keyboard', pattern: /\b(keyboard|laptop|computer)\b/i },
  { slug: 'backpack', pattern: /\b(backpack|bag|tote)\b/i },
  { slug: 'lamp', pattern: /\b(lamp|light|bulb)\b/i },
  { slug: 'sunglasses', pattern: /\bsunglass/i },
  { slug: 'glasses', pattern: /\b(glasses|eyeglass|spectacles)\b/i },
  { slug: 'watch', pattern: /\b(watch|wristwatch)\b/i },
  { slug: 'clock', pattern: /\b(clock|alarm)\b/i },
  { slug: 'phone', pattern: /\b(phone|smartphone|mobile)\b/i },
  { slug: 'umbrella', pattern: /\b(umbrella|parasol)\b/i },
  { slug: 'shoe', pattern: /\b(sneaker|shoe|boot)\b/i },
  { slug: 'menu', pattern: /\b(menu|receipt|bill)\b/i },
  { slug: 'spoon', pattern: /\b(spoon|fork|cutlery)\b/i },
  { slug: 'chair', pattern: /\b(chair|stool|armchair)\b/i },
  { slug: 'wallet', pattern: /\b(wallet|purse)\b/i },
  { slug: 'passport', pattern: /\b(passport|ticket|boarding)\b/i },
];

export function inferIconSlug(word: string): string {
  for (const item of SLUG_KEYWORDS) {
    if (item.pattern.test(word)) return item.slug;
  }
  return 'specimen';
}

function normalizeWord(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

function matchesTemplate(cardWord: string, templateWord: string): boolean {
  const cw = normalizeWord(cardWord);
  const tw = normalizeWord(templateWord);
  if (cw === tw) return true;
  if (tw === 'coffee cup' && (cw === 'cup' || cw === 'coffee mug')) return true;
  if (tw === 'smartphone' && cw === 'phone') return true;
  if (tw === 'wristwatch' && cw === 'watch') return true;
  if (tw === 'desk lamp' && cw === 'lamp') return true;
  if (tw === 'water bottle' && cw === 'bottle') return true;
  if (tw === 'sneaker' && (cw === 'sneakers' || cw === 'shoe' || cw === 'shoes')) return true;
  if (tw === 'eyeglasses' && (cw === 'glasses' || cw === 'reading glasses')) return true;
  if (tw === 'alarm clock' && cw === 'clock') return true;
  return false;
}

export function buildUnifiedDexSlots(cards: VocabCard[]): {
  entries: DexUnifiedEntry[];
  catalogTotal: number;
  catalogDiscovered: number;
} {
  const usedCardIds = new Set<string>();
  const entries: DexUnifiedEntry[] = [];

  for (const tpl of DEX_FIELD_CATALOG) {
    const matched = cards.find(
      (c) => !usedCardIds.has(c.id) && matchesTemplate(c.word, tpl.word),
    );
    if (matched) {
      usedCardIds.add(matched.id);
      entries.push({
        key: `catalog-${tpl.dexOrder}`,
        dexNumber: tpl.dexOrder,
        dexCode: formatDexNumber(tpl.dexOrder),
        word: matched.word,
        phonetic: matched.phonetic || tpl.phonetic,
        meaningVi: matched.meaningVi,
        habitat: classifyDexHabitat(matched),
        clueVi: tpl.clueVi,
        iconSlug: tpl.slug,
        discovered: true,
        card: matched,
      });
    } else {
      entries.push({
        key: `catalog-${tpl.dexOrder}`,
        dexNumber: tpl.dexOrder,
        dexCode: formatDexNumber(tpl.dexOrder),
        word: tpl.word,
        phonetic: tpl.phonetic,
        meaningVi: tpl.meaningVi,
        habitat: tpl.habitat,
        clueVi: tpl.clueVi,
        iconSlug: tpl.slug,
        discovered: false,
        card: null,
      });
    }
  }

  const catalogDiscovered = entries.filter((e) => e.discovered).length;

  // Append all additional user-collected cards chronologically starting after catalog
  const extraCards = cards
    .filter((c) => !usedCardIds.has(c.id))
    .sort((a, b) => {
      const tA = new Date(a.addedAt).getTime();
      const tB = new Date(b.addedAt).getTime();
      return (Number.isFinite(tA) ? tA : 0) - (Number.isFinite(tB) ? tB : 0);
    });

  let nextNumber = DEX_FIELD_CATALOG.length + 1;
  for (const extra of extraCards) {
    const num = nextNumber++;
    entries.push({
      key: `card-${extra.id}`,
      dexNumber: num,
      dexCode: formatDexNumber(num),
      word: extra.word,
      phonetic: extra.phonetic,
      meaningVi: extra.meaningVi,
      habitat: classifyDexHabitat(extra),
      clueVi: extra.sourceTitle || 'Mẫu vật thu thập thêm vào LinguaDex',
      iconSlug: inferIconSlug(extra.word),
      discovered: true,
      card: extra,
    });
  }

  return {
    entries,
    catalogTotal: DEX_FIELD_CATALOG.length,
    catalogDiscovered,
  };
}
