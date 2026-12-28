import PptxGenJS from 'pptxgenjs';
import {
  DEMO_VIDEO_CUES,
  PITCH_ASSETS,
  PITCH_COMPARE_ROWS,
  PITCH_MVP_MODULES,
  PITCH_QA_ITEMS,
  PITCH_SLIDES,
} from '../data/pitchDeckData';
import {
  resolvePitchText,
  resolveSpeakerLabel,
  type PitchCustomFields,
} from './pitchDeckLogic';

const COLORS = {
  bgLight: 'F5F7FB',
  white: 'FFFFFF',
  ink: '0B1220',
  body: '334155',
  muted: '64748B',
  border: 'DDE3EE',
  blue: '2563EB',
  blueSoft: 'EFF6FF',
  slateSoft: 'F1F5F9',
  dark: '0B1220',
};

const FONT = 'Arial';

async function imageUrlToDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function addSlideChrome(
  slide: PptxGenJS.Slide,
  indexStr: string,
  section: string,
  speaker: string,
  brand: string,
  pageStr: string,
) {
  slide.background = { color: COLORS.white };
  // Top hairline bar
  slide.addShape('rect', {
    x: 0.65,
    y: 0.72,
    w: 12.03,
    h: 0.015,
    fill: { color: COLORS.border },
    line: { color: COLORS.border, width: 0 },
  });
  slide.addText(
    [
      { text: `${indexStr}`, options: { bold: true, color: COLORS.blue } },
      { text: `  ·  ${section}  ·  ${speaker}`, options: { color: COLORS.muted } },
    ],
    {
      x: 0.65,
      y: 0.34,
      w: 8.5,
      h: 0.32,
      fontFace: FONT,
      fontSize: 11,
      valign: 'middle',
    },
  );
  slide.addText(brand, {
    x: 9.6,
    y: 0.34,
    w: 3.08,
    h: 0.32,
    fontFace: FONT,
    fontSize: 12,
    bold: true,
    color: COLORS.ink,
    align: 'right',
    valign: 'middle',
  });
  // Bottom hairline + footer
  slide.addShape('rect', {
    x: 0.65,
    y: 6.82,
    w: 12.03,
    h: 0.012,
    fill: { color: COLORS.border },
    line: { color: COLORS.border, width: 0 },
  });
  slide.addText(`${brand}  ·  Học tiếng Anh từ đời thực`, {
    x: 0.65,
    y: 6.9,
    w: 8.0,
    h: 0.32,
    fontFace: FONT,
    fontSize: 10,
    color: COLORS.muted,
    valign: 'middle',
  });
  slide.addText(pageStr, {
    x: 10.6,
    y: 6.9,
    w: 2.08,
    h: 0.32,
    fontFace: FONT,
    fontSize: 10,
    color: COLORS.muted,
    align: 'right',
    valign: 'middle',
  });
}

function addNotes(
  slide: PptxGenJS.Slide,
  meta: (typeof PITCH_SLIDES)[number],
  custom: PitchCustomFields,
) {
  const who = resolveSpeakerLabel(meta.speakerRole, custom.speakerAName, custom.speakerBName);
  const script = resolvePitchText(
    meta.speakerScript,
    custom.brandName,
    custom.legacyName,
    custom.speakerAName,
    custom.speakerBName,
  );
  const tip = resolvePitchText(
    meta.speakerTip,
    custom.brandName,
    custom.legacyName,
    custom.speakerAName,
    custom.speakerBName,
  );
  const handoff = meta.handoffCue
    ? `\nChuyển nhịp: ${resolvePitchText(
        meta.handoffCue,
        custom.brandName,
        custom.legacyName,
        custom.speakerAName,
        custom.speakerBName,
      )}`
    : '';
  slide.addNotes(`[Người nói: ${who}]\n${script}${handoff}\n\nMẹo: ${tip}`);
}

export async function exportPitchDeckToPptx(
  custom: PitchCustomFields,
  includeBackup = true,
): Promise<string> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in (16:9)
  pptx.author = custom.teamName;
  pptx.title = `${custom.brandName} — Pitch Deck`;
  pptx.subject = 'Hualolend EdTech Presentation';

  const brand = custom.brandName;
  const legacy = custom.legacyName;

  // Preload local images in parallel as base64 data URLs
  const [heroImg, scanImg, deskImg, handImg, pocketImg, brandImg] = await Promise.all([
    imageUrlToDataUrl(PITCH_ASSETS.ecosystemHeroDesk),
    imageUrlToDataUrl(PITCH_ASSETS.hualolendCameraScan),
    imageUrlToDataUrl(PITCH_ASSETS.dexDeskScannerScene),
    imageUrlToDataUrl(PITCH_ASSETS.hualoDexHandheldV3),
    imageUrlToDataUrl(PITCH_ASSETS.hualolendPocketCam),
    imageUrlToDataUrl(PITCH_ASSETS.hualolendDeskBrand),
  ]);

  const byId = new Map(PITCH_SLIDES.map((s) => [s.id, s]));
  const totalLabel = includeBackup ? '10' : '08';

  // --- SLIDE 01: COVER (Bạn cùng đội) ---
  {
    const meta = byId.get('cover')!;
    const s = pptx.addSlide();
    addSlideChrome(
      s,
      '01',
      meta.sectionLabel,
      resolveSpeakerLabel(meta.speakerRole, custom.speakerAName, custom.speakerBName),
      brand,
      `01 / ${totalLabel}`,
    );
    s.addText('Thuyết trình sản phẩm EdTech  ·  4:30 trình bày + phản biện', {
      x: 0.65,
      y: 1.45,
      w: 5.8,
      h: 0.35,
      fontFace: FONT,
      fontSize: 12,
      color: COLORS.blue,
      bold: true,
    });
    s.addText(brand, {
      x: 0.65,
      y: 1.88,
      w: 5.8,
      h: 1.2,
      fontFace: FONT,
      fontSize: 54,
      bold: true,
      color: COLORS.ink,
    });
    s.addText(resolvePitchText(meta.subtitle, brand, legacy), {
      x: 0.65,
      y: 3.15,
      w: 5.6,
      h: 1.0,
      fontFace: FONT,
      fontSize: 21,
      color: COLORS.body,
    });
    s.addShape('rect', {
      x: 0.65,
      y: 4.45,
      w: 4.8,
      h: 0.015,
      fill: { color: COLORS.border },
      line: { color: COLORS.border, width: 0 },
    });
    s.addText(custom.teamName, {
      x: 0.65,
      y: 4.65,
      w: 5.5,
      h: 0.35,
      fontFace: FONT,
      fontSize: 14,
      bold: true,
      color: COLORS.ink,
    });
    s.addText(
      `Tên đăng ký cũ: ${legacy}  ·  Slide 1–4: ${custom.speakerAName}  ·  Slide 5–7: ${custom.speakerBName}`,
      {
        x: 0.65,
        y: 5.02,
        w: 5.6,
        h: 0.45,
        fontFace: FONT,
        fontSize: 11.5,
        color: COLORS.muted,
      },
    );
    if (heroImg) {
      s.addImage({
        data: heroImg,
        x: 6.75,
        y: 1.25,
        w: 5.93,
        h: 4.95,
        rounding: true,
      });
    }
    addNotes(s, meta, custom);
  }

  // --- SLIDE 02: VẤN ĐỀ (Bạn cùng đội) ---
  {
    const meta = byId.get('problem')!;
    const s = pptx.addSlide();
    addSlideChrome(
      s,
      '02',
      meta.sectionLabel,
      resolveSpeakerLabel(meta.speakerRole, custom.speakerAName, custom.speakerBName),
      brand,
      `02 / ${totalLabel}`,
    );
    s.addText(meta.title, {
      x: 0.65,
      y: 1.15,
      w: 11.5,
      h: 0.8,
      fontFace: FONT,
      fontSize: 32,
      bold: true,
      color: COLORS.ink,
    });
    s.addText(meta.subtitle, {
      x: 0.65,
      y: 1.98,
      w: 9.5,
      h: 0.45,
      fontFace: FONT,
      fontSize: 16,
      color: COLORS.muted,
    });
    const cols = [
      {
        n: '01',
        t: 'Học rời rạc, rất mau quên',
        d: 'Thuộc từ trên thẻ hoặc sách vở nhưng ra ngoài nhìn thấy đồ vật thật lại không nhớ ra.',
      },
      {
        n: '02',
        t: 'Dùng app dịch xem xong là tắt',
        d: 'Tra nghĩa tức thời chứ không có phần nghe đọc, câu ví dụ hay bài tập nhỏ để ghi nhớ.',
      },
      {
        n: '03',
        t: 'Điện thoại dễ gây xao nhãng',
        d: 'Học sinh cầm smartphone rất dễ bị cuốn sang mạng xã hội, thông báo và trò chơi.',
      },
    ];
    cols.forEach((c, i) => {
      const cx = 0.65 + i * 4.12;
      s.addShape('rect', {
        x: cx,
        y: 2.9,
        w: 3.78,
        h: 2.6,
        fill: { color: COLORS.bgLight },
        line: { color: COLORS.border, width: 1 },
      });
      s.addText(c.n, {
        x: cx + 0.3,
        y: 3.18,
        w: 1.0,
        h: 0.35,
        fontFace: FONT,
        fontSize: 14,
        bold: true,
        color: COLORS.blue,
      });
      s.addText(c.t, {
        x: cx + 0.3,
        y: 3.62,
        w: 3.2,
        h: 0.72,
        fontFace: FONT,
        fontSize: 18,
        bold: true,
        color: COLORS.ink,
      });
      s.addText(c.d, {
        x: cx + 0.3,
        y: 4.38,
        w: 3.2,
        h: 0.95,
        fontFace: FONT,
        fontSize: 13.5,
        color: COLORS.body,
      });
    });
    s.addText(`Ghi chú khảo sát thật: ${custom.surveyNote}`, {
      x: 0.65,
      y: 5.95,
      w: 11.8,
      h: 0.4,
      fontFace: FONT,
      fontSize: 11.5,
      color: COLORS.muted,
      italic: true,
    });
    addNotes(s, meta, custom);
  }

  // --- SLIDE 03: GIẢI PHÁP (Bạn cùng đội) ---
  {
    const meta = byId.get('solution')!;
    const s = pptx.addSlide();
    addSlideChrome(
      s,
      '03',
      meta.sectionLabel,
      resolveSpeakerLabel(meta.speakerRole, custom.speakerAName, custom.speakerBName),
      brand,
      `03 / ${totalLabel}`,
    );
    s.addText(meta.title, {
      x: 0.65,
      y: 1.15,
      w: 6.4,
      h: 1.1,
      fontFace: FONT,
      fontSize: 30,
      bold: true,
      color: COLORS.ink,
    });
    const steps = [
      ['01', 'Chụp đồ vật thật quanh mình', 'Đưa máy lên chụp cái bàn, tách cà phê hay trang sách là ra ngay từ vựng và nghĩa tiếng Việt.'],
      ['02', 'Nghe đọc & làm câu hỏi nhanh', 'Nghe mẫu giọng Anh-Mỹ / Anh-Anh rồi làm ngay trắc nghiệm nhỏ để nhớ từ tại chỗ.'],
      ['03', 'Ôn lại cùng video song ngữ', 'Từ đã học lưu sẵn để gặp lại khi xem video phụ đề song ngữ hàng ngày.'],
    ];
    steps.forEach(([num, title, desc], idx) => {
      const sy = 2.6 + idx * 1.25;
      s.addShape('rect', {
        x: 0.65,
        y: sy + 1.05,
        w: 6.2,
        h: 0.012,
        fill: { color: COLORS.border },
        line: { color: COLORS.border, width: 0 },
      });
      s.addText(num, {
        x: 0.65,
        y: sy,
        w: 0.6,
        h: 0.35,
        fontFace: FONT,
        fontSize: 13,
        bold: true,
        color: COLORS.blue,
      });
      s.addText(title, {
        x: 1.25,
        y: sy - 0.02,
        w: 5.6,
        h: 0.38,
        fontFace: FONT,
        fontSize: 17,
        bold: true,
        color: COLORS.ink,
      });
      s.addText(desc, {
        x: 1.25,
        y: sy + 0.38,
        w: 5.6,
        h: 0.6,
        fontFace: FONT,
        fontSize: 13,
        color: COLORS.body,
      });
    });
    if (scanImg) {
      s.addImage({
        data: scanImg,
        x: 7.4,
        y: 1.15,
        w: 5.28,
        h: 5.15,
        rounding: true,
      });
    }
    addNotes(s, meta, custom);
  }

  // --- SLIDE 04: VIDEO DEMO (Chèn video quay sẵn ở nhà) ---
  {
    const meta = byId.get('demo')!;
    const s = pptx.addSlide();
    addSlideChrome(
      s,
      '04',
      meta.sectionLabel,
      resolveSpeakerLabel(meta.speakerRole, custom.speakerAName, custom.speakerBName),
      brand,
      `04 / ${totalLabel}`,
    );
    s.addText(meta.title, {
      x: 0.65,
      y: 1.05,
      w: 11.5,
      h: 0.65,
      fontFace: FONT,
      fontSize: 30,
      bold: true,
      color: COLORS.ink,
    });
    // Left video frame slot
    if (deskImg) {
      s.addImage({
        data: deskImg,
        x: 0.65,
        y: 1.85,
        w: 7.15,
        h: 4.3,
        rounding: true,
      });
    }
    s.addShape('rect', {
      x: 0.65,
      y: 5.15,
      w: 7.15,
      h: 1.0,
      fill: { color: '0B1220', transparency: 25 },
      line: { color: '0B1220', width: 0 },
    });
    s.addText('CHÈN VIDEO DEMO QUAY SẴN (~60 GIÂY) VÀO KHUNG NÀY\n(Trong PowerPoint / Google Slides: Insert → Video → chọn file .mp4)', {
      x: 0.85,
      y: 5.28,
      w: 6.75,
      h: 0.72,
      fontFace: FONT,
      fontSize: 12.5,
      bold: true,
      color: COLORS.white,
      align: 'center',
      valign: 'middle',
    });
    // Right 3 super-easy cues for friend
    s.addText(`3 câu dễ nói cho ${custom.speakerAName}`, {
      x: 8.15,
      y: 1.85,
      w: 4.5,
      h: 0.4,
      fontFace: FONT,
      fontSize: 15,
      bold: true,
      color: COLORS.blue,
    });
    DEMO_VIDEO_CUES.forEach((cue, i) => {
      const cy = 2.38 + i * 1.25;
      s.addText(cue.time, {
        x: 8.15,
        y: cy,
        w: 4.5,
        h: 0.28,
        fontFace: FONT,
        fontSize: 11,
        bold: true,
        color: COLORS.muted,
      });
      s.addText(cue.lineForFriend, {
        x: 8.15,
        y: cy + 0.28,
        w: 4.5,
        h: 0.85,
        fontFace: FONT,
        fontSize: 12.5,
        color: COLORS.ink,
      });
    });
    addNotes(s, meta, custom);
  }

  // --- SLIDE 05: KHÁC BIỆT (Tôi) ---
  {
    const meta = byId.get('compare')!;
    const s = pptx.addSlide();
    addSlideChrome(
      s,
      '05',
      meta.sectionLabel,
      resolveSpeakerLabel(meta.speakerRole, custom.speakerAName, custom.speakerBName),
      brand,
      `05 / ${totalLabel}`,
    );
    s.addText(meta.title, {
      x: 0.65,
      y: 1.1,
      w: 11.5,
      h: 0.72,
      fontFace: FONT,
      fontSize: 30,
      bold: true,
      color: COLORS.ink,
    });
    s.addText(meta.subtitle, {
      x: 0.65,
      y: 1.82,
      w: 9.5,
      h: 0.4,
      fontFace: FONT,
      fontSize: 15,
      color: COLORS.muted,
    });
    const rows: PptxGenJS.TableRow[] = [
      [
        { text: 'Tiêu chí', options: { bold: true, fill: { color: COLORS.slateSoft }, color: COLORS.ink } },
        { text: 'Từ điển / Google Lens', options: { bold: true, fill: { color: COLORS.slateSoft }, color: COLORS.muted } },
        { text: 'App flashcard cũ', options: { bold: true, fill: { color: COLORS.slateSoft }, color: COLORS.muted } },
        { text: brand, options: { bold: true, fill: { color: COLORS.blue }, color: COLORS.white } },
      ],
      ...PITCH_COMPARE_ROWS.map((r) => [
        { text: r.criterion, options: { bold: true, color: COLORS.ink } },
        { text: r.lens, options: { color: COLORS.muted } },
        { text: r.flashcard, options: { color: COLORS.muted } },
        { text: r.ours, options: { bold: true, fill: { color: COLORS.blueSoft }, color: COLORS.ink } },
      ]),
    ];
    s.addTable(rows, {
      x: 0.65,
      y: 2.5,
      w: 12.03,
      colW: [3.2, 2.75, 2.75, 3.33],
      rowH: 0.68,
      fontFace: FONT,
      fontSize: 13,
      border: { type: 'solid', color: COLORS.border, pt: 0.75 },
      valign: 'middle',
      margin: [0.12, 0.16, 0.12, 0.16],
    });
    s.addText('Dịch là để hiểu trong 1 giây — học theo ngữ cảnh thật là để nhớ và nói được lâu dài.', {
      x: 0.65,
      y: 6.0,
      w: 11.8,
      h: 0.42,
      fontFace: FONT,
      fontSize: 14,
      bold: true,
      color: COLORS.blue,
    });
    addNotes(s, meta, custom);
  }

  // --- SLIDE 06: KHÁCH HÀNG & HƯỚNG ĐI (Tôi) ---
  {
    const meta = byId.get('roadmap_biz')!;
    const s = pptx.addSlide();
    addSlideChrome(
      s,
      '06',
      meta.sectionLabel,
      resolveSpeakerLabel(meta.speakerRole, custom.speakerAName, custom.speakerBName),
      brand,
      `06 / ${totalLabel}`,
    );
    s.addText(meta.title, {
      x: 0.65,
      y: 1.05,
      w: 11.8,
      h: 0.7,
      fontFace: FONT,
      fontSize: 28,
      bold: true,
      color: COLORS.ink,
    });
    s.addText('Lộ trình phát triển (Phần mềm trước, thiết bị sau)', {
      x: 0.65,
      y: 1.9,
      w: 5.8,
      h: 0.35,
      fontFace: FONT,
      fontSize: 15,
      bold: true,
      color: COLORS.blue,
    });
    const stages = [
      '1. Hiện tại: Web chạy trên điện thoại & máy tính (Camera AI + Lumi + Hoạt họa + Hualo Video).',
      '2. Tiếp theo: Cho 10–20 học sinh & giáo viên dùng thử thật để đo độ hứng thú và phí AI.',
      '3. Dài hạn: Thiết bị camera cầm tay không mạng xã hội để phụ huynh yên tâm.',
    ];
    stages.forEach((line, i) => {
      s.addText(line, {
        x: 0.65,
        y: 2.38 + i * 0.64,
        w: 5.8,
        h: 0.58,
        fontFace: FONT,
        fontSize: 12.5,
        color: COLORS.body,
      });
    });
    if (handImg) {
      s.addImage({ data: handImg, x: 0.65, y: 4.35, w: 2.75, h: 2.1, rounding: true });
    }
    if (pocketImg) {
      s.addImage({ data: pocketImg, x: 3.6, y: 4.35, w: 2.75, h: 2.1, rounding: true });
    }
    s.addShape('rect', {
      x: 6.75,
      y: 1.9,
      w: 5.93,
      h: 4.55,
      fill: { color: COLORS.bgLight },
      line: { color: COLORS.border, width: 1 },
    });
    const bizBlocks = [
      ['Ai là người trả tiền?', custom.targetCustomer],
      ['Giá bán dự kiến', custom.pricingNote],
      ['Chi phí vận hành hiện tại', 'Chưa tốn chi phí sản xuất phần cứng. Chi phí chính là gọi AI và lưu trữ đám mây — sẽ đo lại khi có người dùng thử thật.'],
      ['Cách tránh lỗ phí AI', 'Giới hạn lượt quét miễn phí mỗi ngày và dùng lại bộ từ điển đã lưu trước khi gọi AI mới.'],
    ];
    bizBlocks.forEach(([h, b], i) => {
      const by = 2.12 + i * 1.05;
      s.addText(h, {
        x: 7.05,
        y: by,
        w: 5.35,
        h: 0.3,
        fontFace: FONT,
        fontSize: 13.5,
        bold: true,
        color: COLORS.ink,
      });
      s.addText(b, {
        x: 7.05,
        y: by + 0.3,
        w: 5.35,
        h: 0.65,
        fontFace: FONT,
        fontSize: 11.8,
        color: COLORS.body,
      });
    });
    addNotes(s, meta, custom);
  }

  // --- SLIDE 07: KẾT QUẢ ĐO THẬT & KẾ HOẠCH (Tôi) ---
  {
    const meta = byId.get('plan_close')!;
    const s = pptx.addSlide();
    addSlideChrome(
      s,
      '07',
      meta.sectionLabel,
      resolveSpeakerLabel(meta.speakerRole, custom.speakerAName, custom.speakerBName),
      brand,
      `07 / ${totalLabel}`,
    );
    s.addText(meta.title, {
      x: 0.65,
      y: 1.05,
      w: 7.35,
      h: 0.85,
      fontFace: FONT,
      fontSize: 27,
      bold: true,
      color: COLORS.ink,
    });
    const metrics = [
      ['118/118', 'Test tự động đạt'],
      ['5/5', '1 vật (1,6–2,9s)'],
      ['5/5', 'Cảnh đủ 4 vật'],
      ['3,2s', 'OCR trang sách*'],
    ];
    metrics.forEach(([num, lbl], i) => {
      const mx = 0.65 + i * 1.84;
      s.addShape('rect', {
        x: mx,
        y: 2.02,
        w: 1.72,
        h: 0.96,
        fill: { color: COLORS.bgLight },
        line: { color: COLORS.border, width: 1 },
      });
      s.addText(num, {
        x: mx + 0.1,
        y: 2.15,
        w: 1.52,
        h: 0.38,
        fontFace: FONT,
        fontSize: 18,
        bold: true,
        color: COLORS.blue,
      });
      s.addText(lbl, {
        x: mx + 0.1,
        y: 2.54,
        w: 1.52,
        h: 0.32,
        fontFace: FONT,
        fontSize: 10.5,
        color: COLORS.body,
      });
    });
    s.addText('*Đo ngày 27/12/2026 trên bộ ảnh mẫu nội bộ. Ghi nhận 1 ca ảnh biểu đồ ít chữ phản hồi chậm (143,8s) → ưu tiên sửa ngay.', {
      x: 0.65,
      y: 3.06,
      w: 7.2,
      h: 0.42,
      fontFace: FONT,
      fontSize: 10,
      color: COLORS.muted,
    });
    const plans = [
      ['Tháng 1 – 2', 'Sửa lỗi OCR chậm, cho 10–20 học sinh & giáo viên dùng thử thật và đo tỷ lệ quay lại học.'],
      ['Tháng 3 – 4', 'Đo chi phí AI thật trên từng người dùng và khảo sát mức giá phù hợp.'],
      ['Tháng 5 – 6', 'Thiết kế mẫu camera cầm tay đầu tiên & chạy thử tại 1–2 lớp học nhỏ.'],
    ];
    plans.forEach(([p, d], i) => {
      const py = 3.65 + i * 0.72;
      s.addText(p, {
        x: 0.65,
        y: py,
        w: 1.55,
        h: 0.36,
        fontFace: FONT,
        fontSize: 12.5,
        bold: true,
        color: COLORS.blue,
      });
      s.addText(d, {
        x: 2.25,
        y: py,
        w: 5.55,
        h: 0.62,
        fontFace: FONT,
        fontSize: 12.5,
        color: COLORS.body,
      });
    });
    s.addText(`${custom.teamName}  ·  ${custom.membersLine}`, {
      x: 0.65,
      y: 5.98,
      w: 7.1,
      h: 0.45,
      fontFace: FONT,
      fontSize: 11,
      color: COLORS.muted,
    });
    if (brandImg) {
      s.addImage({
        data: brandImg,
        x: 8.2,
        y: 1.15,
        w: 4.48,
        h: 5.25,
        rounding: true,
      });
    }
    addNotes(s, meta, custom);
  }

  // --- SLIDE 08: SLIDE TỔNG KẾT DUY NHẤT (1-SLIDE PITCH) ---
  {
    const meta = byId.get('one_pager')!;
    const s = pptx.addSlide();
    addSlideChrome(
      s,
      '08',
      meta.sectionLabel,
      resolveSpeakerLabel(meta.speakerRole, custom.speakerAName, custom.speakerBName),
      brand,
      `08 / ${totalLabel}`,
    );
    s.addText(`${brand} — Tất cả trong một trang trình bày`, {
      x: 0.65,
      y: 0.98,
      w: 8.9,
      h: 0.65,
      fontFace: FONT,
      fontSize: 28,
      bold: true,
      color: COLORS.ink,
    });
    s.addText('Chụp đồ vật thật → Đổi thành hình hoạt họa dễ nhớ (ảnh gốc ở góc nhỏ) → Học qua Hualo Video song ngữ & ôn tập lặp lại.', {
      x: 0.65,
      y: 1.62,
      w: 8.8,
      h: 0.5,
      fontFace: FONT,
      fontSize: 13.5,
      color: COLORS.body,
    });
    if (scanImg) {
      s.addImage({
        data: scanImg,
        x: 9.75,
        y: 0.98,
        w: 2.93,
        h: 1.75,
        rounding: true,
      });
    }
    const cols = [
      {
        title: '01 · Vấn đề & Khác biệt',
        body: 'Học từ nhưng gặp ngoài đời vẫn quên; cầm điện thoại học dễ xao nhãng.\n\nKhác app dịch chỉ tra 1 giây: biến đồ vật thật thành bài học khép kín nhớ lâu.',
      },
      {
        title: '02 · Sản phẩm đã chạy',
        body: '• Camera AI + Lumi sống trong khung.\n• Ảnh hoạt họa nền màu (giữ Ảnh gốc ở góc nhỏ để mở lại).\n• Hualo Video song ngữ + IPA.\n• Ôn tập FSRS & đồng bộ Cloud.',
      },
      {
        title: '03 · Số đo thật (27/12/2026)',
        body: '• 118/118 kiểm thử tự động đạt.\n• 5/5 ảnh 1 vật (1,6–2,9s).\n• 5/5 ảnh cảnh đủ 4 vật.\n• OCR sách 3,2s (1 ca biểu đồ chậm 143,8s → ưu tiên sửa).',
      },
      {
        title: '04 · Khách hàng & Kế hoạch',
        body: 'Đầu tiên: trung tâm Anh ngữ → phụ huynh & cá nhân → thiết bị cầm tay không xao nhãng.\n\n1. Thử 10–20 người thật.\n2. Đo phí AI & chốt giá.\n3. Thử lớp học nhỏ.',
      },
    ];
    cols.forEach((c, i) => {
      const cx = 0.65 + i * 3.06;
      s.addShape('rect', {
        x: cx,
        y: 2.95,
        w: 2.9,
        h: 3.12,
        fill: { color: COLORS.bgLight },
        line: { color: COLORS.border, width: 1 },
      });
      s.addText(c.title, {
        x: cx + 0.18,
        y: 3.12,
        w: 2.54,
        h: 0.42,
        fontFace: FONT,
        fontSize: 12.5,
        bold: true,
        color: COLORS.blue,
      });
      s.addText(c.body, {
        x: cx + 0.18,
        y: 3.6,
        w: 2.54,
        h: 2.3,
        fontFace: FONT,
        fontSize: 11.2,
        color: COLORS.body,
      });
    });
    s.addText(`“Dịch là để hiểu 1 giây — học qua hình hoạt họa & ngữ cảnh thật mới là để nhớ lâu.”   ·   ${custom.teamName}`, {
      x: 0.65,
      y: 6.32,
      w: 12.0,
      h: 0.42,
      fontFace: FONT,
      fontSize: 12.5,
      bold: true,
      color: COLORS.ink,
    });
    addNotes(s, meta, custom);
  }

  // --- OPTIONAL BACKUP SLIDES (P1 & P2) ---
  if (includeBackup) {
    {
      const meta = byId.get('mvp')!;
      const s = pptx.addSlide();
      addSlideChrome(s, 'P1', meta.sectionLabel, 'Dự phòng phản biện', brand, `09 / ${totalLabel}`);
      s.addText(meta.title, {
        x: 0.65,
        y: 1.1,
        w: 11.5,
        h: 0.72,
        fontFace: FONT,
        fontSize: 30,
        bold: true,
        color: COLORS.ink,
      });
      PITCH_MVP_MODULES.forEach((mod, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const mx = 0.65 + col * 6.18;
        const my = 2.2 + row * 1.95;
        s.addShape('rect', {
          x: mx,
          y: my,
          w: 5.85,
          h: 1.6,
          fill: { color: COLORS.bgLight },
          line: { color: COLORS.border, width: 1 },
        });
        s.addText(mod.title, {
          x: mx + 0.3,
          y: my + 0.25,
          w: 5.25,
          h: 0.4,
          fontFace: FONT,
          fontSize: 17,
          bold: true,
          color: COLORS.ink,
        });
        s.addText(mod.summary, {
          x: mx + 0.3,
          y: my + 0.72,
          w: 5.25,
          h: 0.68,
          fontFace: FONT,
          fontSize: 13,
          color: COLORS.body,
        });
      });
      s.addText('Nền tảng: Web app cài đặt lên màn hình chính iPhone / Android (PWA) · Đồng bộ Google & Firestore · Sáng / Tối.', {
        x: 0.65,
        y: 6.12,
        w: 11.8,
        h: 0.4,
        fontFace: FONT,
        fontSize: 12,
        color: COLORS.muted,
      });
      addNotes(s, meta, custom);
    }

    {
      const meta = byId.get('qa')!;
      const s = pptx.addSlide();
      addSlideChrome(s, 'P2', meta.sectionLabel, 'Dự phòng phản biện', brand, `10 / ${totalLabel}`);
      s.addText(meta.title, {
        x: 0.65,
        y: 1.0,
        w: 11.5,
        h: 0.62,
        fontFace: FONT,
        fontSize: 28,
        bold: true,
        color: COLORS.ink,
      });
      PITCH_QA_ITEMS.slice(0, 6).forEach((q, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const qx = 0.65 + col * 6.18;
        const qy = 1.85 + row * 1.58;
        s.addText(q.question, {
          x: qx,
          y: qy,
          w: 5.8,
          h: 0.42,
          fontFace: FONT,
          fontSize: 13,
          bold: true,
          color: COLORS.blue,
        });
        s.addText(q.shortAnswer, {
          x: qx,
          y: qy + 0.44,
          w: 5.8,
          h: 0.88,
          fontFace: FONT,
          fontSize: 12,
          color: COLORS.body,
        });
      });
      addNotes(s, meta, custom);
    }
  }

  const filename = `${brand.toLowerCase()}-pitch-deck-4m30.pptx`;
  await pptx.writeFile({ fileName: filename });
  return filename;
}
