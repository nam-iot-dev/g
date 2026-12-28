export type LumiCameraState =
  | 'loading'
  | 'ready'
  | 'offline'
  | 'scanning'
  | 'error'
  | 'found';

export type CameraScanMode = 'scene' | 'single' | 'ocr';

export interface LumiMessageContext {
  state: LumiCameraState;
  scanMode: CameraScanMode;
  huntMeaningVi?: string;
  foundWord?: string;
  foundMeaningVi?: string;
  deckCount?: number;
  maxSceneObjects?: number;
}

const READY_LINES: Record<CameraScanMode, string[]> = {
  scene: [
    'Đưa cả góc bàn vào khung để mình khoanh tới 4 vật nhé!',
    'Ánh sáng càng rõ, mình bắt từ càng nhanh và chuẩn IPA.',
    'Thử chụp bàn học, góc bếp hoặc kệ sách quanh bạn nào!',
  ],
  single: [
    'Đặt 1 món đồ ngay giữa khung cho thật nét nha!',
    'Chụp gần thêm chút để mình nhìn rõ từng chi tiết.',
    'Sẵn sàng rồi! Chạm nút chụp để lưu thẻ từ mới nhé.',
  ],
  ocr: [
    'Chĩa vào trang sách, biển hiệu hoặc nhãn hộp để mình đọc chữ!',
    'Giữ khung thẳng tay để mình tách từng từ tiếng Anh chính xác.',
    'Chụp xong bạn chạm vào bất kỳ từ nào để tra IPA ngay.',
  ],
};

const OFFLINE_LINES: Record<CameraScanMode, string[]> = {
  scene: [
    'Chọn một ảnh góc phòng hoặc bàn học để mình khoanh tới 4 vật nhé!',
    'Chưa có camera? Thử ngay ảnh mẫu phía dưới đi!',
    'Mọi đồ vật quanh bạn đều có thể thành thẻ từ vựng sinh động.',
  ],
  single: [
    'Chọn một ảnh đồ vật bất kỳ để mình nhận diện và đọc IPA nha!',
    'Dùng ảnh mẫu bên dưới để thử bắt từ nhanh trong 2 giây.',
  ],
  ocr: [
    'Chọn ảnh trang sách hoặc bảng hiệu để mình tách chữ và dịch nghĩa!',
    'Gặp đoạn tiếng Anh khó? Tải ảnh lên để mình giải thích giúp bạn.',
  ],
};

export function getLumiCameraMessages(ctx: LumiMessageContext): string[] {
  if (ctx.state === 'scanning') {
    if (ctx.scanMode === 'ocr') {
      return ['Đang đọc từng dòng chữ trong ảnh... chờ Lumi xíu nha!'];
    }
    if (ctx.scanMode === 'single') {
      return ['Đang soi kỹ món đồ này... sắp có thẻ từ rồi!'];
    }
    return ['Đang khoanh các đồ vật trong khung hình... chờ xíu nhé!'];
  }

  if (ctx.state === 'loading') {
    return ['Đang mở ống kính cùng bạn... sẵn sàng săn từ mới!'];
  }

  if (ctx.state === 'error') {
    return [
      'Ôi hơi mờ rồi, mình chưa nhìn rõ. Chụp lại gần và sáng hơn nha!',
      'Thử đổi góc chụp hoặc chọn ảnh khác từ thư viện nhé.',
    ];
  }

  if (ctx.state === 'found') {
    if (ctx.foundWord && ctx.foundMeaningVi) {
      return [`A! Mình thấy "${ctx.foundWord}" (${ctx.foundMeaningVi}) rồi!`];
    }
    if (ctx.foundWord) {
      return [`A! Mình nhận ra "${ctx.foundWord}" rồi — bấm Lưu vào bộ sưu tập nhé!`];
    }
    return ['Bắt được rồi! Chạm từng vật trên ảnh để nghe phát âm nha.'];
  }

  if (ctx.huntMeaningVi) {
    return [
      `Mục tiêu hôm nay: tìm "${ctx.huntMeaningVi}" trong khung nhé!`,
      `Đưa "${ctx.huntMeaningVi}" vào giữa khung rồi bấm chụp nào!`,
    ];
  }

  const maxCount = ctx.maxSceneObjects && ctx.maxSceneObjects > 0 ? ctx.maxSceneObjects : 4;
  const rawBase = ctx.state === 'offline' ? OFFLINE_LINES[ctx.scanMode] : READY_LINES[ctx.scanMode];
  const base =
    ctx.scanMode === 'scene'
      ? rawBase.map((line, i) =>
          i === 0 ? line.replace('4 vật', `${maxCount} vật`) : line,
        )
      : rawBase;
  if (ctx.deckCount && ctx.deckCount > 0 && ctx.state === 'offline') {
    return [base[0], `Bạn đã lưu ${ctx.deckCount} từ rồi đấy! Quét thêm nhé!`, ...base.slice(1)];
  }
  return base;
}

export function pickLumiMessage(ctx: LumiMessageContext, index: number): string {
  const list = getLumiCameraMessages(ctx);
  if (list.length === 0) return 'Chạm nút chụp để bắt đầu săn từ cùng Lumi nhé!';
  const safeIdx = Math.abs(Math.floor(index)) % list.length;
  return list[safeIdx];
}
