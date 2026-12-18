import type { CefrLevel } from '../types/card';

export interface GrammarExample {
  en: string;
  vi: string;
}

export interface GrammarTopic {
  id: string;
  level: CefrLevel;
  categoryVi: string;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  formulaEn: string;
  usagePointsVi: string[];
  examples: GrammarExample[];
  commonMistake: {
    wrong: string;
    right: string;
    noteVi: string;
  };
  quiz: {
    promptVi: string;
    options: string[];
    correctIndex: number;
    explanationVi: string;
  };
}

export interface KnowledgeCollocation {
  id: string;
  level: CefrLevel;
  phrase: string;
  ipa: string;
  partOfSpeech: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  noteVi: string;
}

export const GRAMMAR_TOPICS: GrammarTopic[] = [
  {
    id: 'gram-present-simple-cont',
    level: 'A1',
    categoryVi: 'Thì cơ bản',
    titleVi: 'Hiện tại đơn vs Hiện tại tiếp diễn',
    titleEn: 'Present Simple vs. Present Continuous',
    summaryVi:
      'Dùng Hiện tại đơn cho thói quen, lịch trình cố định và sự thật hiển nhiên; dùng Hiện tại tiếp diễn cho việc đang diễn ra ngay lúc nói hoặc kế hoạch tạm thời.',
    formulaEn: 'S + V(s/es)  vs.  S + am/is/are + V-ing',
    usagePointsVi: [
      'Hiện tại đơn đi với always, usually, every morning, on Mondays.',
      'Hiện tại tiếp diễn đi với now, right now, at the moment, today.',
      'Động từ trạng thái (know, want, believe, understand) hiếm khi chia -ing.',
    ],
    examples: [
      {
        en: 'I usually drink black coffee before work, but today I am having green tea.',
        vi: 'Tôi thường uống cà phê đen trước khi làm, nhưng hôm nay tôi đang uống trà xanh.',
      },
      {
        en: 'She speaks three languages and is currently learning Japanese.',
        vi: 'Cô ấy nói được ba thứ tiếng và hiện đang học tiếng Nhật.',
      },
    ],
    commonMistake: {
      wrong: 'I am knowing the answer now.',
      right: 'I know the answer now.',
      noteVi: '"Know" là động từ trạng thái (stative verb) nên không chia dạng tiếp diễn.',
    },
    quiz: {
      promptVi: 'Chọn câu đúng để nói về việc đang diễn ra ngay bây giờ:',
      options: [
        'Listen! Someone knocks at the door.',
        'Listen! Someone is knocking at the door.',
        'Listen! Someone knocking at the door.',
      ],
      correctIndex: 1,
      explanationVi: 'Có tín hiệu "Listen!" chỉ hành động đang xảy ra ngay lúc nói nên dùng is + V-ing.',
    },
  },
  {
    id: 'gram-past-used-to',
    level: 'A1',
    categoryVi: 'Thì quá khứ',
    titleVi: 'Quá khứ đơn & Cấu trúc "Used to"',
    titleEn: 'Past Simple & Used to',
    summaryVi:
      'Quá khứ đơn kể hành động đã hoàn tất tại một thời điểm xác định. "Used to + V" diễn tả thói quen trong quá khứ nhưng nay không còn nữa.',
    formulaEn: 'S + V2/V-ed  |  S + used to + V-inf  (Phủ định: didn’t use to + V)',
    usagePointsVi: [
      'Luôn chia Quá khứ đơn khi có mốc thời gian cụ thể: yesterday, last week, two days ago.',
      'Sau "did / didn’t", động từ trở về nguyên mẫu (didn’t go, didn’t use to).',
      'Tránh nhầm "used to + V" (đã từng) với "be used to + V-ing" (quen với việc gì).',
    ],
    examples: [
      {
        en: 'We missed the early bus yesterday morning, so we took a taxi.',
        vi: 'Sáng hôm qua chúng tôi lỡ chuyến xe buýt sớm nên đã đi taxi.',
      },
      {
        en: 'I used to stay up past midnight, but now I sleep at 10:30 p.m.',
        vi: 'Trước đây tôi từng thức quá nửa đêm, nhưng giờ tôi ngủ lúc 10:30 tối.',
      },
    ],
    commonMistake: {
      wrong: 'Did you went to the workshop last Friday?',
      right: 'Did you go to the workshop last Friday?',
      noteVi: 'Khi đã mượn trợ động từ "Did", động từ chính giữ nguyên mẫu "go".',
    },
    quiz: {
      promptVi: 'Hoàn thành câu: "When I was a student, I _____ live near the library."',
      options: ['use to', 'used to', 'am used to'],
      correctIndex: 1,
      explanationVi: 'Kể thói quen trong quá khứ (nay không còn) dùng "used to + V nguyên mẫu".',
    },
  },
  {
    id: 'gram-present-perfect',
    level: 'A2',
    categoryVi: 'Kết nối quá khứ - hiện tại',
    titleVi: 'Hiện tại hoàn thành vs Quá khứ đơn',
    titleEn: 'Present Perfect vs. Past Simple',
    summaryVi:
      'Hiện tại hoàn thành nhấn mạnh trải nghiệm tích lũy hoặc kết quả còn ảnh hưởng đến hiện tại (không cần nêu rõ thời điểm). Quá khứ đơn gắn với mốc thời gian đã đóng.',
    formulaEn: 'S + have/has + V3/V-ed  (since, for, already, yet, ever)',
    usagePointsVi: [
      'Dùng "for + khoảng thời gian" (for 3 years) và "since + mốc thời gian" (since 2022).',
      '"Already" đứng trong câu khẳng định; "yet" đặt cuối câu phủ định hoặc nghi vấn.',
      'Hỏi "Have you ever...?" cho trải nghiệm, sau đó kể chi tiết bằng Quá khứ đơn.',
    ],
    examples: [
      {
        en: 'I have lived in Ho Chi Minh City for five years, and I moved here in 2021.',
        vi: 'Tôi đã sống ở TP.HCM được 5 năm, và tôi chuyển tới đây vào năm 2021.',
      },
      {
        en: 'Have you sent the updated schedule to the team yet?',
        vi: 'Bạn đã gửi lịch trình cập nhật cho cả nhóm chưa?',
      },
    ],
    commonMistake: {
      wrong: 'I have finished the report yesterday evening.',
      right: 'I finished the report yesterday evening.',
      noteVi: 'Vì có "yesterday evening" là mốc thời gian cụ thể đã kết thúc, phải dùng Quá khứ đơn.',
    },
    quiz: {
      promptVi: 'Chọn câu tự nhiên và đúng ngữ pháp nhất:',
      options: [
        'She has worked here since four years.',
        'She worked here since 2022.',
        'She has worked here since 2022.',
      ],
      correctIndex: 2,
      explanationVi: '"Since" đi kèm mốc thời gian (2022) và dùng với thì Hiện tại hoàn thành.',
    },
  },
  {
    id: 'gram-polite-modals',
    level: 'A2',
    categoryVi: 'Giao tiếp lịch sự',
    titleVi: 'Động từ khiếm khuyết lịch sự (Could / Would / Might)',
    titleEn: 'Polite Modals in Daily & Office English',
    summaryVi:
      'Trong tiếng Anh giao tiếp và công sở, dùng "Could you...", "Would you mind...", "May I..." giúp lời đề nghị mềm mại, chuyên nghiệp hơn hẳn câu mệnh lệnh.',
    formulaEn: 'Could/Would you + V-inf?  |  Would you mind + V-ing?',
    usagePointsVi: [
      'Thay "Give me the menu" bằng "Could I have the menu, please?" hoặc "I’d like...".',
      'Sau "Would you mind..." luôn dùng V-ing (Would you mind speaking a bit slower?).',
      'Dùng "Should / Ought to" để khuyên nhẹ nhàng; "Might / Could" khi nêu khả năng chưa chắc.',
    ],
    examples: [
      {
        en: 'Would you mind turning down the air conditioner slightly?',
        vi: 'Bạn có phiền giảm nhẹ máy lạnh một chút không?',
      },
      {
        en: 'Could we circle back to that point after we review the budget?',
        vi: 'Chúng ta quay lại ý đó sau khi xem qua ngân sách được không?',
      },
    ],
    commonMistake: {
      wrong: 'Would you mind to open the window?',
      right: 'Would you mind opening the window?',
      noteVi: 'Sau cụm "Would you mind" phải dùng danh động từ V-ing, không dùng "to V".',
    },
    quiz: {
      promptVi: 'Câu nhờ đồng nghiệp gửi file lịch sự và đúng ngữ pháp:',
      options: [
        'Would you mind sending me the latest slides?',
        'Would you mind to send me the latest slides?',
        'Send me the latest slides right now.',
      ],
      correctIndex: 0,
      explanationVi: '"Would you mind + V-ing" là mẫu đề nghị vừa lịch sự vừa chuẩn cấu trúc.',
    },
  },
  {
    id: 'gram-conditionals',
    level: 'B1',
    categoryVi: 'Câu điều kiện',
    titleVi: 'Câu điều kiện loại 1 & loại 2',
    titleEn: 'First & Second Conditionals',
    summaryVi:
      'Loại 1 nói về điều kiện có thật có thể xảy ra ở hiện tại/tương lai. Loại 2 giả định điều trái với thực tế hiện tại hoặc khó xảy ra.',
    formulaEn: 'Loại 1: If + Hiện tại đơn, S + will/can + V  |  Loại 2: If + Quá khứ đơn, S + would/could + V',
    usagePointsVi: [
      'Không dùng "will" bên trong mệnh đề "If" (nói "If it rains", không nói "If it will rain").',
      'Ở điều kiện loại 2, dùng "were" cho mọi ngôi trong văn phong chuẩn: "If I were you...".',
      'Có thể dùng "unless" (= if ... not) để rút gọn câu điều kiện phủ định.',
    ],
    examples: [
      {
        en: 'If we leave before 7 a.m., we will avoid the morning rush hour.',
        vi: 'Nếu mình xuất phát trước 7 giờ sáng, mình sẽ tránh được giờ cao điểm buổi sáng.',
      },
      {
        en: 'If I had more free time this quarter, I would take a photography course.',
        vi: 'Nếu quý này tôi có nhiều thời gian rảnh hơn, tôi sẽ đăng ký một khóa nhiếp ảnh.',
      },
    ],
    commonMistake: {
      wrong: 'If I will see Lan tomorrow, I will tell her.',
      right: 'If I see Lan tomorrow, I will tell her.',
      noteVi: 'Mệnh đề "If" của điều kiện loại 1 luôn chia Hiện tại đơn dù nói về tương lai.',
    },
    quiz: {
      promptVi: 'Điền dạng đúng: "If I _____ you, I would practice shadowing for 10 minutes a day."',
      options: ['am', 'was', 'were'],
      correctIndex: 2,
      explanationVi: 'Mẫu khuyên nhủ giả định chuẩn luôn dùng "If I were you, I would...".',
    },
  },
  {
    id: 'gram-passive-relative',
    level: 'B1',
    categoryVi: 'Cấu trúc câu nâng cao',
    titleVi: 'Câu bị động & Mệnh đề quan hệ',
    titleEn: 'Passive Voice & Relative Clauses',
    summaryVi:
      'Câu bị động nhấn mạnh kết quả hoặc đối tượng chịu tác động. Mệnh đề quan hệ (who, which, that, where) giúp gộp hai ý rời thành một câu mượt mà, giàu thông tin.',
    formulaEn: 'Bị động: S + be + V3/V-ed (+ by O)  |  Quan hệ: Noun + who/which/that + ...',
    usagePointsVi: [
      'Dùng bị động khi người thực hiện không quan trọng hoặc không rõ ("The package was delivered").',
      '"Who" thay cho người, "which" thay cho vật, "that" thay linh hoạt trong mệnh đề xác định.',
      'Có thể lược bỏ đại từ quan hệ khi nó làm tân ngữ: "The video (that) I watched yesterday".',
    ],
    examples: [
      {
        en: 'The monthly report is reviewed every Friday before it is shared with clients.',
        vi: 'Báo cáo tháng được rà soát mỗi thứ Sáu trước khi gửi cho khách hàng.',
      },
      {
        en: 'The app that recommends flashcards based on memory decay is super helpful.',
        vi: 'Ứng dụng gợi ý thẻ học theo độ suy giảm trí nhớ cực kỳ hữu ích.',
      },
    ],
    commonMistake: {
      wrong: 'The email was send to everyone by mistake.',
      right: 'The email was sent to everyone by mistake.',
      noteVi: 'Câu bị động luôn dùng quá khứ phân từ V3 ("sent"), không dùng nguyên mẫu ("send").',
    },
    quiz: {
      promptVi: 'Chọn đại từ đúng: "The speaker _____ gave that TED talk inspired millions."',
      options: ['which', 'who', 'where'],
      correctIndex: 1,
      explanationVi: '"The speaker" chỉ người và làm chủ ngữ nên dùng "who" (hoặc "that").',
    },
  },
  {
    id: 'gram-gerund-infinitive',
    level: 'B2',
    categoryVi: 'Tinh tế ngữ nghĩa',
    titleVi: 'To-V hay V-ing khi đổi nghĩa hoàn toàn',
    titleEn: 'Gerunds vs. Infinitives with Meaning Shift',
    summaryVi:
      'Một số động từ (stop, remember, forget, try, regret) thay đổi hoàn toàn ý nghĩa tùy theo bạn dùng "to V" hay "V-ing" phía sau.',
    formulaEn: 'stop V-ing (bỏ hẳn) vs. stop to V (dừng lại để làm việc khác)',
    usagePointsVi: [
      '"Remember to V" = nhớ phải làm việc cần làm; "Remember V-ing" = nhớ lại ký ức đã làm.',
      '"Try to V" = cố gắng hết sức; "Try V-ing" = thử làm một cách mới xem hiệu quả không.',
      'Sau giới từ (in, on, at, without, look forward to) luôn dùng V-ing.',
    ],
    examples: [
      {
        en: 'We stopped to grab a quick coffee on our way to the conference.',
        vi: 'Chúng tôi dừng xe lại để mua nhanh ly cà phê trên đường tới hội thảo.',
      },
      {
        en: 'Try shadowing one short TED clip every morning for two weeks.',
        vi: 'Hãy thử nhại lại một đoạn TED ngắn mỗi sáng trong hai tuần xem sao.',
      },
    ],
    commonMistake: {
      wrong: 'I look forward to hear from you soon.',
      right: 'I look forward to hearing from you soon.',
      noteVi: 'Ở cụm "look forward to", "to" là giới từ nên động từ theo sau luôn ở dạng V-ing.',
    },
    quiz: {
      promptVi: 'Bạn muốn dặn bạn mình đừng quên khóa cửa trước khi ra ngoài:',
      options: [
        'Remember locking the door before you leave.',
        'Remember to lock the door before you leave.',
        'Remember lock the door before you leave.',
      ],
      correctIndex: 1,
      explanationVi: 'Nhắc nhở một việc cần thực hiện ở phía trước phải dùng "remember to V".',
    },
  },
  {
    id: 'gram-discourse-cleft',
    level: 'B2',
    categoryVi: 'Diễn đạt lưu loát B2',
    titleVi: 'Từ nối mạch lạc & Câu chẻ nhấn mạnh ý',
    titleEn: 'Discourse Markers & Cleft Sentences',
    summaryVi:
      'Người nói tiếng Anh trôi chảy dùng các cụm dẫn tự nhiên và câu chẻ ("What matters is...", "It was X that...") để làm nổi bật thông điệp chính khi thuyết trình hay tranh luận.',
    formulaEn: 'What + S + V + is/was + ...  |  It is/was + [trọng tâm] + that + ...',
    usagePointsVi: [
      'Dùng "As far as I’m concerned..." / "From my perspective..." khi nêu quan điểm lịch sự.',
      'Dùng "On the other hand" / "Even though" để chuyển hướng lập luận mạch lạc.',
      'Sau "Despite / In spite of" là cụm danh từ hoặc V-ing; sau "Although" là mệnh đề S + V.',
    ],
    examples: [
      {
        en: 'What really makes a difference is reviewing new words in real video scenes.',
        vi: 'Điều thực sự tạo nên khác biệt là ôn từ mới ngay trong ngữ cảnh video thật.',
      },
      {
        en: 'Despite feeling nervous at first, she delivered a clear presentation.',
        vi: 'Dù ban đầu thấy hồi hộp, cô ấy vẫn trình bày bài thuyết trình rất mạch lạc.',
      },
    ],
    commonMistake: {
      wrong: 'Despite it rained heavily, we went out for dinner.',
      right: 'Although it rained heavily, we went out for dinner.',
      noteVi: 'Sau "Despite" không đi trực tiếp với mệnh đề đầy đủ "S + V"; hãy dùng "Although" hoặc "Despite the heavy rain".',
    },
    quiz: {
      promptVi: 'Chọn câu đúng ngữ pháp:',
      options: [
        'In spite of the busy schedule, he joined every session.',
        'In spite of he was busy, he joined every session.',
        'Although the busy schedule, he joined every session.',
      ],
      correctIndex: 0,
      explanationVi: '"In spite of" đi với cụm danh từ ("the busy schedule"), còn "Although" đi với mệnh đề.',
    },
  },
];

export const COLLOCATION_ITEMS: KnowledgeCollocation[] = [
  {
    id: 'col-1',
    level: 'A2',
    phrase: 'make up one’s mind',
    ipa: '/meɪk ʌp wʌnz maɪnd/',
    partOfSpeech: 'cụm động từ',
    meaningVi: 'quyết định, chọn lựa dứt khoát',
    exampleEn: 'I finally made up my mind to practice English 15 minutes every morning.',
    exampleVi: 'Cuối cùng tôi đã quyết định luyện tiếng Anh 15 phút mỗi sáng.',
    noteVi: 'Dùng thay cho "decide" để nghe tự nhiên hơn trong hội thoại.',
  },
  {
    id: 'col-2',
    level: 'B1',
    phrase: 'circle back',
    ipa: '/ˈsɜːrkl bæk/',
    partOfSpeech: 'cụm động từ',
    meaningVi: 'quay lại trao đổi tiếp sau khi có thêm thông tin',
    exampleEn: 'Let’s circle back to the design feedback after lunch.',
    exampleVi: 'Mình quay lại phần góp ý thiết kế sau bữa trưa nhé.',
    noteVi: 'Rất phổ biến trong họp nhóm và email công sở.',
  },
  {
    id: 'col-3',
    level: 'B1',
    phrase: 'wrap up',
    ipa: '/ræp ʌp/',
    partOfSpeech: 'cụm động từ',
    meaningVi: 'tổng kết, khép lại công việc / buổi họp',
    exampleEn: 'We have five minutes left, so let’s wrap up our main action items.',
    exampleVi: 'Còn năm phút nữa, hãy chốt lại các đầu việc chính nhé.',
    noteVi: 'Có thể dùng cho cả cuộc họp, bài học hoặc dự án.',
  },
  {
    id: 'col-4',
    level: 'A2',
    phrase: 'lose track of time',
    ipa: '/luːz træk əv taɪm/',
    partOfSpeech: 'thành ngữ',
    meaningVi: 'mải mê đến quên cả thời gian',
    exampleEn: 'The podcast was so engaging that I completely lost track of time.',
    exampleVi: 'Tập podcast cuốn hút đến mức tôi quên bẵng mất thời gian.',
    noteVi: 'Thường đi kèm trạng từ "completely".',
  },
  {
    id: 'col-5',
    level: 'B1',
    phrase: 'figure out',
    ipa: '/ˈfɪɡjər aʊt/',
    partOfSpeech: 'cụm động từ',
    meaningVi: 'tìm ra lời giải, hiểu ra nguyên nhân',
    exampleEn: 'It took us an hour to figure out why the audio was delayed.',
    exampleVi: 'Chúng tôi mất một tiếng mới tìm ra lý do âm thanh bị trễ.',
    noteVi: 'Dùng tự nhiên hơn "find the solution to" trong văn nói.',
  },
  {
    id: 'col-6',
    level: 'B2',
    phrase: 'on the same page',
    ipa: '/ɒn ðə seɪm peɪdʒ/',
    partOfSpeech: 'thành ngữ',
    meaningVi: 'hiểu thống nhất và đồng thuận với nhau',
    exampleEn: 'Before we start coding, let’s make sure everyone is on the same page.',
    exampleVi: 'Trước khi bắt đầu lập trình, hãy đảm bảo cả nhóm hiểu thống nhất nhé.',
    noteVi: 'Thường đi với động từ "be" hoặc "get".',
  },
  {
    id: 'col-7',
    level: 'A1',
    phrase: 'take a break',
    ipa: '/teɪk ə breɪk/',
    partOfSpeech: 'kết hợp từ',
    meaningVi: 'nghỉ giải lao một lát',
    exampleEn: 'You have studied for two hours—let’s take a quick break.',
    exampleVi: 'Bạn học liên tục hai tiếng rồi—nghỉ giải lao một lát đi.',
    noteVi: 'Luôn dùng động từ "take" (không dùng "do a break").',
  },
  {
    id: 'col-8',
    level: 'B2',
    phrase: 'pay off',
    ipa: '/peɪ ɒf/',
    partOfSpeech: 'cụm động từ',
    meaningVi: 'mang lại thành quả xứng đáng',
    exampleEn: 'Consistent daily practice always pays off in the long run.',
    exampleVi: 'Việc luyện tập đều đặn mỗi ngày về lâu dài luôn đền đáp xứng đáng.',
    noteVi: 'Thường dùng làm nội động từ (không cần tân ngữ theo sau).',
  },
];
