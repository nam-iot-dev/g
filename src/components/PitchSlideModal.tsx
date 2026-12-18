import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  Camera,
  Cpu,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageCircle,
  Printer,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { speakWithSyncedSubtitles } from '../utils/speech';

interface PitchSlideModalProps {
  open: boolean;
  onClose: () => void;
  onNotifyInfo?: (text: string) => void;
}

interface SlideDemoObject {
  id: string;
  word: string;
  phonetic: string;
  meaningVi: string;
  sentenceEn: string;
  sentenceVi: string;
  highlightWord: string;
  box: { top: string; left: string; width: string; height: string };
}

const SLIDE_DEMO_OBJECTS: SlideDemoObject[] = [
  {
    id: 'lamp',
    word: 'Desk lamp',
    phonetic: '/desk læmp/',
    meaningVi: 'Đèn bàn học',
    sentenceEn: 'The white desk lamp shines over the study table.',
    sentenceVi: 'Chiếc đèn bàn màu trắng chiếu sáng trên bàn học.',
    highlightWord: 'lamp',
    box: { top: '11%', left: '7%', width: '41%', height: '55%' },
  },
  {
    id: 'notebook',
    word: 'Notebook',
    phonetic: '/ˈnəʊt.bʊk/',
    meaningVi: 'Quyển sổ tay',
    sentenceEn: 'The yellow notebook lies open on the wooden desk.',
    sentenceVi: 'Quyển sổ tay màu vàng đang mở trên bàn gỗ.',
    highlightWord: 'notebook',
    box: { top: '63%', left: '27%', width: '45%', height: '24%' },
  },
  {
    id: 'pen',
    word: 'Fountain pen',
    phonetic: '/ˈfaʊn.tɪn pen/',
    meaningVi: 'Bút máy',
    sentenceEn: 'A brown fountain pen rests beside the notebook.',
    sentenceVi: 'Một cây bút máy màu nâu đặt cạnh quyển sổ tay.',
    highlightWord: 'pen',
    box: { top: '67%', left: '71%', width: '10%', height: '17%' },
  },
  {
    id: 'mug',
    word: 'Coffee mug',
    phonetic: '/ˈkɒf.i mʌɡ/',
    meaningVi: 'Cốc gốm uống cà phê',
    sentenceEn: 'A ceramic coffee mug sits on a wooden coaster.',
    sentenceVi: 'Chiếc cốc gốm đặt trên miếng lót ly bằng gỗ.',
    highlightWord: 'mug',
    box: { top: '53%', left: '77%', width: '17%', height: '22%' },
  },
];

const ROADMAP_STAGES = [
  { step: '01', label: 'Chụp & nhãn gọn', active: true },
  { step: '02', label: 'Quay tại chỗ', active: false },
  { step: '03', label: 'Hội thoại Lumi', active: false },
  { step: '04', label: 'AI-Dex cầm tay', active: false },
  { step: '05', label: 'Du lịch di động', active: false },
];

const SLIDE_W = 1536;
const SLIDE_H = 864;

export function PitchSlideModal({ open, onClose, onNotifyInfo }: PitchSlideModalProps) {
  const slideRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stopSpeechRef = useRef<(() => void) | null>(null);

  const [scale, setScale] = useState(0.75);
  const [selectedId, setSelectedId] = useState<string>('notebook');
  const [spokenWordIdx, setSpokenWordIdx] = useState<number>(2);
  const [exporting, setExporting] = useState<'pdf' | 'png' | null>(null);

  const activeObj =
    SLIDE_DEMO_OBJECTS.find((item) => item.id === selectedId) ?? SLIDE_DEMO_OBJECTS[1];

  useEffect(() => {
    if (!open) return;
    const updateScale = () => {
      const vw = Math.max(320, window.innerWidth - 48);
      const vh = Math.max(240, window.innerHeight - 136);
      const next = Math.min(vw / SLIDE_W, vh / SLIDE_H, 1);
      setScale(Number(next.toFixed(4)));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [open]);

  useEffect(() => {
    if (!open) {
      stopSpeechRef.current?.();
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stopSpeechRef.current?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handlePlayPreviewSentence = () => {
    stopSpeechRef.current?.();
    setSpokenWordIdx(0);
    stopSpeechRef.current = speakWithSyncedSubtitles(
      activeObj.sentenceEn,
      0.92,
      (idx) => {
        if (idx >= 0) setSpokenWordIdx(idx);
      },
      {
        onEnd: () => {
          const words = activeObj.sentenceEn.split(/\s+/);
          const defaultIdx = words.findIndex((w) =>
            w.toLowerCase().includes(activeObj.highlightWord.toLowerCase()),
          );
          setSpokenWordIdx(defaultIdx >= 0 ? defaultIdx : 2);
        },
        onError: () => onNotifyInfo?.('Thiết bị hiện chưa hỗ trợ đọc giọng nói.'),
      },
    );
  };

  const captureSlidePng = async (): Promise<string> => {
    if (!slideRef.current) throw new Error('Slide not mounted');
    return toPng(slideRef.current, {
      cacheBust: true,
      pixelRatio: 2,
      width: SLIDE_W,
      height: SLIDE_H,
      backgroundColor: '#FFFFFF',
      style: {
        transform: 'none',
        transformOrigin: 'top left',
        margin: '0',
      },
    });
  };

  const handleDownloadPdf = async () => {
    setExporting('pdf');
    try {
      const dataUrl = await captureSlidePng();
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'in',
        format: [16, 9],
        compress: true,
      });
      pdf.addImage(dataUrl, 'PNG', 0, 0, 16, 9, undefined, 'FAST');
      pdf.save('LinguaLens_Zeroo_P-Innovation_2027.pdf');
      onNotifyInfo?.('Đã tải xuống slide PDF 16:9 (LinguaLens_Zeroo_P-Innovation_2027.pdf).');
    } catch {
      onNotifyInfo?.('Không xuất được PDF tự động. Bạn có thể bấm "In / Lưu Vector PDF".');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPng = async () => {
    setExporting('png');
    try {
      const dataUrl = await captureSlidePng();
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = 'LinguaLens_Zeroo_P-Innovation_2027_16x9.png';
      a.click();
      onNotifyInfo?.('Đã tải xuống ảnh slide 16:9 độ phân giải cao (3072×1728 px).');
    } catch {
      onNotifyInfo?.('Không xuất được ảnh PNG lúc này.');
    } finally {
      setExporting(null);
    }
  };

  const handlePrintVectorPdf = () => {
    document.body.classList.add('printing-pitch-slide');
    const cleanup = () => {
      document.body.classList.remove('printing-pitch-slide');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
    }, 60);
  };

  const sentenceWords = activeObj.sentenceEn.split(/\s+/);

  return (
    <div
      data-pitch-slide-portal="true"
      role="dialog"
      aria-modal="true"
      aria-label="Slide giới thiệu dự án LinguaLens — P-Innovation 2027"
      className="fixed inset-0 z-50 bg-[#0B1120]/92 backdrop-blur-sm flex flex-col"
    >
      {/* Interactive Export Toolbar */}
      <div
        data-pitch-slide-toolbar="true"
        className="px-4 sm:px-6 py-3 bg-[#0F172A] border-b border-white/10 text-white flex flex-wrap items-center justify-between gap-3 shrink-0"
      >
        <div className="min-w-0">
          <p className="text-[15px] font-bold tracking-tight text-white truncate">
            Slide P-Innovation 2027 · LinguaLens (Đội Zeroo)
          </p>
          <p className="text-[12px] text-[#94A3B8]">
            Chuẩn 16:9 (16×9 in) · Tiêu đề 34.5pt · Đầu mục 22.5pt · Nội dung chính 19pt (đạt chuẩn ≥ 18pt)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleDownloadPdf()}
            className="min-h-[40px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {exporting === 'pdf' ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Tải file PDF (16:9)</span>
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={handlePrintVectorPdf}
            className="min-h-[40px] px-3.5 rounded-xl bg-white/10 hover:bg-white/18 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>In / Lưu Vector PDF</span>
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleDownloadPng()}
            className="min-h-[40px] px-3.5 rounded-xl bg-white/10 hover:bg-white/18 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <ImageIcon className="w-4 h-4" aria-hidden="true" />
            <span>Tải PNG 4K</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình xem slide"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scaled 16:9 Slide Viewport */}
      <div
        ref={viewportRef}
        data-pitch-slide-viewport="true"
        className="flex-1 overflow-auto flex items-center justify-center p-4 sm:p-6"
      >
        <div
          style={{
            width: `${SLIDE_W * scale}px`,
            height: `${SLIDE_H * scale}px`,
          }}
          className="relative shrink-0"
        >
          {/* Exact 1536x864 (16in x 9in @ 96dpi -> 1pt = 1.333px) Slide Canvas */}
          <div
            ref={slideRef}
            data-pitch-slide-scaler="true"
            style={{
              width: `${SLIDE_W}px`,
              height: `${SLIDE_H}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className="bg-[#FFFFFF] text-[#0F172A] rounded-xl shadow-2xl overflow-hidden grid grid-cols-12 border border-[#E2E8F0]"
          >
            {/* LEFT HALF (6/12 = 50%) — THUYẾT MINH DỰ ÁN (NỘI DUNG 19pt, TIÊU ĐỀ 22.5–34.5pt) */}
            <div className="col-span-6 h-full px-[36px] py-[26px] flex flex-col justify-between bg-[#FFFFFF] border-r border-[#E2E8F0]">
              {/* Header: Project Name & Clear 1-Sentence Product Identity */}
              <header className="space-y-[4px]">
                <p className="text-[24px] font-semibold text-[#2563EB]">
                  P-Innovation 2027 · Đội Zeroo · Ứng dụng học tiếng Anh qua camera
                </p>

                <div className="flex items-baseline gap-3.5 flex-wrap">
                  <h1 className="font-display-serif text-[46px] font-bold leading-[1.06] tracking-tight text-[#0F172A]">
                    LinguaLens
                  </h1>
                  <span className="text-[25.5px] font-semibold text-[#1E293B]">
                    Học tiếng Anh với mọi thứ thu vào tầm mắt
                  </span>
                </div>
              </header>

              {/* 1. Vấn đề thực tiễn */}
              <section className="space-y-[6px] pt-[10px] border-t border-[#E2E8F0]">
                <h2 className="font-display-serif text-[30px] font-bold leading-[1.16] text-[#0F172A]">
                  1. Vấn đề thực tiễn
                </h2>
                <ul className="space-y-[6px] text-[25.5px] leading-[1.28] text-[#1E293B]">
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-[#2563EB] shrink-0">•</span>
                    <span>
                      Gặp đồ vật chưa biết tên phải mở app dịch, gõ từng từ — vừa bất tiện vừa{' '}
                      <strong className="font-semibold text-[#0F172A]">ngắt mạch học</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-[#2563EB] shrink-0">•</span>
                    <span>
                      Học qua sách vở và bài đọc lặp lại khô khan khiến{' '}
                      <strong className="font-semibold text-[#0F172A]">
                        trẻ em nhanh chán, khó tập trung
                      </strong>
                      .
                    </span>
                  </li>
                </ul>
              </section>

              {/* 2. Giải pháp & Chức năng chính */}
              <section className="space-y-[6px] pt-[10px] border-t border-[#E2E8F0]">
                <h2 className="font-display-serif text-[30px] font-bold leading-[1.16] text-[#0F172A]">
                  2. Giải pháp · Ứng dụng di động LinguaLens
                </h2>
                <ul className="space-y-[6px] text-[25.5px] leading-[1.28] text-[#1E293B]">
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-[#2563EB] shrink-0">•</span>
                    <span>
                      <strong className="font-semibold text-[#0F172A]">
                        Chụp &amp; khoanh nhãn gọn:
                      </strong>{' '}
                      Chụp vật xung quanh, khoanh và hiện từ tiếng Anh (giới hạn nhãn tránh rối).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-[#2563EB] shrink-0">•</span>
                    <span>
                      <strong className="font-semibold text-[#0F172A]">
                        Chạm xem lớn &amp; phụ đề:
                      </strong>{' '}
                      Hiện to từ, phiên âm, nghĩa Việt, câu theo khung cảnh, đọc to kèm phụ đề chạy.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-[#2563EB] shrink-0">•</span>
                    <span>
                      <strong className="font-semibold text-[#0F172A]">
                        Hơn hẳn máy dịch nhãn:
                      </strong>{' '}
                      Có <strong className="font-semibold text-[#2563EB]">linh vật Lumi</strong>{' '}
                      gợi ý hội thoại theo cảnh, tiến tới quay nhận diện tại chỗ.
                    </span>
                  </li>
                </ul>
              </section>

              {/* 3. Đối tượng & Hướng phát triển */}
              <section className="space-y-[6px] pt-[10px] border-t border-[#E2E8F0]">
                <h2 className="font-display-serif text-[30px] font-bold leading-[1.16] text-[#0F172A]">
                  3. Đối tượng &amp; Hướng phát triển
                </h2>
                <ul className="space-y-[6px] text-[25.5px] leading-[1.28] text-[#1E293B]">
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-[#2563EB] shrink-0">•</span>
                    <span>
                      <strong className="font-semibold text-[#0F172A]">Trung tâm Anh ngữ</strong>{' '}
                      trả phí để học sinh thực hành; mở rộng phụ huynh &amp; người tự học.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-[#2563EB] shrink-0">•</span>
                    <span>
                      Hoàn thiện app trước, sau phát triển{' '}
                      <strong className="font-semibold text-[#2563EB]">
                        thiết bị cầm tay riêng
                      </strong>{' '}
                      giúp trẻ học tập trung ngoài điện thoại.
                    </span>
                  </li>
                </ul>
              </section>
            </div>

            {/* RIGHT HALF (6/12 = 50%) — MINH HỌA TRỰC QUAN */}
            <div className="col-span-6 h-full px-[34px] py-[26px] bg-[#F8FAFC] flex flex-col justify-between">
              {/* Top Label */}
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display-serif text-[30px] font-bold leading-[1.16] text-[#0F172A]">
                  Minh họa luồng học &amp; Thiết bị dự kiến
                </h2>
                <span className="text-[24px] font-semibold text-[#2563EB] whitespace-nowrap">
                  Chạm nhãn
                </span>
              </div>

              {/* Dual App Mockup Stage */}
              <div className="grid grid-cols-12 gap-[18px] items-stretch">
                {/* Screen 1: Camera Scene + Max 4 Bounding Boxes */}
                <div className="col-span-6 bg-[#0F172A] rounded-[22px] p-[12px] border-[4px] border-[#1E293B] shadow-lg flex flex-col justify-between space-y-[8px]">
                  <div className="flex items-center justify-between text-white px-1">
                    <span className="text-[15px] font-bold tracking-tight inline-flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-[#60A5FA]" aria-hidden="true" />
                      <span>1. Thu vào tầm mắt</span>
                    </span>
                    <span className="text-[14px] font-medium text-[#93C5FD]">Giới hạn 4 nhãn</span>
                  </div>

                  <div className="relative w-full aspect-[4/3] rounded-[14px] overflow-hidden bg-[#1E293B]">
                    <img
                      src="/src/assets/images/hualo_desk_scene_1796658024771.jpg"
                      alt="Minh họa chụp khung cảnh bàn học LinguaLens"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {SLIDE_DEMO_OBJECTS.map((obj) => {
                      const active = obj.id === activeObj.id;
                      return (
                        <button
                          key={obj.id}
                          type="button"
                          onClick={() => {
                            setSelectedId(obj.id);
                            const words = obj.sentenceEn.split(/\s+/);
                            const idx = words.findIndex((w) =>
                              w.toLowerCase().includes(obj.highlightWord.toLowerCase()),
                            );
                            setSpokenWordIdx(idx >= 0 ? idx : 2);
                          }}
                          style={obj.box}
                          className={`absolute rounded-lg transition-all cursor-pointer ${
                            active
                              ? 'border-[3px] border-[#60A5FA] bg-[#2563EB]/20 shadow-[0_0_0_2px_rgba(37,99,235,0.4)]'
                              : 'border-[2px] border-white/85 bg-black/10 hover:bg-[#2563EB]/15'
                          }`}
                        >
                          <span
                            className={`absolute -top-[14px] left-[4px] px-[8px] py-[2px] rounded-[6px] text-[14px] font-bold whitespace-nowrap shadow ${
                              active ? 'bg-[#2563EB] text-white' : 'bg-[#0F172A]/90 text-white'
                            }`}
                          >
                            {obj.word}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-[15px] text-[#CBD5E1] px-1 leading-snug">
                    Khoanh gọn vật trọng tâm, giữ tầm nhìn thoáng để học sinh tập trung tối đa.
                  </p>
                </div>

                {/* Screen 2: Tap Word -> Large Card + Lumi Guide + Synced Parallel Subtitles */}
                <div className="col-span-6 bg-[#FFFFFF] rounded-[22px] p-[16px] border-[4px] border-[#0F172A] shadow-lg flex flex-col justify-between space-y-[8px]">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-[8px]">
                    <span className="text-[15px] font-bold text-[#2563EB] inline-flex items-center gap-1.5">
                      <Layers className="w-4 h-4" aria-hidden="true" />
                      <span>2. Xem lớn &amp; Đọc</span>
                    </span>
                    <button
                      type="button"
                      onClick={handlePlayPreviewSentence}
                      className="px-[10px] py-[5px] rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                      <span>Đọc to</span>
                    </button>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-[3px] min-w-0">
                      <div className="font-display-serif text-[32px] font-bold leading-tight text-[#0F172A]">
                        {activeObj.word}
                      </div>
                      <div className="text-[17px] font-mono font-medium text-[#2563EB]">
                        {activeObj.phonetic}
                      </div>
                      <div className="text-[21px] font-bold text-[#0F172A]">
                        {activeObj.meaningVi}
                      </div>
                    </div>

                    <div className="flex flex-col items-center shrink-0">
                      <img
                        src="/src/assets/images/lumi_friendly_avatar_1796697608595.jpg"
                        alt="Linh vật Lumi thân thiện đồng hành trong LinguaLens"
                        referrerPolicy="no-referrer"
                        className="w-[58px] h-[58px] rounded-2xl object-cover border border-[#2563EB]/25 bg-[#EFF6FF]"
                      />
                      <span className="text-[12px] font-semibold text-[#2563EB] mt-0.5">
                        Lumi AI
                      </span>
                    </div>
                  </div>

                  <div className="rounded-[14px] bg-[#F1F5F9] p-[11px] space-y-[5px] border border-[#E2E8F0]">
                    <p className="text-[13px] font-semibold uppercase tracking-[0.05em] text-[#475569]">
                      Câu đúng khung cảnh · Phụ đề song song
                    </p>
                    <p className="text-[17px] font-semibold leading-[1.35] text-[#0F172A]">
                      {sentenceWords.map((w, idx) => (
                        <span
                          key={`${activeObj.id}-${idx}`}
                          className={`inline-block mr-[5px] px-[4px] rounded ${
                            idx === spokenWordIdx ? 'bg-[#2563EB] text-white' : ''
                          }`}
                        >
                          {w}
                        </span>
                      ))}
                    </p>
                    <p className="text-[15px] text-[#475569] leading-snug">
                      {activeObj.sentenceVi}
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Section: Roadmap + Future Handheld Concept Mockup */}
              <div className="bg-[#FFFFFF] rounded-[20px] border border-[#E2E8F0] p-[14px] grid grid-cols-12 gap-[14px] items-center">
                <div className="col-span-7 space-y-[8px]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display-serif text-[21px] font-bold text-[#0F172A] inline-flex items-center gap-2">
                      <Cpu className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
                      <span>Lộ trình phát triển sản phẩm</span>
                    </h3>
                  </div>

                  <div className="grid grid-cols-5 gap-[6px]">
                    {ROADMAP_STAGES.map((stage) => (
                      <div
                        key={stage.step}
                        className={`rounded-xl p-[7px] border ${
                          stage.active
                            ? 'bg-[#EFF6FF] border-[#2563EB]/40'
                            : 'bg-[#F8FAFC] border-[#E2E8F0]'
                        }`}
                      >
                        <p
                          className={`text-[13px] font-mono font-bold ${
                            stage.active ? 'text-[#2563EB]' : 'text-[#64748B]'
                          }`}
                        >
                          GĐ {stage.step}
                        </p>
                        <p className="text-[14px] font-semibold leading-tight text-[#0F172A] mt-0.5">
                          {stage.label}
                        </p>
                      </div>
                    ))}
                  </div>

                  <p className="text-[15.5px] text-[#1E293B] leading-snug flex items-start gap-2">
                    <MessageCircle className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong className="font-semibold text-[#0F172A]">
                        Thiết bị LinguaLens dự kiến:
                      </strong>{' '}
                      Tích hợp camera nhận diện và linh vật Lumi đồng hành, tách khỏi điện thoại để
                      trẻ học tập trung (đang ở bước thiết kế ý tưởng).
                    </span>
                  </p>
                </div>

                <div className="col-span-5 space-y-[5px]">
                  <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#F1F5F9] border border-[#E2E8F0]">
                    <img
                      src="/src/assets/images/hualo_dex_handheld_v3_1796697607679.jpg"
                      alt="Mô hình thiết bị LinguaLens cầm tay dự kiến cùng linh vật Lumi"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-[14px] font-semibold text-center text-[#0F172A]">
                    Mô hình thiết bị dự kiến (GĐ 4)
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
