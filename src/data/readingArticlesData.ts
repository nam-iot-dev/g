import type { CefrLevel } from '../types/card';

export interface ReadingParagraph {
  id: string;
  en: string;
  vi: string;
}

export interface ReadingArticle {
  id: string;
  titleVi: string;
  titleEn: string;
  categoryVi: string;
  level: CefrLevel;
  readMinutes: number;
  coverImageUrl: string;
  summaryVi: string;
  keyWords: string[];
  paragraphs: ReadingParagraph[];
}

export const READING_ARTICLES: ReadingArticle[] = [
  {
    id: 'read-deep-focus',
    titleVi: 'Bí quyết giữ sự tập trung sâu trong thế giới đầy thông báo',
    titleEn: 'How to Build Deep Focus in a Noisy World',
    categoryVi: 'Thói quen & Hiệu suất',
    level: 'B1',
    readMinutes: 4,
    coverImageUrl: '/src/assets/images/unit_morning_scene_1796003443692.jpg',
    summaryVi:
      'Khám phá kỹ thuật chia khối thời gian 25 phút, dọn sạch yếu tố gây nhiễu và biến việc đọc tiếng Anh thành thói quen nhẹ nhàng mỗi sáng.',
    keyWords: ['focus', 'distraction', 'habit', 'consistent', 'routine', 'retain'],
    paragraphs: [
      {
        id: 'rdf-1',
        en: 'Every morning, millions of people check their smartphones before they even get out of bed.',
        vi: 'Mỗi buổi sáng, hàng triệu người kiểm tra điện thoại thông minh thậm chí trước khi bước ra khỏi giường.',
      },
      {
        id: 'rdf-2',
        en: 'Constant notifications fragment our attention and make it harder to retain new vocabulary.',
        vi: 'Những thông báo liên tục làm phân mảnh sự chú ý và khiến việc ghi nhớ từ vựng mới trở nên khó khăn hơn.',
      },
      {
        id: 'rdf-3',
        en: 'Instead of multitasking, try setting a simple twenty-five-minute timer for focused reading.',
        vi: 'Thay vì làm nhiều việc cùng lúc, hãy thử đặt đồng hồ 25 phút đơn giản để đọc hiểu tập trung.',
      },
      {
        id: 'rdf-4',
        en: 'Leave your phone in another room or switch on airplane mode until the timer rings.',
        vi: 'Hãy để điện thoại ở phòng khác hoặc bật chế độ máy bay cho tới khi chuông hẹn giờ reo lên.',
      },
      {
        id: 'rdf-5',
        en: 'Right after finishing one block, write down three useful phrases you noticed in context.',
        vi: 'Ngay sau khi xong một phiên 25 phút, hãy ghi lại ba cụm từ hay mà bạn bắt gặp trong ngữ cảnh.',
      },
      {
        id: 'rdf-6',
        en: 'When your brain enters a calm routine, small daily sessions become a sustainable habit.',
        vi: 'Khi não bộ bước vào nhịp sinh hoạt êm ái, những buổi học ngắn mỗi ngày sẽ trở thành thói quen bền vững.',
      },
    ],
  },
  {
    id: 'read-cafe-culture',
    titleVi: 'Văn hóa quán cà phê và nghệ thuật trò chuyện tự nhiên',
    titleEn: 'Third-Wave Coffee Culture and Natural Small Talk',
    categoryVi: 'Đời sống & Giao tiếp',
    level: 'A2',
    readMinutes: 3,
    coverImageUrl: '/src/assets/images/unit_cafe_scene_1796003442686.jpg',
    summaryVi:
      'Những mẫu câu thân thiện khi gọi đồ uống, chọn hạt cà phê, hỏi gợi ý và bắt chuyện tự nhiên cùng barista bằng tiếng Anh.',
    keyWords: ['order', 'favorite', 'friendly', 'conversation', 'flavor', 'recommend'],
    paragraphs: [
      {
        id: 'rcc-1',
        en: 'A cozy neighborhood cafe is often the easiest place to practice friendly small talk in English.',
        vi: 'Một quán cà phê ấm cúng trong khu phố thường là nơi dễ nhất để thực hành trò chuyện xã giao thân thiện bằng tiếng Anh.',
      },
      {
        id: 'rcc-2',
        en: 'You can start with a warm smile and ask the barista what drink they recommend today.',
        vi: 'Bạn có thể bắt đầu bằng một nụ cười ấm áp và hỏi nhân viên pha chế xem hôm nay họ gợi ý món đồ uống nào.',
      },
      {
        id: 'rcc-3',
        en: 'If you prefer less sugar, simply say "Could I get it half sweet with oat milk, please?"',
        vi: 'Nếu bạn thích ít ngọt hơn, chỉ cần nói "Cho mình ít ngọt nửa đường với sữa yến mạch nhé?".',
      },
      {
        id: 'rcc-4',
        en: 'Listening closely to phrases like "for here or to go" helps you respond with confidence.',
        vi: 'Lắng nghe kỹ những cụm quen thuộc như "dùng tại quán hay mang đi" giúp bạn phản hồi đầy tự tin.',
      },
      {
        id: 'rcc-5',
        en: 'Before leaving, a sincere "Thank you, have a great afternoon!" always brightens someone’s shift.',
        vi: 'Trước khi rời đi, một lời chúc chân thành "Cảm ơn bạn, chúc buổi chiều vui vẻ!" luôn làm ca làm việc của đối phương rạng rỡ hơn.',
      },
    ],
  },
  {
    id: 'read-smart-meetings',
    titleVi: 'Cách trình bày ý kiến mạch lạc trong cuộc họp nhóm quốc tế',
    titleEn: 'Speaking Clearly and Persuasively in Team Meetings',
    categoryVi: 'Công sở & Sự nghiệp',
    level: 'B2',
    readMinutes: 4,
    coverImageUrl: '/src/assets/images/unit_office_scene_1796003443789.jpg',
    summaryVi:
      'Học cấu trúc 3 bước giúp bạn tóm tắt vấn đề, đưa ra đề xuất sắc bén, nêu vướng mắc và phản hồi đồng nghiệp chuyên nghiệp.',
    keyWords: ['agenda', 'priority', 'collaborate', 'deadline', 'proposal', 'aligned'],
    paragraphs: [
      {
        id: 'rsm-1',
        en: 'In fast-paced international teams, clear communication saves everyone hours of unnecessary confusion.',
        vi: 'Trong các đội ngũ quốc tế nhịp độ nhanh, giao tiếp rõ ràng giúp mọi người tiết kiệm hàng giờ hiểu lầm không đáng có.',
      },
      {
        id: 'rsm-2',
        en: 'Before sharing details, state your main priority in one concise sentence so listeners stay engaged.',
        vi: 'Trước khi đi vào chi tiết, hãy nêu ưu tiên chính của bạn trong một câu súc tích để người nghe luôn theo kịp.',
      },
      {
        id: 'rsm-3',
        en: 'If a task is delayed, explain the root blocker objectively and offer a realistic backup timeline.',
        vi: 'Nếu một đầu việc bị trễ, hãy giải thích nguyên nhân cản trở một cách khách quan và đề xuất mốc dự phòng khả thi.',
      },
      {
        id: 'rsm-4',
        en: 'Using phrases like "to build on that idea" shows respect while you collaborate with colleagues.',
        vi: 'Sử dụng những cụm như "để phát triển thêm ý tưởng đó" thể hiện sự tôn trọng khi bạn cộng tác cùng đồng nghiệp.',
      },
      {
        id: 'rsm-5',
        en: 'When opinions clash, ask clarifying questions instead of interrupting mid-sentence.',
        vi: 'Khi có ý kiến trái chiều, hãy đặt câu hỏi làm rõ thay vì ngắt lời giữa chừng.',
      },
      {
        id: 'rsm-6',
        en: 'Finally, confirm the next deadline out loud before ending the call so expectations remain crystal clear.',
        vi: 'Cuối cùng, hãy xác nhận rõ thời hạn tiếp theo trước khi kết thúc cuộc gọi để mọi kỳ vọng đều minh bạch.',
      },
    ],
  },
  {
    id: 'read-confident-voice',
    titleVi: 'Sức mạnh của tư thế và giọng nói khi thuyết trình trước đám đông',
    titleEn: 'How Posture and Pacing Shape Your Confidence',
    categoryVi: 'Kỹ năng & Truyền cảm hứng',
    level: 'B1',
    readMinutes: 3,
    coverImageUrl: '/src/assets/images/video_ted_stage_talk_1795858561600.jpg',
    summaryVi:
      'Tổng hợp từ vựng đắt giá từ các bài diễn thuyết TED về ngôn ngữ cơ thể, nhịp thở và cách truyền tải thông điệp đầy sức nặng.',
    keyWords: ['posture', 'confidence', 'audience', 'nervous', 'authentic', 'pacing'],
    paragraphs: [
      {
        id: 'rcv-1',
        en: 'Many speakers feel nervous right before stepping onto a stage in front of a large audience.',
        vi: 'Nhiều diễn giả cảm thấy hồi hộp ngay trước khi bước lên sân khấu trước đông đảo khán giả.',
      },
      {
        id: 'rcv-2',
        en: 'Standing tall with relaxed shoulders sends a steady signal of confidence to your own mind.',
        vi: 'Đứng thẳng với đôi vai thả lỏng gửi một tín hiệu vững vàng về sự tự tin tới chính tâm trí bạn.',
      },
      {
        id: 'rcv-3',
        en: 'Take one slow breath before your opening line so your voice sounds warm and grounded.',
        vi: 'Hãy hít thở chậm một nhịp trước câu mở đầu để giọng nói vang lên ấm áp và vững chãi.',
      },
      {
        id: 'rcv-4',
        en: 'Slowing down your voice for two seconds after a key point gives your message real weight.',
        vi: 'Chậm nhịp giọng nói lại hai giây sau một luận điểm chính sẽ tạo sức nặng thực sự cho thông điệp của bạn.',
      },
      {
        id: 'rcv-5',
        en: 'Listeners connect far more with authentic enthusiasm than with a memorized script.',
        vi: 'Người nghe đồng cảm với sự nhiệt huyết chân thật hơn nhiều so với một bài đọc thuộc lòng máy móc.',
      },
    ],
  },
  {
    id: 'read-ai-workplace',
    titleVi: 'AI đang thay đổi cách chúng ta làm việc và học tập ra sao?',
    titleEn: 'How Artificial Intelligence Is Reshaping Everyday Work & Learning',
    categoryVi: 'Công nghệ & AI',
    level: 'B2',
    readMinutes: 4,
    coverImageUrl: '/src/assets/images/video_business_chart_1795859484207.jpg',
    summaryVi:
      'Bài đọc song ngữ về trí tuệ nhân tạo ứng dụng thực tế: tự động hóa việc lặp lại, cá nhân hóa lộ trình học ngoại ngữ và tư duy kiểm chứng.',
    keyWords: ['automate', 'workflow', 'verify', 'personalized', 'judgment', 'productivity'],
    paragraphs: [
      {
        id: 'raw-1',
        en: 'Over the past two years, artificial intelligence has moved from research labs into everyday notebooks and browsers.',
        vi: 'Trong hai năm qua, trí tuệ nhân tạo đã bước từ phòng thí nghiệm nghiên cứu vào thẳng sổ tay và trình duyệt hằng ngày.',
      },
      {
        id: 'raw-2',
        en: 'Modern tools can summarize lengthy meetings, draft polite emails, and automate repetitive spreadsheet formatting.',
        vi: 'Những công cụ hiện đại có thể tóm tắt cuộc họp dài, soạn email lịch sự và tự động hóa việc định dạng bảng tính lặp lại.',
      },
      {
        id: 'raw-3',
        en: 'For language learners, instant feedback turns passive reading into an interactive coaching session.',
        vi: 'Với người học ngoại ngữ, phản hồi tức thì biến việc đọc thụ động thành một buổi kèm cặp tương tác trực tiếp.',
      },
      {
        id: 'raw-4',
        en: 'However, smart professionals never copy generated outputs blindly without verifying the facts.',
        vi: 'Tuy nhiên, những người làm việc thông minh không bao giờ sao chép mù quáng kết quả máy tạo mà thiếu bước kiểm chứng.',
      },
      {
        id: 'raw-5',
        en: 'Human judgment, empathy, and clear storytelling remain the skills that truly differentiate your work.',
        vi: 'Khả năng phán đoán của con người, sự thấu cảm và nghệ thuật kể chuyện mạch lạc vẫn là kỹ năng tạo nên khác biệt thật sự.',
      },
      {
        id: 'raw-6',
        en: 'The winning formula is simple: let software handle the routine while you sharpen your creative thinking.',
        vi: 'Công thức chiến thắng rất đơn giản: để phần mềm xử lý việc lặp lại trong khi bạn mài sắc tư duy sáng tạo.',
      },
    ],
  },
  {
    id: 'read-sleep-science',
    titleVi: 'Khoa học giấc ngủ: Vì sao ngủ đủ giúp nhớ từ vựng gấp đôi',
    titleEn: 'Sleep Science: Why Deep Rest Locks In New Vocabulary',
    categoryVi: 'Sức khỏe & Khoa học',
    level: 'B1',
    readMinutes: 4,
    coverImageUrl: '/src/assets/images/video_morning_routine_1795857727972.jpg',
    summaryVi:
      'Giải mã cơ chế não bộ củng cố trí nhớ dài hạn trong lúc ngủ và 4 thói quen buổi tối giúp tỉnh táo hơn mỗi sáng.',
    keyWords: ['memory', 'circadian', 'sleep', 'screen', 'recharge', 'retain'],
    paragraphs: [
      {
        id: 'rss-1',
        en: 'Many students stay up past midnight cramming flashcards before an important English test.',
        vi: 'Nhiều học viên thức qua nửa đêm nhồi nhét thẻ từ vựng ngay trước kỳ thi tiếng Anh quan trọng.',
      },
      {
        id: 'rss-2',
        en: 'Neuroscience reveals that your brain actually transfers fragile memories into long-term storage while you sleep.',
        vi: 'Khoa học thần kinh cho thấy não bộ thực sự chuyển các ký ức mong manh vào kho lưu trữ dài hạn ngay trong lúc bạn ngủ.',
      },
      {
        id: 'rss-3',
        en: 'Reviewing ten spaced-repetition cards twenty minutes before bed often beats studying for two exhausted hours.',
        vi: 'Ôn mười thẻ lặp lại ngắt quãng trước khi ngủ hai mươi phút thường hiệu quả hơn học kiệt sức suốt hai tiếng.',
      },
      {
        id: 'rss-4',
        en: 'Bright blue light from screens tricks your circadian rhythm into delaying natural melatonin release.',
        vi: 'Ánh sáng xanh chói từ màn hình đánh lừa đồng hồ sinh học, làm chậm quá trình tiết melatonin tự nhiên.',
      },
      {
        id: 'rss-5',
        en: 'Dimming room lamps and reading a calm bilingual story helps your mind unwind effortlessly.',
        vi: 'Giảm ánh sáng đèn phòng và đọc một câu chuyện song ngữ nhẹ nhàng giúp tâm trí thư giãn tự nhiên.',
      },
      {
        id: 'rss-6',
        en: 'Seven to eight hours of uninterrupted rest lets you wake up sharp, energetic, and ready to speak.',
        vi: 'Bảy đến tám tiếng nghỉ ngơi liền mạch giúp bạn thức dậy minh mẫn, tràn đầy năng lượng và sẵn sàng giao tiếp.',
      },
    ],
  },
  {
    id: 'read-solo-travel',
    titleVi: 'Du lịch tự túc lần đầu: Giao tiếp bản địa và xử lý tình huống',
    titleEn: 'First-Time Solo Travel: Asking Locals & Handling Delays',
    categoryVi: 'Du lịch & Trải nghiệm',
    level: 'A2',
    readMinutes: 3,
    coverImageUrl: '/src/assets/images/unit_travel_scene_1796003444699.jpg',
    summaryVi:
      'Những kinh nghiệm giao tiếp thiết thực tại nhà ga, sân bay và quán ăn địa phương khi tự mình khám phá thành phố mới.',
    keyWords: ['itinerary', 'platform', 'luggage', 'local', 'helpful', 'direction'],
    paragraphs: [
      {
        id: 'rst-1',
        en: 'Traveling alone to a new city can feel both thrilling and slightly intimidating on your first day.',
        vi: 'Đi du lịch một mình tới một thành phố mới có thể mang lại cảm giác vừa phấn khích vừa hơi e ngại trong ngày đầu tiên.',
      },
      {
        id: 'rst-2',
        en: 'Keep a digital copy of your passport and hotel address offline just in case mobile data drops.',
        vi: 'Hãy lưu bản sao kỹ thuật số hộ chiếu và địa chỉ khách sạn ngoại tuyến phòng khi mạng di động mất sóng.',
      },
      {
        id: 'rst-3',
        en: 'At busy train stations, polite questions like "Excuse me, which platform goes downtown?" save plenty of stress.',
        vi: 'Ở các nhà ga đông đúc, câu hỏi lịch sự như "Xin lỗi, sân ga nào đi vào trung tâm?" giúp bạn đỡ căng thẳng rất nhiều.',
      },
      {
        id: 'rst-4',
        en: 'When your suitcase gets delayed, stay calm and bring your baggage claim tag to the airline counter.',
        vi: 'Khi vali bị trễ, hãy bình tĩnh và mang cuống nhận hành lý tới quầy hỗ trợ của hãng hàng không.',
      },
      {
        id: 'rst-5',
        en: 'Most locals love sharing hidden food spots when you greet them warmly and show genuine curiosity.',
        vi: 'Phần lớn người bản địa rất thích chỉ những quán ăn ngon ít người biết khi bạn chào hỏi thân thiện và thật lòng tò mò.',
      },
    ],
  },
  {
    id: 'read-email-etiquette',
    titleVi: 'Nghệ thuật viết email tiếng Anh ngắn gọn mà chuyên nghiệp',
    titleEn: 'Writing Crisp, Polite Business Emails People Actually Read',
    categoryVi: 'Công sở & Sự nghiệp',
    level: 'B1',
    readMinutes: 4,
    coverImageUrl: '/src/assets/images/video_office_standup_1795857727484.jpg',
    summaryVi:
      'Cách đặt tiêu đề email rõ ràng, viết câu mở đầu tự nhiên và chốt hành động tiếp theo không gây áp lực cho đối tác.',
    keyWords: ['subject', 'attached', 'clarify', 'update', 'appreciate', 'follow up'],
    paragraphs: [
      {
        id: 'ree-1',
        en: 'Busy teammates scan dozens of unread messages every morning before their first cup of coffee.',
        vi: 'Đồng nghiệp bận rộn lướt qua hàng chục tin nhắn chưa đọc mỗi sáng trước cả ngụm cà phê đầu tiên.',
      },
      {
        id: 'ree-2',
        en: 'A specific subject line like "Design Review Feedback Needed by Thursday" gets opened twice as fast.',
        vi: 'Một dòng tiêu đề cụ thể như "Cần góp ý thiết kế trước thứ Năm" được mở xem nhanh gấp đôi.',
      },
      {
        id: 'ree-3',
        en: 'Skip robotic openers and write warmly: "Hope your week is off to a smooth start!"',
        vi: 'Bỏ qua những câu mở đầu cứng nhắc và viết tự nhiên: "Chúc tuần mới của bạn khởi đầu suôn sẻ nhé!".',
      },
      {
        id: 'ree-4',
        en: 'Use short bullet points whenever you summarize three or more action items for a client.',
        vi: 'Hãy dùng các gạch đầu dòng ngắn gọn bất cứ khi nào bạn tóm tắt từ ba đầu việc trở lên cho khách hàng.',
      },
      {
        id: 'ree-5',
        en: 'Before clicking send, double-check that every promised file is actually attached to the thread.',
        vi: 'Trước khi bấm gửi, hãy kiểm tra kỹ xem mọi tệp đính kèm đã thực sự được tải lên thư chưa.',
      },
      {
        id: 'ree-6',
        en: 'Ending with "Thanks so much—please let me know what works best for you" feels respectful and clear.',
        vi: 'Kết thư bằng câu "Cảm ơn bạn rất nhiều—hãy cho mình biết phương án thuận tiện nhất cho bạn nhé" vừa tôn trọng vừa rõ ràng.',
      },
    ],
  },
  {
    id: 'read-digital-minimalism',
    titleVi: 'Tối giản kỹ thuật số: Lấy lại hai giờ rảnh rỗi mỗi ngày',
    titleEn: 'Digital Minimalism: Reclaiming Two Focused Hours Daily',
    categoryVi: 'Thói quen & Hiệu suất',
    level: 'B2',
    readMinutes: 4,
    coverImageUrl: '/src/assets/images/video_apartment_rent_1795859483465.jpg',
    summaryVi:
      'Làm sao thoát khỏi vòng xoáy lướt video vô thức mà vẫn tận dụng công nghệ thông minh cho việc phát triển bản thân.',
    keyWords: ['mindful', 'unplug', 'scroll', 'clarity', 'intentional', 'balance'],
    paragraphs: [
      {
        id: 'rdm-1',
        en: 'Have you ever opened an app for thirty seconds and suddenly realized forty minutes had vanished?',
        vi: 'Bạn đã bao giờ mở một ứng dụng định xem 30 giây rồi chợt nhận ra 40 phút đã trôi mất chưa?',
      },
      {
        id: 'rdm-2',
        en: 'Modern feeds are carefully engineered to trigger quick curiosity without giving you lasting satisfaction.',
        vi: 'Các bảng tin hiện đại được thiết kế tinh vi để kích thích tò mò tức thời mà không mang lại sự thỏa mãn lâu dài.',
      },
      {
        id: 'rdm-3',
        en: 'Digital minimalism does not mean throwing away your devices; it means using them intentionally.',
        vi: 'Tối giản kỹ thuật số không có nghĩa là vứt bỏ thiết bị; mà là sử dụng chúng một cách có chủ đích.',
      },
      {
        id: 'rdm-4',
        en: 'Try turning off non-essential badges so only real human messages can interrupt your afternoon.',
        vi: 'Hãy thử tắt các chấm thông báo không cần thiết để chỉ tin nhắn thật từ con người mới được phép cắt ngang buổi chiều của bạn.',
      },
      {
        id: 'rdm-5',
        en: 'Replace passive scrolling with active habits: shadow one short TED clip or cook dinner without podcasts.',
        vi: 'Thay thế việc lướt màn hình thụ động bằng thói quen chủ động: nhại theo một clip TED ngắn hoặc nấu bữa tối thật thư thái.',
      },
      {
        id: 'rdm-6',
        en: 'Within a single week, mental clutter fades and calm clarity quietly takes its place.',
        vi: 'Chỉ sau một tuần, sự rối bời trong tâm trí tan biến và nhường chỗ cho cảm giác sáng suốt bình yên.',
      },
    ],
  },
  {
    id: 'read-storytelling-interview',
    titleVi: 'Kỹ thuật kể chuyện STAR giúp bạn nổi bật trong mọi buổi phỏng vấn',
    titleEn: 'Mastering the STAR Storytelling Method in Job Interviews',
    categoryVi: 'Công sở & Sự nghiệp',
    level: 'B2',
    readMinutes: 4,
    coverImageUrl: '/src/assets/images/video_job_interview_1795858560166.jpg',
    summaryVi:
      'Hướng dẫn từng bước trả lời câu hỏi hành vi (Situation - Task - Action - Result) bằng tiếng Anh mạch lạc và thuyết phục.',
    keyWords: ['situation', 'ownership', 'measurable', 'outcome', 'stand out', 'collaborate'],
    paragraphs: [
      {
        id: 'rsi-1',
        en: 'When interviewers ask "Tell me about a tough challenge you solved," vague answers rarely stand out.',
        vi: 'Khi nhà tuyển dụng hỏi "Hãy kể về một thử thách khó bạn từng giải quyết", những câu trả lời chung chung hiếm khi gây ấn tượng.',
      },
      {
        id: 'rsi-2',
        en: 'The STAR framework keeps your story tight: Situation, Task, Action, and measurable Result.',
        vi: 'Khung kể chuyện STAR giữ câu chuyện gọn ghẽ: Bối cảnh, Nhiệm vụ, Hành động và Kết quả đo lường được.',
      },
      {
        id: 'rsi-3',
        en: 'Spend only twenty percent of your time setting the background so you do not lose the listener.',
        vi: 'Chỉ dành hai mươi phần trăm thời lượng để kể bối cảnh để tránh làm người nghe mất kiên nhẫn.',
      },
      {
        id: 'rsi-4',
        en: 'Focus heavily on what you personally built, coordinated, or improved rather than saying "we" for everything.',
        vi: 'Hãy nhấn mạnh điều chính bạn đã trực tiếp xây dựng, điều phối hoặc cải tiến thay vì dùng "chúng tôi" cho mọi thứ.',
      },
      {
        id: 'rsi-5',
        en: 'Close with one concrete metric, such as cutting response latency in half or boosting retention by fifteen percent.',
        vi: 'Chốt câu chuyện bằng một con số cụ thể, ví dụ giảm một nửa độ trễ phản hồi hoặc tăng tỷ lệ giữ chân thêm 15%.',
      },
      {
        id: 'rsi-6',
        en: 'Practicing three polished stories aloud before interview day builds unstoppable composure.',
        vi: 'Luyện nói thành tiếng ba câu chuyện trau chuốt trước ngày phỏng vấn sẽ tạo nên phong thái tự tin vững vàng.',
      },
    ],
  },
];
