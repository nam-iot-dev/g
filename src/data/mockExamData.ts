import type { MockExamQuestion, MockExamTrack } from '../types/card';

export interface MockExamTrackMeta {
  id: MockExamTrack;
  titleVi: string;
  subtitleVi: string;
  defaultDurationSec: number;
}

export const MOCK_EXAM_TRACKS: MockExamTrackMeta[] = [
  {
    id: 'office-toeic',
    titleVi: 'Giao tiếp Công sở & TOEIC',
    subtitleVi: 'Nghe hội thoại văn phòng, ngữ pháp email & đọc hiểu thông báo',
    defaultDurationSec: 360,
  },
  {
    id: 'ielts-academic',
    titleVi: 'IELTS Academic Mini-Mock',
    subtitleVi: 'Nghe bài giảng ngắn, cấu trúc Band 7+ & đọc hiểu suy luận',
    defaultDurationSec: 420,
  },
  {
    id: 'mixed-cefr',
    titleVi: 'Tổng hợp Công sở + IELTS (B1–B2)',
    subtitleVi: 'Đề kết hợp toàn diện 3 kỹ năng Nghe · Ngữ pháp · Đọc hiểu',
    defaultDurationSec: 390,
  },
];

export const CURATED_MOCK_EXAMS: Record<MockExamTrack, MockExamQuestion[]> = {
  'office-toeic': [
    {
      id: 'toeic-l1',
      track: 'office-toeic',
      skill: 'listening',
      promptVi: 'Nghe đoạn thoại ngắn và chọn hành động tiếp theo phù hợp nhất:',
      passageOrScriptEn:
        'Hi Minh, the client moved our product demo from Thursday afternoon to Friday at 9:30 AM. Could you update the calendar invite and send the latest slide deck by 5 PM today?',
      questionEn: 'What does the speaker ask Minh to finish by 5 PM today?',
      options: [
        'Host the live product demo for the client',
        'Update the calendar invite and send the updated slides',
        'Reschedule the meeting to Thursday afternoon',
        'Book a larger conference room for Friday',
      ],
      correctIndex: 1,
      explanationVi:
        'Người nói nhờ Minh cập nhật lịch mời (update the calendar invite) và gửi bộ slide mới nhất trước 5 giờ chiều nay.',
    },
    {
      id: 'toeic-l2',
      track: 'office-toeic',
      skill: 'listening',
      promptVi: 'Nghe thông báo nội bộ và chọn thông tin chính xác:',
      passageOrScriptEn:
        'Attention all staff. Building maintenance will inspect the fire alarms on the third floor between 1 and 2 PM. Please avoid scheduling client calls during that hour, as brief test bells will sound.',
      questionEn: 'Why should staff avoid scheduling client calls from 1 to 2 PM?',
      options: [
        'The internet router on the third floor will be shut off',
        'A fire alarm inspection will cause brief test bells',
        'All meeting rooms are reserved for external auditors',
        'The building entrance will be closed to visitors',
      ],
      correctIndex: 1,
      explanationVi:
        'Đội bảo trì kiểm tra chuông báo cháy (inspect the fire alarms) nên sẽ có tiếng chuông thử ngắn từ 1–2 giờ chiều.',
    },
    {
      id: 'toeic-g1',
      track: 'office-toeic',
      skill: 'grammar',
      promptVi: 'Chọn cấu trúc ngữ pháp công sở chuẩn xác nhất:',
      passageOrScriptEn: '',
      questionEn:
        'We look forward to _____ your feedback on the revised budget proposal before Friday.',
      options: ['receive', 'receiving', 'received', 'have received'],
      correctIndex: 1,
      explanationVi:
        '"Look forward to" kết thúc bằng giới từ "to", nên phía sau bắt buộc dùng V-ing ("receiving").',
    },
    {
      id: 'toeic-g2',
      track: 'office-toeic',
      skill: 'grammar',
      promptVi: 'Chọn từ nối phù hợp về nghĩa trong email báo cáo:',
      passageOrScriptEn: '',
      questionEn:
        '_____ the tight deadline, the engineering team delivered every feature without critical bugs.',
      options: ['Although', 'Despite', 'Because', 'Unless'],
      correctIndex: 1,
      explanationVi:
        'Sau chỗ trống là cụm danh từ "the tight deadline" và mang nghĩa nhượng bộ ("mặc dù"), nên phải dùng giới từ "Despite" (không dùng Although + N).',
    },
    {
      id: 'toeic-r1',
      track: 'office-toeic',
      skill: 'reading',
      promptVi: 'Đọc email thông báo chính sách và trả lời câu hỏi:',
      passageOrScriptEn:
        'Effective next Monday, all travel expense claims must be submitted through the Pulse portal within seven business days of returning. Receipts over 500,000 VND require manager pre-approval attached as a PDF. Paper forms will no longer be processed.',
      questionEn: 'What is required for a travel receipt above 500,000 VND?',
      options: [
        'Submitting a signed paper form to Finance',
        'Attaching manager pre-approval as a PDF',
        'Waiting until the end of the quarter',
        'Splitting the receipt into two separate claims',
      ],
      correctIndex: 1,
      explanationVi:
        'Đoạn văn nêu rõ: hóa đơn trên 500.000đ cần đính kèm phê duyệt trước của quản lý dưới dạng file PDF.',
    },
    {
      id: 'toeic-r2',
      track: 'office-toeic',
      skill: 'reading',
      promptVi: 'Đọc ghi chú dự án và chọn ý đúng:',
      passageOrScriptEn:
        'During Q2, customer onboarding time dropped from 6 days to 2.5 days after we introduced interactive setup checklists. However, enterprise accounts still request one live kickoff call during week one.',
      questionEn: 'What reduced customer onboarding time in Q2?',
      options: [
        'Hiring more account managers',
        'Removing week-one kickoff calls for enterprise clients',
        'Introducing interactive setup checklists',
        'Extending onboarding support to weekends',
      ],
      correctIndex: 2,
      explanationVi:
        'Thời gian onboarding giảm từ 6 ngày xuống 2,5 ngày sau khi áp dụng danh sách hướng dẫn tương tác (interactive setup checklists).',
    },
  ],
  'ielts-academic': [
    {
      id: 'ielts-l1',
      track: 'ielts-academic',
      skill: 'listening',
      promptVi: 'Nghe trích đoạn giảng học thuật và chọn kết luận đúng:',
      passageOrScriptEn:
        'When researchers compared urban parks across twelve cities, tree canopy coverage alone did not explain lower summer temperatures. The strongest cooling effect occurred where shaded walkways were paired with small water features.',
      questionEn: 'According to the speaker, what produced the strongest urban cooling effect?',
      options: [
        'Planting tall trees exclusively along highways',
        'Combining shaded walkways with small water features',
        'Replacing concrete roofs with reflective paint',
        'Increasing park size regardless of water access',
      ],
      correctIndex: 1,
      explanationVi:
        'Hiệu quả làm mát mạnh nhất xuất hiện khi lối đi có bóng râm (shaded walkways) kết hợp với mặt nước nhỏ (small water features).',
    },
    {
      id: 'ielts-l2',
      track: 'ielts-academic',
      skill: 'listening',
      promptVi: 'Nghe trao đổi giữa giảng viên và sinh viên:',
      passageOrScriptEn:
        'Your literature review covers plenty of recent studies, Lan, which is great. Before submitting the final draft, though, try grouping those papers by methodology rather than chronological order so the argument flows more clearly.',
      questionEn: 'What does the tutor advise Lan to revise before final submission?',
      options: [
        'Add at least ten older historical sources',
        'Shorten the abstract to under one hundred words',
        'Reorganize the papers by methodology instead of date',
        'Remove studies published within the last two years',
      ],
      correctIndex: 2,
      explanationVi:
        'Giảng viên khuyên Lan nhóm các nghiên cứu theo phương pháp (by methodology) thay vì theo thứ tự thời gian (chronological order).',
    },
    {
      id: 'ielts-g1',
      track: 'ielts-academic',
      skill: 'grammar',
      promptVi: 'Chọn cấu trúc câu học thuật Band 7.5+ chính xác:',
      passageOrScriptEn: '',
      questionEn:
        'Not only _____ carbon emissions, but expanding public transit also eases daily traffic congestion.',
      options: [
        'it reduces',
        'does it reduce',
        'reduces it',
        'it does reduce',
      ],
      correctIndex: 1,
      explanationVi:
        'Khi "Not only" đứng đầu câu để nhấn mạnh, mệnh đề thứ nhất bắt buộc phải đảo ngữ: "Not only + trợ động từ (does) + S + V nguyên mẫu".',
    },
    {
      id: 'ielts-g2',
      track: 'ielts-academic',
      skill: 'grammar',
      promptVi: 'Chọn cụm động từ / collocation chuẩn IELTS Writing:',
      passageOrScriptEn: '',
      questionEn:
        'Governments should implement strict regulations to _____ the negative impact of single-use plastics.',
      options: ['mitigate', 'decline', 'shrunk', 'hesitate'],
      correctIndex: 0,
      explanationVi:
        '"Mitigate the negative impact" (giảm thiểu tác động tiêu cực) là collocation học thuật tự nhiên và chính xác về mặt ngữ pháp sau "to".',
    },
    {
      id: 'ielts-r1',
      track: 'ielts-academic',
      skill: 'reading',
      promptVi: 'Đọc đoạn trích nghiên cứu và chọn nhận định đúng:',
      passageOrScriptEn:
        'Sleep deprivation impairs the prefrontal cortex—the brain region responsible for impulse control and long-term planning. While caffeine temporarily masks fatigue, it cannot restore the memory consolidation processes that only deep sleep provides.',
      questionEn: 'What limitation of caffeine is highlighted in the passage?',
      options: [
        'It permanently damages the prefrontal cortex',
        'It masks tiredness without restoring deep-sleep memory consolidation',
        'It works only for adults who sleep over eight hours',
        'It eliminates the need for long-term planning',
      ],
      correctIndex: 1,
      explanationVi:
        'Caffeine chỉ tạm thời che lấp cảm giác mệt mỏi (masks fatigue) chứ không khôi phục quá trình củng cố trí nhớ ở giấc ngủ sâu.',
    },
    {
      id: 'ielts-r2',
      track: 'ielts-academic',
      skill: 'reading',
      promptVi: 'Đọc đoạn mô tả số liệu và chọn câu suy luận đúng:',
      passageOrScriptEn:
        'Between 2015 and 2023, household solar panel installations tripled in suburban districts, driven largely by falling battery prices. Conversely, downtown apartment adoption remained below 5% due to shared roof ownership rules.',
      questionEn: 'Why did solar adoption stay low in downtown apartments?',
      options: [
        'Battery prices increased sharply after 2015',
        'Suburban households consumed all available panels',
        'Shared roof ownership rules restricted installation',
        'Downtown residents preferred wind turbines',
      ],
      correctIndex: 2,
      explanationVi:
        'Tỉ lệ lắp đặt ở chung cư trung tâm dưới 5% là do quy định về quyền sở hữu mái nhà chung (shared roof ownership rules).',
    },
  ],
  'mixed-cefr': [
    {
      id: 'mix-l1',
      track: 'mixed-cefr',
      skill: 'listening',
      promptVi: 'Nghe cuộc gọi đặt lịch và xác định thời điểm chốt:',
      passageOrScriptEn:
        'I originally planned to fly to Singapore on Tuesday morning, but the workshop starts earlier than expected. I have booked the Monday evening flight instead so I can review my presentation at the hotel.',
      questionEn: 'When will the speaker arrive for the workshop?',
      options: [
        'Monday evening',
        'Tuesday morning',
        'Wednesday afternoon',
        'Friday night',
      ],
      correctIndex: 0,
      explanationVi:
        'Người nói đã đổi sang chuyến bay tối thứ Hai (Monday evening flight) để kịp chuẩn bị bài thuyết trình.',
    },
    {
      id: 'mix-l2',
      track: 'mixed-cefr',
      skill: 'listening',
      promptVi: 'Nghe nhận xét khóa học và chọn ý chính:',
      passageOrScriptEn:
        'Most learners overestimate how many hours they need per week and burn out after ten days. Studying focused twenty-minute sessions every morning consistently outperforms weekend cramming.',
      questionEn: 'What study habit does the speaker recommend?',
      options: [
        'Four-hour cramming sessions every Sunday',
        'Consistent twenty-minute morning sessions',
        'Skipping daily vocabulary review',
        'Memorizing grammar tables before sleeping',
      ],
      correctIndex: 1,
      explanationVi:
        'Học đều đặn 20 phút tập trung mỗi sáng (twenty-minute sessions every morning) hiệu quả hơn hẳn học dồn cuối tuần.',
    },
    {
      id: 'mix-g1',
      track: 'mixed-cefr',
      skill: 'grammar',
      promptVi: 'Chọn thì đúng cho trải nghiệm kéo dài tới hiện tại:',
      passageOrScriptEn: '',
      questionEn:
        'Since joining the regional product team last year, Linh _____ three cross-border launches.',
      options: ['leads', 'led', 'has led', 'was leading'],
      correctIndex: 2,
      explanationVi:
        'Cụm "Since + mốc thời gian quá khứ" đi với mệnh đề chính chia Hiện tại hoàn thành ("has led").',
    },
    {
      id: 'mix-g2',
      track: 'mixed-cefr',
      skill: 'grammar',
      promptVi: 'Chọn câu điều kiện loại 2 giả định hiện tại:',
      passageOrScriptEn: '',
      questionEn:
        'If our team _____ an automated QA script earlier in the sprint, we would save five hours every week.',
      options: ['had', 'has', 'will have', 'would have'],
      correctIndex: 0,
      explanationVi:
        'Mệnh đề kết quả có "would save" (câu điều kiện loại 2 giả định không có thật ở hiện tại), nên mệnh đề If chia Quá khứ đơn ("had").',
    },
    {
      id: 'mix-r1',
      track: 'mixed-cefr',
      skill: 'reading',
      promptVi: 'Đọc đoạn văn ngắn về năng suất làm việc:',
      passageOrScriptEn:
        'Research shows that switching between chat notifications and deep analytical work can cost up to 20 minutes of refocus time. Many high-performing teams now batch non-urgent messages twice a day while keeping an emergency channel open.',
      questionEn: 'How do high-performing teams handle non-urgent messages?',
      options: [
        'They turn off all communication tools permanently',
        'They check and reply in scheduled batches twice a day',
        'They force every question into an hour-long meeting',
        'They reply within thirty seconds to every ping',
      ],
      correctIndex: 1,
      explanationVi:
        'Các nhóm hiệu suất cao gom tin nhắn không khẩn cấp để xử lý tập trung 2 lần/ngày (batch non-urgent messages twice a day).',
    },
    {
      id: 'mix-r2',
      track: 'mixed-cefr',
      skill: 'reading',
      promptVi: 'Đọc thông báo đào tạo nội bộ:',
      passageOrScriptEn:
        'All employees completing the Business Writing workshop with at least 80% attendance will receive a digital certificate and reimbursement for one official IELTS or TOEIC exam sitting this year.',
      questionEn: 'What is required to qualify for the exam fee reimbursement?',
      options: [
        'Scoring Band 8.0 prior to the workshop',
        'Attending at least 80% of the Business Writing workshop',
        'Leading two internal training sessions',
        'Submitting a request two years in advance',
      ],
      correctIndex: 1,
      explanationVi:
        'Nhân viên cần tham gia tối thiểu 80% buổi học Business Writing để được cấp chứng chỉ và hoàn lệ phí thi IELTS/TOEIC.',
    },
  ],
};
