import type { CefrLevel } from '../types/card';

export interface LessonVocabItem {
  word: string;
  phonetic: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
}

export interface TopicLesson {
  id: string;
  titleVi: string;
  level: CefrLevel;
  descriptionVi: string;
  readingTopicEn: string;
  vocab: LessonVocabItem[];
  dictationSentences: string[];
  quiz: {
    questionVi: string;
    options: string[];
    correctIndex: number;
  };
}

export interface PlacementQuestion {
  id: string;
  level: CefrLevel;
  promptVi: string;
  sentenceEn: string;
  options: string[];
  correctIndex: number;
}

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 'pq1',
    level: 'A1',
    promptVi: 'Chọn nghĩa đúng của từ "spoon":',
    sentenceEn: 'I eat soup with a spoon.',
    options: ['cái thìa', 'cái đĩa', 'cái nồi', 'cái nĩa'],
    correctIndex: 0,
  },
  {
    id: 'pq2',
    level: 'A1',
    promptVi: 'Điền từ đúng vào chỗ trống:',
    sentenceEn: 'She ___ water from a glass every morning.',
    options: ['drinks', 'eats', 'reads', 'wears'],
    correctIndex: 0,
  },
  {
    id: 'pq3',
    level: 'A1',
    promptVi: 'Chọn từ chỉ đồ vật thường đặt trên bàn làm việc:',
    sentenceEn: 'Put your ___ next to the notebook.',
    options: ['pillow', 'pencil', 'blanket', 'toothbrush'],
    correctIndex: 1,
  },
  {
    id: 'pq4',
    level: 'A1',
    promptVi: 'Chọn câu hỏi lịch sự khi gọi đồ uống:',
    sentenceEn: '___, please.',
    options: ['Could I get a cup of tea', 'Give tea now', 'Cup tea for me', 'Drink tea you'],
    correctIndex: 0,
  },
  {
    id: 'pq5',
    level: 'A2',
    promptVi: 'Chọn từ thích hợp nhất:',
    sentenceEn: 'Do not forget to lock the door and take your ___.',
    options: ['keys', 'curtains', 'plates', 'socks'],
    correctIndex: 0,
  },
  {
    id: 'pq6',
    level: 'A2',
    promptVi: 'Chọn nghĩa của cụm từ "take notes":',
    sentenceEn: 'I always take notes during the meeting.',
    options: ['ghi chép', 'nghỉ giải lao', 'gửi thư', 'đặt bàn'],
    correctIndex: 0,
  },
  {
    id: 'pq7',
    level: 'A2',
    promptVi: 'Hoàn thành câu giao tiếp khi đi lại:',
    sentenceEn: 'Excuse me, how long does it ___ to walk to the station?',
    options: ['take', 'make', 'do', 'bring'],
    correctIndex: 0,
  },
  {
    id: 'pq8',
    level: 'B1',
    promptVi: 'Chọn từ đúng ngữ cảnh công việc:',
    sentenceEn: 'My laptop battery died, so I need to borrow a ___.',
    options: ['charger', 'stapler', 'receipt', 'suitcase'],
    correctIndex: 0,
  },
  {
    id: 'pq9',
    level: 'B1',
    promptVi: 'Chọn cấu trúc câu tự nhiên nhất:',
    sentenceEn: 'Could you please remind me ___ my umbrella before we leave?',
    options: ['to bring', 'bringing', 'bring', 'brought'],
    correctIndex: 0,
  },
  {
    id: 'pq10',
    level: 'B1',
    promptVi: 'Chọn nghĩa phù hợp của "reusable":',
    sentenceEn: 'I carry a reusable bottle to reduce plastic waste.',
    options: ['dùng lại được nhiều lần', 'dùng một lần rồi bỏ', 'dễ vỡ khi rơi', 'không thấm nước'],
    correctIndex: 0,
  },
  {
    id: 'pq11',
    level: 'B2',
    promptVi: 'Chọn cụm động từ nghĩa là "quay lại trao đổi sau":',
    sentenceEn: 'Let us ___ after lunch once the design slides are updated.',
    options: ['circle back', 'wipe clean', 'wrap up', 'put off'],
    correctIndex: 0,
  },
  {
    id: 'pq12',
    level: 'B2',
    promptVi: 'Chọn từ học thuật phù hợp nhất:',
    sentenceEn: 'Small daily improvements ___ over months into fluent speaking.',
    options: ['compound', 'overestimate', 'relocate', 'automate'],
    correctIndex: 0,
  },
];

export const TOPIC_LESSONS: TopicLesson[] = [
  {
    id: 'kitchen-a1',
    titleVi: 'Trong nhà bếp & Bữa sáng',
    level: 'A1',
    descriptionVi: 'Những vật dụng quen thuộc khi nấu ăn, pha trà và ăn uống hàng ngày.',
    readingTopicEn: 'Preparing a warm, healthy breakfast in a cozy kitchen',
    vocab: [
      {
        word: 'spoon',
        phonetic: '/spuːn/',
        meaningVi: 'cái thìa, muỗng',
        exampleEn: 'Please pass me a clean spoon for the soup.',
        exampleVi: 'Làm ơn đưa giúp tôi một cái thìa sạch để ăn súp.',
      },
      {
        word: 'bowl',
        phonetic: '/bəʊl/',
        meaningVi: 'cái bát, tô',
        exampleEn: 'She puts warm oats and fruit into a ceramic bowl.',
        exampleVi: 'Cô ấy cho yến mạch ấm và trái cây vào chiếc bát gốm.',
      },
      {
        word: 'kettle',
        phonetic: '/ˈketl/',
        meaningVi: 'ấm đun nước',
        exampleEn: 'The electric kettle is boiling on the counter.',
        exampleVi: 'Ấm đun nước điện đang sôi trên mặt bếp.',
      },
      {
        word: 'plate',
        phonetic: '/pleɪt/',
        meaningVi: 'cái đĩa',
        exampleEn: 'There is sliced mango and fresh berries on the plate.',
        exampleVi: 'Có xoài thái lát và quả mọng tươi trên đĩa.',
      },
      {
        word: 'apron',
        phonetic: '/ˈeɪ.prən/',
        meaningVi: 'chiếc tạp dề nấu ăn',
        exampleEn: 'Put on a cotton apron before frying eggs.',
        exampleVi: 'Hãy đeo tạp dề vải trước khi chiên trứng nhé.',
      },
    ],
    dictationSentences: [
      'Please pass me a clean spoon.',
      'The kettle is boiling on the counter.',
      'She puts warm rice into the ceramic bowl.',
    ],
    quiz: {
      questionVi: 'Vật nào dùng để đun nước sôi pha trà?',
      options: ['kettle', 'bowl', 'plate', 'spoon'],
      correctIndex: 0,
    },
  },
  {
    id: 'cafe-a1',
    titleVi: 'Ở quán cà phê & Gọi món',
    level: 'A1',
    descriptionVi: 'Từ vựng gọi đồ uống, chọn sữa thực vật và thanh toán tự nhiên.',
    readingTopicEn: 'Ordering an iced latte at a busy neighborhood cafe',
    vocab: [
      {
        word: 'mug',
        phonetic: '/mʌɡ/',
        meaningVi: 'cốc sứ có quai',
        exampleEn: 'He holds a warm ceramic mug of green tea.',
        exampleVi: 'Anh ấy cầm một chiếc cốc sứ trà xanh ấm.',
      },
      {
        word: 'napkin',
        phonetic: '/ˈnæpkɪn/',
        meaningVi: 'khăn giấy ăn',
        exampleEn: 'Take a paper napkin from the wooden box.',
        exampleVi: 'Lấy một tờ khăn giấy từ hộp gỗ nhé.',
      },
      {
        word: 'straw',
        phonetic: '/strɔː/',
        meaningVi: 'ống hút',
        exampleEn: 'I prefer iced coffee without a plastic straw.',
        exampleVi: 'Tôi thích cà phê đá không dùng ống hút nhựa.',
      },
      {
        word: 'receipt',
        phonetic: '/rɪˈsiːt/',
        meaningVi: 'hóa đơn thanh toán',
        exampleEn: 'Would you like a paper receipt with your order?',
        exampleVi: 'Bạn có muốn lấy hóa đơn giấy kèm đơn hàng không?',
      },
      {
        word: 'barista',
        phonetic: '/bəˈriː.stə/',
        meaningVi: 'nhân viên pha chế cà phê',
        exampleEn: 'The barista recommended an iced oat-milk latte.',
        exampleVi: 'Nhân viên pha chế gợi ý một ly latte đá sữa yến mạch.',
      },
    ],
    dictationSentences: [
      'He holds a warm ceramic mug.',
      'Would you like a paper receipt?',
      'Could I get an iced latte with oat milk, please?',
    ],
    quiz: {
      questionVi: '"receipt" (/rɪˈsiːt/) có nghĩa là gì?',
      options: ['hóa đơn thanh toán', 'khăn giấy ăn', 'ống hút', 'cái muỗng'],
      correctIndex: 0,
    },
  },
  {
    id: 'office-a2',
    titleVi: 'Bàn làm việc & Công cụ Số',
    level: 'A2',
    descriptionVi: 'Đồ dùng công sở, thiết bị làm việc và giao tiếp nơi văn phòng.',
    readingTopicEn: 'Organizing a tidy desk before a morning standup call',
    vocab: [
      {
        word: 'keyboard',
        phonetic: '/ˈkiːbɔːd/',
        meaningVi: 'bàn phím',
        exampleEn: 'This quiet keyboard feels comfortable to type on.',
        exampleVi: 'Bàn phím êm này gõ rất thoải mái.',
      },
      {
        word: 'notebook',
        phonetic: '/ˈnəʊtbʊk/',
        meaningVi: 'quyển sổ tay',
        exampleEn: 'I write daily priorities in my paper notebook.',
        exampleVi: 'Tôi ghi các việc ưu tiên hàng ngày vào sổ tay giấy.',
      },
      {
        word: 'charger',
        phonetic: '/ˈtʃɑːdʒə(r)/',
        meaningVi: 'cục sạc',
        exampleEn: 'Keep an extra phone charger inside your bag.',
        exampleVi: 'Hãy để thêm một cục sạc điện thoại trong túi của bạn.',
      },
      {
        word: 'headphones',
        phonetic: '/ˈhedfəʊnz/',
        meaningVi: 'tai nghe chụp đầu',
        exampleEn: 'She wears noise-canceling headphones during online calls.',
        exampleVi: 'Cô ấy đeo tai nghe chống ồn trong các cuộc gọi trực tuyến.',
      },
      {
        word: 'monitor',
        phonetic: '/ˈmɒn.ɪ.tər/',
        meaningVi: 'màn hình máy tính',
        exampleEn: 'Adjust your monitor height to keep a comfortable posture.',
        exampleVi: 'Chỉnh độ cao màn hình để giữ tư thế ngồi thoải mái.',
      },
    ],
    dictationSentences: [
      'I write daily tasks in my notebook.',
      'Keep an extra charger inside your bag.',
      'She wears headphones during online calls.',
    ],
    quiz: {
      questionVi: 'Bạn dùng vật nào để sạc pin điện thoại hoặc máy tính?',
      options: ['charger', 'keyboard', 'notebook', 'napkin'],
      correctIndex: 0,
    },
  },
  {
    id: 'travel-b1',
    titleVi: 'Di chuyển, Sân bay & Du lịch',
    level: 'B1',
    descriptionVi: 'Từ vựng và mẫu câu phản xạ khi đi công tác hoặc du lịch tự túc.',
    readingTopicEn: 'Packing light and navigating international airport boarding gates',
    vocab: [
      {
        word: 'backpack',
        phonetic: '/ˈbækpæk/',
        meaningVi: 'ba lô',
        exampleEn: 'Pack light so your backpack stays comfortable all day.',
        exampleVi: 'Xếp đồ gọn nhẹ để đeo ba lô thoải mái suốt cả ngày.',
      },
      {
        word: 'umbrella',
        phonetic: '/ʌmˈbrelə/',
        meaningVi: 'cái ô, cây dù',
        exampleEn: 'Bring a folding umbrella in case it rains.',
        exampleVi: 'Mang theo ô gấp phòng khi trời mưa.',
      },
      {
        word: 'passport',
        phonetic: '/ˈpɑːspɔːt/',
        meaningVi: 'hộ chiếu',
        exampleEn: 'Keep your passport and boarding pass in a safe pocket.',
        exampleVi: 'Hãy giữ hộ chiếu và thẻ lên máy bay ở ngăn túi an toàn.',
      },
      {
        word: 'itinerary',
        phonetic: '/aɪˈtɪn.ə.rer.i/',
        meaningVi: 'lịch trình chuyến đi',
        exampleEn: 'Save your hotel itinerary offline before landing.',
        exampleVi: 'Hãy lưu lịch trình khách sạn ngoại tuyến trước khi hạ cánh.',
      },
      {
        word: 'layover',
        phonetic: '/ˈleɪ.oʊ.vər/',
        meaningVi: 'thời gian quá cảnh chờ bay tiếp',
        exampleEn: 'We have a ninety-minute layover before the connecting flight.',
        exampleVi: 'Chúng ta có 90 phút quá cảnh trước chuyến bay nối tiếp.',
      },
    ],
    dictationSentences: [
      'Bring a folding umbrella in case it rains.',
      'Refill your water bottle before boarding.',
      'Keep your passport in a safe pocket.',
    ],
    quiz: {
      questionVi: 'Từ nào chỉ khoảng thời gian chờ nối chuyến tại sân bay trung chuyển?',
      options: ['layover', 'passport', 'backpack', 'receipt'],
      correctIndex: 0,
    },
  },
  {
    id: 'health-b1',
    titleVi: 'Sức khỏe, Giấc ngủ & Năng lượng',
    level: 'B1',
    descriptionVi: 'Diễn đạt thói quen ngủ nghỉ, vận động và giữ tinh thần tỉnh táo.',
    readingTopicEn: 'Building evening habits for deeper sleep and morning energy',
    vocab: [
      {
        word: 'recharge',
        phonetic: '/ˌriːˈtʃɑːrdʒ/',
        meaningVi: 'nạp lại năng lượng',
        exampleEn: 'A short walk outside helps me recharge after afternoon calls.',
        exampleVi: 'Đi bộ ngắn ngoài trời giúp tôi nạp lại năng lượng sau giờ họp.',
      },
      {
        word: 'posture',
        phonetic: '/ˈpɑːs.tʃər/',
        meaningVi: 'tư thế đứng, ngồi',
        exampleEn: 'Good posture reduces neck fatigue while studying.',
        exampleVi: 'Tư thế đúng giúp giảm mỏi cổ khi học tập.',
      },
      {
        word: 'hydration',
        phonetic: '/haɪˈdreɪ.ʃən/',
        meaningVi: 'việc cung cấp đủ nước cho cơ thể',
        exampleEn: 'Proper hydration keeps your focus steady all afternoon.',
        exampleVi: 'Uống đủ nước giúp giữ sự tập trung ổn định suốt buổi chiều.',
      },
      {
        word: 'unplug',
        phonetic: '/ʌnˈplʌɡ/',
        meaningVi: 'tạm ngắt thiết bị điện tử để nghỉ ngơi',
        exampleEn: 'Unplug from social feeds one hour before sleep.',
        exampleVi: 'Ngắt kết nối mạng xã hội một tiếng trước giờ ngủ.',
      },
    ],
    dictationSentences: [
      'A short walk helps me recharge after work.',
      'Unplug from social feeds one hour before sleep.',
    ],
    quiz: {
      questionVi: '"unplug" vào buổi tối khuyên bạn nên làm gì?',
      options: ['Tạm ngắt kết nối màn hình điện tử', 'Uống thêm cà phê đậm đặc', 'Làm thêm việc tới khuya', 'Tăng độ sáng điện thoại'],
      correctIndex: 0,
    },
  },
  {
    id: 'presentation-b2',
    titleVi: 'Thuyết trình & Diễn đạt Học thuật',
    level: 'B2',
    descriptionVi: 'Cấu trúc thuyết trình số liệu, lập luận mạch lạc và dẫn dắt người nghe.',
    readingTopicEn: 'Presenting quarterly growth metrics with clear takeaways',
    vocab: [
      {
        word: 'revenue',
        phonetic: '/ˈrev.ə.njuː/',
        meaningVi: 'doanh thu',
        exampleEn: 'Annual revenue climbed twenty-eight percent year over year.',
        exampleVi: 'Doanh thu năm tăng hai mươi tám phần trăm so với cùng kỳ.',
      },
      {
        word: 'surge',
        phonetic: '/sɜːrdʒ/',
        meaningVi: 'đợt tăng vọt mạnh mẽ',
        exampleEn: 'The sharpest surge followed our simplified onboarding.',
        exampleVi: 'Đợt tăng vọt mạnh nhất diễn ra sau khi đơn giản hóa bước đầu.',
      },
      {
        word: 'consistency',
        phonetic: '/kənˈsɪs.tən.si/',
        meaningVi: 'sự kiên trì đều đặn, nhất quán',
        exampleEn: 'Consistency beats intensity when mastering any language.',
        exampleVi: 'Sự đều đặn luôn thắng cường độ dồn dập khi làm chủ ngôn ngữ.',
      },
      {
        word: 'articulate',
        phonetic: '/ɑːrˈtɪk.jə.lət/',
        meaningVi: 'trình bày rõ ràng, khúc chiết',
        exampleEn: 'Stories help presenters articulate complex trends clearly.',
        exampleVi: 'Câu chuyện giúp diễn giả trình bày xu hướng phức tạp thật rõ ràng.',
      },
    ],
    dictationSentences: [
      'Consistency beats intensity in language learning.',
      'Annual revenue climbed twenty-eight percent year over year.',
    ],
    quiz: {
      questionVi: 'Trong biểu đồ tăng trưởng, "sharpest surge" nghĩa là gì?',
      options: ['đợt tăng vọt mạnh nhất', 'mức sụt giảm nhẹ', 'chi phí vận hành cố định', 'kỳ nghỉ lễ kéo dài'],
      correctIndex: 0,
    },
  },
];
