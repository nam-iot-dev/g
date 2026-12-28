import ecosystemHeroDesk from '../assets/images/ecosystem_hero_desk_1797847204754.jpg';
import hualolendCameraScan from '../assets/images/hualolend_camera_scan_1797848335496.jpg';
import dexDeskScannerScene from '../assets/images/dex_desk_scanner_scene_1797778666868.jpg';
import extensionStudioScene from '../assets/images/extension_studio_scene_1797847208067.jpg';
import hualolendPdfReading from '../assets/images/hualolend_pdf_reading_1797848335738.jpg';
import hualoDexHandheldV3 from '../assets/images/hualo_dex_handheld_v3_1796697607679.jpg';
import hualolendPocketCam from '../assets/images/hualolend_pocket_cam_1797930871688.jpg';
import hualolendDeskBrand from '../assets/images/hualolend_desk_brand_1797930891395.jpg';
import type { PitchQaItem, SpeakerRole } from '../utils/pitchDeckLogic';

export type PitchSlideId =
  | 'cover'
  | 'problem'
  | 'solution'
  | 'demo'
  | 'compare'
  | 'roadmap_biz'
  | 'plan_close'
  | 'one_pager'
  | 'mvp'
  | 'qa';

export interface PitchSlideMeta {
  id: PitchSlideId;
  indexLabel: string;
  sectionLabel: string;
  title: string;
  subtitle: string;
  durationSec: number;
  includeInMain: boolean;
  speakerRole: SpeakerRole;
  handoffCue?: string;
  speakerScript: string;
  speakerTip: string;
}

export const PITCH_ASSETS = {
  ecosystemHeroDesk,
  hualolendCameraScan,
  dexDeskScannerScene,
  extensionStudioScene,
  hualolendPdfReading,
  hualoDexHandheldV3,
  hualolendPocketCam,
  hualolendDeskBrand,
};

export const DEMO_VIDEO_CUES: Array<{
  id: string;
  time: string;
  lineForFriend: string;
  actionForHost: string;
}> = [
  {
    id: 'cue-1',
    time: '00:00 – 00:20',
    lineForFriend: '“Mở app lên, chỉ cần chụp cái bàn hoặc đồ vật trước mặt là máy tự nhận ra từng món và hiện từ tiếng Anh kèm cách đọc.”',
    actionForHost: '{{SPEAKER_B}} bấm phát video — đoạn quay mở Camera AI & bấm chọn 2 vật.',
  },
  {
    id: 'cue-2',
    time: '00:20 – 00:40',
    lineForFriend: '“Có cả câu ví dụ tiếng Việt, đoạn mô tả cả bức ảnh và câu hỏi trắc nghiệm để mình nhớ từ ngay lúc đó.”',
    actionForHost: 'Đoạn quay mở tab Cả cảnh rồi bấm 1 câu trắc nghiệm nhanh.',
  },
  {
    id: 'cue-3',
    time: '00:40 – 01:00',
    lineForFriend: '“Từ nào đã học còn lưu chung với phần xem video có phụ đề song ngữ để ôn lại sau.”',
    actionForHost: 'Đoạn quay lướt nhanh sang tab Video rồi kết thúc, chuyển slide 05.',
  },
];

export const PITCH_SLIDES: PitchSlideMeta[] = [
  // ---- SLIDES 1–4: BẠN CÙNG ĐỘI (ngôn ngữ đời thường, cực dễ thuộc, không thuật ngữ khó) ----
  {
    id: 'cover',
    indexLabel: '01',
    sectionLabel: 'Mở đầu',
    title: '{{BRAND}}',
    subtitle: 'Chụp thế giới quanh bạn — học tiếng Anh ngay tại chỗ.',
    durationSec: 20,
    includeInMain: true,
    speakerRole: 'A',
    speakerScript:
      'Xin chào thầy cô và Ban Giám khảo. Hôm nay nhóm em giới thiệu {{BRAND}} (tên đăng ký cũ là {{LEGACY}}) — một ứng dụng giúp mình chụp đồ vật xung quanh để học tiếng Anh ngay tại chỗ.',
    speakerTip: 'Chỉ cần nói chậm, rõ và mỉm cười. Không cần giải thích kỹ thuật.',
  },
  {
    id: 'problem',
    indexLabel: '02',
    sectionLabel: 'Vấn đề',
    title: 'Học nhiều từ nhưng gặp ngoài đời vẫn quên',
    subtitle: 'Cách học quen thuộc thường tách rời khỏi cuộc sống hàng ngày.',
    durationSec: 30,
    includeInMain: true,
    speakerRole: 'A',
    speakerScript:
      'Nhiều người trong chúng ta học thuộc rất nhiều từ, nhưng ra ngoài nhìn thấy đồ vật thật lại không nhớ ra. Dùng app dịch thì xem xong là tắt ngay nên cũng mau quên. Còn với học sinh, cứ cầm điện thoại học là rất dễ bị cuốn vào mạng xã hội và game.',
    speakerTip: 'Đọc tự nhiên như đang kể chuyện quen thuộc của chính mình.',
  },
  {
    id: 'solution',
    indexLabel: '03',
    sectionLabel: 'Giải pháp',
    title: 'Chụp một lần — học đủ nghe, hiểu và nhớ ngay',
    subtitle: 'Đơn giản hóa việc học tiếng Anh qua 3 bước ngắn mỗi ngày.',
    durationSec: 35,
    includeInMain: true,
    speakerRole: 'A',
    speakerScript:
      'Vì vậy nhóm em làm {{BRAND}} với 3 bước rất đơn giản: bước một là chụp đồ vật thật quanh mình để xem từ vựng và ví dụ; bước hai là nghe đọc mẫu rồi làm nhanh câu hỏi để nhớ luôn; bước ba là lưu lại học cùng video có phụ đề tiếng Anh – tiếng Việt.',
    speakerTip: 'Giơ tay đếm nhẹ 1 – 2 – 3 theo đúng 3 bước trên màn hình là rất tự nhiên.',
  },
  {
    id: 'demo',
    indexLabel: '04',
    sectionLabel: 'Video Demo',
    title: 'Xem sản phẩm hoạt động thực tế',
    subtitle: 'Video quay sẵn ~60 giây tại nhà — tránh lỗi mạng khi trình bày.',
    durationSec: 60,
    includeInMain: true,
    speakerRole: 'A',
    handoffCue: '{{SPEAKER_B}} bấm nút phát video trên màn hình → sau video {{SPEAKER_B}} nhận mic trình bày slide 05, 06, 07.',
    speakerScript:
      'Đây là đoạn quay thực tế lúc dùng ứng dụng. Mở camera lên, chỉ cần chụp cái bàn là máy tự tách từng món và hiện từ kèm cách đọc. Sau đó có cả câu ví dụ, phần mô tả cả bức ảnh và câu trắc nghiệm nhỏ để nhớ ngay. Từ đã học còn gắn chung với phần xem video phụ đề song ngữ. Tiếp theo {{SPEAKER_B}} sẽ trình bày sâu hơn về điểm khác biệt, hướng phát triển và kế hoạch của nhóm ạ!',
    speakerTip: 'Mỗi đoạn 20 giây chỉ nói đúng 1 câu ngắn khớp với video đang chạy, xong mời {{SPEAKER_B}} nói tiếp.',
  },

  // ---- SLIDES 5–7: TÔI (người nắm rõ dự án, gánh phần chiến lược, kinh doanh & lộ trình) ----
  {
    id: 'compare',
    indexLabel: '05',
    sectionLabel: 'Khác biệt',
    title: 'Vì sao người học không chỉ dùng công cụ dịch?',
    subtitle: 'Nối giữa tra cứu tức thời ngoài đời và luyện phản xạ nhớ lâu dài.',
    durationSec: 35,
    includeInMain: true,
    speakerRole: 'B',
    speakerScript:
      'Cảm ơn {{SPEAKER_A}}. Điểm khác biệt cốt lõi của {{BRAND}} nằm ở vòng lặp học tập: Google Lens hay từ điển chỉ giúp dịch tạm trong 1 giây, còn ứng dụng flashcard truyền thống chỉ dạy bộ bài soạn sẵn. Chúng em kết nối cả hai — học từ chính ngữ cảnh thật của người dùng, luyện phản xạ ngay bằng trắc nghiệm và phát âm, rồi đồng bộ cùng video song ngữ, PDF và ôn tập lặp lại ngắt quãng FSRS.',
    speakerTip: 'Nhấn mạnh 1 câu: "Dịch là để hiểu ngay — học theo ngữ cảnh mới là để dùng được."',
  },
  {
    id: 'roadmap_biz',
    indexLabel: '06',
    sectionLabel: 'Khách hàng & Hướng đi',
    title: 'Phần mềm chạy trước — thiết bị riêng đi sau',
    subtitle: 'Dùng bản web để thử nghiệm ít tốn kém, rõ người trả tiền và trung thực về giá.',
    durationSec: 50,
    includeInMain: true,
    speakerRole: 'B',
    speakerScript:
      'Thay vì làm thiết bị phần cứng tốn kém ngay từ đầu, nhóm đi theo 2 chặng: hiện tại là ứng dụng web chạy trên điện thoại và máy tính để thử xem học sinh có thích và quay lại học không; khi đã ổn định mới làm thiết bị camera cầm tay không mạng xã hội để phụ huynh yên tâm. Về khách hàng, giai đoạn đầu tụi em hướng tới các trung tâm Anh ngữ mua cho học viên, sau đó mở rộng sang phụ huynh và người học cá nhân. Giá bán chính thức sẽ chốt sau khi khảo sát thật — trước mắt cho dùng thử miễn phí giới hạn lượt quét để kiểm soát chi phí AI.',
    speakerTip: 'Nói đơn giản bằng tiếng Việt đời thường, trung thực là giá sẽ chốt sau khi cho người dùng thử thật.',
  },
  {
    id: 'plan_close',
    indexLabel: '07',
    sectionLabel: 'Kết quả & Kế hoạch',
    title: 'Đã đo thử bước đầu — sẵn sàng thử cùng người dùng thật',
    subtitle: 'Ghi nhận cả kết quả đạt được lẫn lỗi còn tồn tại, kèm 3 bước trong 6 tháng tới.',
    durationSec: 45,
    includeInMain: true,
    speakerRole: 'B',
    speakerScript:
      'Tính đến ngày 27/12/2026, nhóm đã chạy thử thật trên hệ thống: 118 trên 118 bài kiểm thử tự động đạt, 5 trên 5 ảnh 1 vật nhận diện đúng trong 1,6 đến 2,9 giây, 5 trên 5 ảnh cảnh khoanh đủ 4 vật mỗi ảnh, và đọc chữ trên trang sách mất 3,2 giây. Nhóm cũng thẳng thắn ghi nhận 1 trường hợp ảnh biểu đồ ít chữ bị phản hồi chậm để ưu tiên sửa. Trong 6 tháng tới: tháng 1–2 cho 10–20 học sinh và giáo viên dùng thử và sửa lỗi đọc chậm; tháng 3–4 đo chi phí AI thực tế và hỏi mức giá phù hợp; tháng 5–6 thử nghiệm mẫu cầm tay và lớp học nhỏ. Cảm ơn Ban Giám khảo ạ!',
    speakerTip: 'Chỉ vào dãy số liệu thật trên màn hình rồi nhấn mạnh mình đã chủ động phát hiện 1 điểm cần cải thiện.',
  },
  {
    id: 'one_pager',
    indexLabel: '08',
    sectionLabel: 'Slide tổng',
    title: '{{BRAND}} — Tất cả trong một trang trình bày',
    subtitle: 'Chụp thế giới quanh bạn — biến đồ vật thành hình hoạt họa & bài học tiếng Anh ngay tại chỗ.',
    durationSec: 60,
    includeInMain: true,
    speakerRole: 'B',
    handoffCue: 'Có thể dùng riêng slide 08 này để thuyết trình trọn vẹn cả dự án trong 60–90 giây.',
    speakerScript:
      'Tóm gọn toàn bộ {{BRAND}} trong 1 trang duy nhất: học sinh thường học từ nhưng gặp đồ vật thật lại quên và dễ xao nhãng khi cầm điện thoại. {{BRAND}} giải quyết bằng 3 phần đã chạy thực tế: Camera AI có linh vật Lumi đồng hành, tự thay đồ vật bằng hình hoạt họa rực rỡ trên nền màu để nhớ lâu trong khi ảnh gốc vẫn nằm gọn ở góc nhỏ; Hualo Video học qua video song ngữ kèm phiên âm IPA; và sổ ôn tập lặp lại ngắt quãng. Khác app dịch chỉ tra 1 giây, ở đây mọi vật thật đều thành bài học khép kín. Nhóm đã kiểm thử thật 118/118 bài tự động, 5/5 ảnh 1 vật và 5/5 ảnh cảnh đủ 4 vật, đồng thời ghi nhận 1 ca OCR biểu đồ chậm để sửa. Giai đoạn đầu hướng tới trung tâm Anh ngữ rồi mở rộng sang phụ huynh, học sinh và thiết bị cầm tay không mạng xã hội. Bước tiếp theo là cho 10–20 người dùng thử thật, đo chi phí AI và chốt mức giá phù hợp. Cảm ơn thầy cô và Ban Giám khảo!',
    speakerTip: 'Chỉ cần liếc 4 ô trên màn hình (Vấn đề · Sản phẩm · Số đo thật · Hướng đi) là nói trôi chảy cả bài không cần học thuộc.',
  },

  // ---- PHỤ LỤC DỰ PHÒNG CHO PHẦN PHẢN BIỆN ----
  {
    id: 'mvp',
    indexLabel: 'P1',
    sectionLabel: 'Hiện trạng MVP',
    title: 'Những tính năng đã chạy thực tế hôm nay',
    subtitle: 'Mở nhanh slide này khi Hội đồng hỏi sâu đội đã xây dựng xong những gì.',
    durationSec: 40,
    includeInMain: false,
    speakerRole: 'B',
    speakerScript:
      'Slide dự phòng phản biện: hiện tại MVP phần mềm đã hoạt động thực tế gồm Camera Learning Studio (3 tab Từ vựng, Cả cảnh, Luyện nhanh), Video song ngữ kèm Shorts 15s, trình đọc PDF, Chrome Extension, sổ ôn tập FSRS và đồng bộ tài khoản đám mây.',
    speakerTip: 'Chỉ mở khi Ban Giám khảo hỏi chi tiết về công nghệ hoặc tiến độ thực hiện.',
  },
  {
    id: 'qa',
    indexLabel: 'P2',
    sectionLabel: 'Phụ lục Q&A',
    title: 'Câu hỏi phản biện thường gặp',
    subtitle: 'Gợi ý trả lời nhanh dành cho người phụ trách phản biện.',
    durationSec: 300,
    includeInMain: false,
    speakerRole: 'B',
    speakerScript:
      'Gõ từ khóa để tìm nhanh câu trả lời ngắn gọn: đối thủ, phần cứng, chi phí API, người dùng thử, độ chính xác nhận diện.',
    speakerTip: 'Người nắm dự án trả lời chính 25–30 giây/câu; nếu hỏi trải nghiệm dùng thử thì có thể mời bạn cùng đội chia sẻ thêm 1 câu thật.',
  },
];

export const PITCH_COMPARE_ROWS: Array<{
  criterion: string;
  lens: string;
  flashcard: string;
  ours: string;
}> = [
  {
    criterion: 'Học từ vật thật quanh mình',
    lens: 'Có, nhưng chỉ dịch nghĩa',
    flashcard: 'Không, chỉ theo bộ bài sẵn',
    ours: 'Có, bóc tách từng vật & cả cảnh',
  },
  {
    criterion: 'Luyện phản xạ ngay sau khi tra',
    lens: 'Không có quiz hoặc luyện nói',
    flashcard: 'Tách khỏi ngữ cảnh vừa thấy',
    ours: 'Trắc nghiệm 4 đáp án & chấm phát âm',
  },
  {
    criterion: 'Liên kết video & ôn tập dài hạn',
    lens: 'Không đồng bộ sổ từ',
    flashcard: 'Ít gắn với video thực tế',
    ours: 'Video song ngữ, PDF, Extension & FSRS',
  },
  {
    criterion: 'Lộ trình thiết bị riêng ít xao nhãng',
    lens: 'Phụ thuộc smartphone',
    flashcard: 'Phụ thuộc smartphone',
    ours: 'Hướng tới thiết bị camera cầm tay',
  },
];

export const PITCH_MVP_MODULES: Array<{
  title: string;
  summary: string;
  route: 'camera' | 'video' | 'pdf' | 'extension' | 'review' | 'learn';
}> = [
  {
    title: 'Camera AI + Lumi & Hoạt họa',
    summary: 'Khung chụp lớn có linh vật Lumi chuyển động, tự thay đồ vật bằng hình hoạt họa nền màu (ảnh gốc giữ ở góc nhỏ) kèm IPA & phát âm.',
    route: 'camera',
  },
  {
    title: 'Hualo Video song ngữ',
    summary: 'Tìm lời thoại, ghim câu, phiên âm IPA giữa câu đang phát, tốc độ chậm và lặp lại câu.',
    route: 'video',
  },
  {
    title: 'Đọc tài liệu PDF & Tiện ích trình duyệt',
    summary: 'Đọc tài liệu tiếng Anh, tra nghĩa nhanh và đồng bộ từ vựng về thẳng sổ từ cá nhân.',
    route: 'pdf',
  },
  {
    title: 'Ôn tập FSRS & Lộ trình học',
    summary: 'Lặp lại ngắt quãng FSRS, bộ sưu tập từ gọn dễ nhìn, lộ trình chủ đề và đồng bộ Cloud.',
    route: 'review',
  },
];

export const PITCH_QA_ITEMS: PitchQaItem[] = [
  {
    id: 'qa-competitors',
    question: 'Khác gì so với Google Lens hoặc Duolingo?',
    shortAnswer: 'Google Lens chỉ dịch; Duolingo dạy bài soạn sẵn. Chúng em biến vật thật quanh bạn thành bài học khép kín.',
    detail:
      'Người dùng quét một vật sẽ có cụm từ đi kèm, câu ví dụ song ngữ, mô tả cả cảnh, trắc nghiệm nhớ ngay, luyện phát âm và đưa vào lịch ôn FSRS chung với video.',
    keywords: ['google lens', 'duolingo', 'đối thủ', 'khác biệt'],
  },
  {
    id: 'qa-hardware',
    question: 'Vì sao phải tính đến phần cứng tốn kém và rủi ro?',
    shortAnswer: 'Đội đi từ phần mềm trước để kiểm chứng nhu cầu giá thấp; phần cứng chỉ làm khi đã có nhóm người dùng rõ ràng.',
    detail:
      'Thiết bị camera cầm tay giúp giải quyết nỗi lo rất thực của phụ huynh khi không muốn đưa smartphone nhiều mạng xã hội cho con. Hiện đội ưu tiên mô phỏng và chốt danh sách linh kiện (BOM) cùng mentor trước khi sản xuất thử.',
    keywords: ['phần cứng', 'hardware', 'dex', 'rủi ro', 'chi phí', 'bom'],
  },
  {
    id: 'qa-cost',
    question: 'Chi phí API AI mỗi lượt quét có làm lỗ không?',
    shortAnswer: 'Kiểm soát ngay bằng hạn mức lượt quét miễn phí/ngày và tận dụng bộ từ đã lưu/cache.',
    detail:
      'Người dùng gói miễn phí chỉ quét trong hạn mức ngày; người dùng trả phí (SaaS) bù trực tiếp chi phí API. Với các từ phổ biến, hệ thống ưu tiên dữ liệu từ điển sẵn có thay vì gọi AI lặp lại.',
    keywords: ['api', 'ai', 'lỗ', 'chi phí', 'giá', 'saas', 'unit economics'],
  },
  {
    id: 'qa-users',
    question: 'Đội đã kiểm thử và có số liệu gì chưa?',
    shortAnswer: 'Đã chạy 118/118 bài kiểm thử tự động đạt và đo thử trên bộ ảnh mẫu nội bộ (chưa giả lập khảo sát người dùng ngoài đời).',
    detail:
      'Ngày 27/12/2026: 5/5 ảnh 1 vật nhận diện đúng (~1,6–2,9s), 5/5 ảnh cảnh khoanh đủ 4 vật/ảnh (~2,6–3,4s), OCR trang sách 3,2s (192 ký tự). Đội ghi nhận 1 ca ảnh biểu đồ phản hồi chậm (143,8s) để khắc phục ngay trước khi thử nghiệm 10–20 học sinh và giáo viên.',
    keywords: ['người dùng', 'test', 'khảo sát', 'phản hồi', 'cải tiến', 'số đo'],
  },
  {
    id: 'qa-accuracy',
    question: 'Nếu AI nhận nhầm vật hoặc đọc chữ chậm thì sao?',
    shortAnswer: 'Người dùng chọn lại từng vật ngay dưới khung hình, đổi sang chế độ 1 vật và luôn xem lại ảnh gốc ở góc nhỏ.',
    detail:
      'App tách rõ 3 chế độ (Cảnh / 1 vật / OCR), thay đồ vật bằng hình hoạt họa dễ nhớ nhưng giữ nguyên ảnh gốc ở góc nhỏ để đối chiếu. Đội sẽ đặt giới hạn thời gian chờ và tối ưu chế độ OCR cho ảnh ít chữ.',
    keywords: ['nhầm', 'ai', 'accuracy', 'chính xác', 'khung', 'camera', 'ocr'],
  },
  {
    id: 'qa-priority',
    question: 'Khó khăn lớn nhất của đội trong 3–6 tháng tới là gì?',
    shortAnswer: 'Hai việc: giữ chân người dùng quay lại học hàng ngày và chốt cấu hình phần cứng tối ưu chi phí.',
    detail:
      'Đội đang cần mentor góp ý về kịch bản kiểm chứng thị trường (B2C phụ huynh hay B2B trung tâm Anh ngữ trước) và cách mô phỏng kiểm thử mạch/linh kiện trước khi đặt PCB.',
    keywords: ['khó khăn', 'mentor', 'retention', 'pcb', 'ưu tiên', '3 tháng'],
  },
];
