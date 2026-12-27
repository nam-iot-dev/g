import { lookupLocalVideoGlossary } from '../data/videoGlossary';
import type { DefinedWordResult } from '../types/card';

export interface CoreIpaEntry {
  phonetic: string;
  partOfSpeech: string;
  meaningVi: string;
}

const CORE_IPA_MAP: Record<string, CoreIpaEntry> = {
  // Pronouns & function words
  i: { phonetic: '/aɪ/', partOfSpeech: 'đại từ', meaningVi: 'tôi, mình' },
  you: { phonetic: '/juː/', partOfSpeech: 'đại từ', meaningVi: 'bạn, các bạn' },
  we: { phonetic: '/wiː/', partOfSpeech: 'đại từ', meaningVi: 'chúng tôi, chúng ta' },
  they: { phonetic: '/ðeɪ/', partOfSpeech: 'đại từ', meaningVi: 'họ' },
  he: { phonetic: '/hiː/', partOfSpeech: 'đại từ', meaningVi: 'anh ấy' },
  she: { phonetic: '/ʃiː/', partOfSpeech: 'đại từ', meaningVi: 'cô ấy' },
  it: { phonetic: '/ɪt/', partOfSpeech: 'đại từ', meaningVi: 'nó, điều đó' },
  your: { phonetic: '/jʊr/', partOfSpeech: 'tính từ sở hữu', meaningVi: 'của bạn' },
  my: { phonetic: '/maɪ/', partOfSpeech: 'tính từ sở hữu', meaningVi: 'của tôi' },
  our: { phonetic: '/aʊər/', partOfSpeech: 'tính từ sở hữu', meaningVi: 'của chúng ta' },
  their: { phonetic: '/ðer/', partOfSpeech: 'tính từ sở hữu', meaningVi: 'của họ' },
  this: { phonetic: '/ðɪs/', partOfSpeech: 'đại từ', meaningVi: 'này' },
  that: { phonetic: '/ðæt/', partOfSpeech: 'đại từ', meaningVi: 'đó, kia' },
  these: { phonetic: '/ðiːz/', partOfSpeech: 'đại từ', meaningVi: 'những cái này' },
  those: { phonetic: '/ðoʊz/', partOfSpeech: 'đại từ', meaningVi: 'những cái kia' },
  who: { phonetic: '/huː/', partOfSpeech: 'đại từ', meaningVi: 'ai, người mà' },
  what: { phonetic: '/wʌt/', partOfSpeech: 'từ để hỏi', meaningVi: 'cái gì' },
  when: { phonetic: '/wen/', partOfSpeech: 'từ để hỏi', meaningVi: 'khi nào' },
  where: { phonetic: '/wer/', partOfSpeech: 'từ để hỏi', meaningVi: 'ở đâu' },
  why: { phonetic: '/waɪ/', partOfSpeech: 'từ để hỏi', meaningVi: 'tại sao' },
  how: { phonetic: '/haʊ/', partOfSpeech: 'từ để hỏi', meaningVi: 'như thế nào' },
  a: { phonetic: '/ə/', partOfSpeech: 'mạo từ', meaningVi: 'một' },
  an: { phonetic: '/ən/', partOfSpeech: 'mạo từ', meaningVi: 'một' },
  the: { phonetic: '/ðə/', partOfSpeech: 'mạo từ', meaningVi: 'cái, người (xác định)' },
  and: { phonetic: '/ænd/', partOfSpeech: 'liên từ', meaningVi: 'và' },
  or: { phonetic: '/ɔːr/', partOfSpeech: 'liên từ', meaningVi: 'hoặc' },
  but: { phonetic: '/bʌt/', partOfSpeech: 'liên từ', meaningVi: 'nhưng' },
  so: { phonetic: '/soʊ/', partOfSpeech: 'liên từ', meaningVi: 'vậy nên, vì vậy' },
  because: { phonetic: '/bɪˈkɔːz/', partOfSpeech: 'liên từ', meaningVi: 'bởi vì' },
  if: { phonetic: '/ɪf/', partOfSpeech: 'liên từ', meaningVi: 'nếu' },
  for: { phonetic: '/fɔːr/', partOfSpeech: 'giới từ', meaningVi: 'cho, dành cho' },
  to: { phonetic: '/tuː/', partOfSpeech: 'giới từ', meaningVi: 'đến, để' },
  of: { phonetic: '/ʌv/', partOfSpeech: 'giới từ', meaningVi: 'của' },
  in: { phonetic: '/ɪn/', partOfSpeech: 'giới từ', meaningVi: 'trong, ở' },
  on: { phonetic: '/ɑːn/', partOfSpeech: 'giới từ', meaningVi: 'trên' },
  at: { phonetic: '/æt/', partOfSpeech: 'giới từ', meaningVi: 'tại' },
  by: { phonetic: '/baɪ/', partOfSpeech: 'giới từ', meaningVi: 'bằng, bởi' },
  with: { phonetic: '/wɪð/', partOfSpeech: 'giới từ', meaningVi: 'với' },
  from: { phonetic: '/frʌm/', partOfSpeech: 'giới từ', meaningVi: 'từ' },
  about: { phonetic: '/əˈbaʊt/', partOfSpeech: 'giới từ', meaningVi: 'về' },
  into: { phonetic: '/ˈɪn.tuː/', partOfSpeech: 'giới từ', meaningVi: 'vào trong' },
  around: { phonetic: '/əˈraʊnd/', partOfSpeech: 'giới từ', meaningVi: 'xung quanh, khoảng' },
  between: { phonetic: '/bɪˈtwiːn/', partOfSpeech: 'giới từ', meaningVi: 'giữa' },
  until: { phonetic: '/ʌnˈtɪl/', partOfSpeech: 'liên từ', meaningVi: 'cho đến khi' },
  here: { phonetic: '/hɪr/', partOfSpeech: 'trạng từ', meaningVi: 'ở đây' },
  there: { phonetic: '/ðer/', partOfSpeech: 'trạng từ', meaningVi: 'ở kia' },
  just: { phonetic: '/dʒʌst/', partOfSpeech: 'trạng từ', meaningVi: 'chỉ, vừa mới' },
  really: { phonetic: '/ˈrɪə.li/', partOfSpeech: 'trạng từ', meaningVi: 'thực sự' },
  always: { phonetic: '/ˈɔːl.weɪz/', partOfSpeech: 'trạng từ', meaningVi: 'luôn luôn' },
  usually: { phonetic: '/ˈjuː.ʒu.ə.li/', partOfSpeech: 'trạng từ', meaningVi: 'thường xuyên' },
  right: { phonetic: '/raɪt/', partOfSpeech: 'tính từ', meaningVi: 'đúng, bên phải, ngay' },
  away: { phonetic: '/əˈweɪ/', partOfSpeech: 'trạng từ', meaningVi: 'xa, ngay lập tức' },
  hi: { phonetic: '/haɪ/', partOfSpeech: 'thán từ', meaningVi: 'xin chào' },
  hey: { phonetic: '/heɪ/', partOfSpeech: 'thán từ', meaningVi: 'này, chào bạn' },
  hello: { phonetic: '/həˈloʊ/', partOfSpeech: 'thán từ', meaningVi: 'xin chào' },

  // Contractions & spoken connected speech
  "i'm": { phonetic: '/aɪm/', partOfSpeech: 'rút gọn', meaningVi: 'tôi là, tôi đang' },
  "you're": { phonetic: '/jʊr/', partOfSpeech: 'rút gọn', meaningVi: 'bạn là, bạn đang' },
  "it's": { phonetic: '/ɪts/', partOfSpeech: 'rút gọn', meaningVi: 'nó là' },
  "that's": { phonetic: '/ðæts/', partOfSpeech: 'rút gọn', meaningVi: 'điều đó là' },
  "don't": { phonetic: '/doʊnt/', partOfSpeech: 'rút gọn', meaningVi: 'không' },
  "can't": { phonetic: '/kænt/', partOfSpeech: 'rút gọn', meaningVi: 'không thể' },
  "won't": { phonetic: '/woʊnt/', partOfSpeech: 'rút gọn', meaningVi: 'sẽ không' },
  gonna: { phonetic: '/ˈɡʌn.ə/', partOfSpeech: 'nói tắt', meaningVi: 'sắp, dự định (going to)' },
  wanna: { phonetic: '/ˈwɑː.nə/', partOfSpeech: 'nói tắt', meaningVi: 'muốn (want to)' },
  gotta: { phonetic: '/ˈɡɑː.tə/', partOfSpeech: 'nói tắt', meaningVi: 'phải (have got to)' },

  // Common verbs & auxiliaries
  is: { phonetic: '/ɪz/', partOfSpeech: 'động từ', meaningVi: 'là, thì' },
  are: { phonetic: '/ɑːr/', partOfSpeech: 'động từ', meaningVi: 'là, thì' },
  was: { phonetic: '/wʌz/', partOfSpeech: 'động từ', meaningVi: 'đã là' },
  were: { phonetic: '/wɜːr/', partOfSpeech: 'động từ', meaningVi: 'đã là' },
  be: { phonetic: '/biː/', partOfSpeech: 'động từ', meaningVi: 'trở thành, là' },
  become: { phonetic: '/bɪˈkʌm/', partOfSpeech: 'động từ', meaningVi: 'trở thành' },
  have: { phonetic: '/hæv/', partOfSpeech: 'động từ', meaningVi: 'có' },
  has: { phonetic: '/hæz/', partOfSpeech: 'động từ', meaningVi: 'có' },
  had: { phonetic: '/hæd/', partOfSpeech: 'động từ', meaningVi: 'đã có' },
  do: { phonetic: '/duː/', partOfSpeech: 'động từ', meaningVi: 'làm' },
  does: { phonetic: '/dʌz/', partOfSpeech: 'động từ', meaningVi: 'làm' },
  can: { phonetic: '/kæn/', partOfSpeech: 'trợ động từ', meaningVi: 'có thể' },
  could: { phonetic: '/kʊd/', partOfSpeech: 'trợ động từ', meaningVi: 'có thể (lịch sự)' },
  would: { phonetic: '/wʊd/', partOfSpeech: 'trợ động từ', meaningVi: 'sẽ, muốn (lịch sự)' },
  will: { phonetic: '/wɪl/', partOfSpeech: 'trợ động từ', meaningVi: 'sẽ' },
  should: { phonetic: '/ʃʊd/', partOfSpeech: 'trợ động từ', meaningVi: 'nên' },
  want: { phonetic: '/wɑːnt/', partOfSpeech: 'động từ', meaningVi: 'muốn' },
  start: { phonetic: '/stɑːrt/', partOfSpeech: 'động từ', meaningVi: 'bắt đầu' },
  offering: { phonetic: '/ˈɔː.fər.ɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đưa ra, tặng' },
  offer: { phonetic: '/ˈɔː.fər/', partOfSpeech: 'động từ', meaningVi: 'đề nghị, tặng' },
  requires: { phonetic: '/rɪˈkwaɪərz/', partOfSpeech: 'động từ', meaningVi: 'đòi hỏi, cần' },
  require: { phonetic: '/rɪˈkwaɪər/', partOfSpeech: 'động từ', meaningVi: 'yêu cầu, cần' },
  change: { phonetic: '/tʃeɪndʒ/', partOfSpeech: 'động từ', meaningVi: 'thay đổi' },
  shape: { phonetic: '/ʃeɪp/', partOfSpeech: 'động từ', meaningVi: 'định hình, tạo nên' },
  make: { phonetic: '/meɪk/', partOfSpeech: 'động từ', meaningVi: 'làm, tạo ra' },
  take: { phonetic: '/teɪk/', partOfSpeech: 'động từ', meaningVi: 'lấy, mất (thời gian)' },
  get: { phonetic: '/ɡet/', partOfSpeech: 'động từ', meaningVi: 'nhận được, lấy' },
  give: { phonetic: '/ɡɪv/', partOfSpeech: 'động từ', meaningVi: 'cho, đưa' },
  keep: { phonetic: '/kiːp/', partOfSpeech: 'động từ', meaningVi: 'giữ, duy trì' },
  hold: { phonetic: '/hoʊld/', partOfSpeech: 'động từ', meaningVi: 'giữ, cầm' },
  look: { phonetic: '/lʊk/', partOfSpeech: 'động từ', meaningVi: 'nhìn, trông có vẻ' },
  feel: { phonetic: '/fiːl/', partOfSpeech: 'động từ', meaningVi: 'cảm thấy' },
  think: { phonetic: '/θɪŋk/', partOfSpeech: 'động từ', meaningVi: 'nghĩ' },
  know: { phonetic: '/noʊ/', partOfSpeech: 'động từ', meaningVi: 'biết' },
  learn: { phonetic: '/lɜːrn/', partOfSpeech: 'động từ', meaningVi: 'học' },
  practice: { phonetic: '/ˈpræk.tɪs/', partOfSpeech: 'động từ', meaningVi: 'luyện tập' },
  speak: { phonetic: '/spiːk/', partOfSpeech: 'động từ', meaningVi: 'nói' },
  listen: { phonetic: '/ˈlɪs.ən/', partOfSpeech: 'động từ', meaningVi: 'lắng nghe' },
  bring: { phonetic: '/brɪŋ/', partOfSpeech: 'động từ', meaningVi: 'mang theo' },
  brought: { phonetic: '/brɔːt/', partOfSpeech: 'động từ', meaningVi: 'đã mang theo' },
  save: { phonetic: '/seɪv/', partOfSpeech: 'động từ', meaningVi: 'lưu lại, tiết kiệm' },
  saves: { phonetic: '/seɪvz/', partOfSpeech: 'động từ', meaningVi: 'tiết kiệm được' },
  fake: { phonetic: '/feɪk/', partOfSpeech: 'động từ', meaningVi: 'giả vờ, tạo dáng' },
  open: { phonetic: '/ˈoʊ.pən/', partOfSpeech: 'động từ', meaningVi: 'mở' },
  check: { phonetic: '/tʃek/', partOfSpeech: 'động từ', meaningVi: 'kiểm tra' },
  write: { phonetic: '/raɪt/', partOfSpeech: 'động từ', meaningVi: 'viết' },
  wake: { phonetic: '/weɪk/', partOfSpeech: 'động từ', meaningVi: 'thức dậy' },
  stay: { phonetic: '/steɪ/', partOfSpeech: 'động từ', meaningVi: 'ở lại, giữ vững' },
  work: { phonetic: '/wɜːrk/', partOfSpeech: 'động từ', meaningVi: 'làm việc, hiệu quả' },
  need: { phonetic: '/niːd/', partOfSpeech: 'động từ', meaningVi: 'cần' },
  help: { phonetic: '/help/', partOfSpeech: 'động từ', meaningVi: 'giúp đỡ' },

  // Video & TED & Daily Vocabulary
  all: { phonetic: '/ɔːl/', partOfSpeech: 'lượng từ', meaningVi: 'tất cả' },
  free: { phonetic: '/friː/', partOfSpeech: 'tính từ', meaningVi: 'miễn phí, tự do' },
  'no-tech': { phonetic: '/ˈnoʊ tek/', partOfSpeech: 'tính từ', meaningVi: 'không cần công nghệ' },
  life: { phonetic: '/laɪf/', partOfSpeech: 'danh từ', meaningVi: 'cuộc sống' },
  hack: { phonetic: '/hæk/', partOfSpeech: 'danh từ', meaningVi: 'mẹo hay' },
  posture: { phonetic: '/ˈpɑːs.tʃər/', partOfSpeech: 'danh từ', meaningVi: 'tư thế đứng/ngồi' },
  two: { phonetic: '/tuː/', partOfSpeech: 'số đếm', meaningVi: 'hai' },
  minutes: { phonetic: '/ˈmɪn.ɪts/', partOfSpeech: 'danh từ', meaningVi: 'phút' },
  minute: { phonetic: '/ˈmɪn.ɪt/', partOfSpeech: 'danh từ', meaningVi: 'phút' },
  body: { phonetic: '/ˈbɑː.di/', partOfSpeech: 'danh từ', meaningVi: 'cơ thể' },
  language: { phonetic: '/ˈlæŋ.ɡwɪdʒ/', partOfSpeech: 'danh từ', meaningVi: 'ngôn ngữ' },
  mind: { phonetic: '/maɪnd/', partOfSpeech: 'danh từ', meaningVi: 'tâm trí' },
  confidence: { phonetic: '/ˈkɑːn.fɪ.dəns/', partOfSpeech: 'danh từ', meaningVi: 'sự tự tin' },
  confident: { phonetic: '/ˈkɑːn.fɪ.dənt/', partOfSpeech: 'tính từ', meaningVi: 'tự tin' },
  powerful: { phonetic: '/ˈpaʊ.ər.fəl/', partOfSpeech: 'tính từ', meaningVi: 'mạnh mẽ, đầy uy lực' },
  power: { phonetic: '/ˈpaʊ.ər/', partOfSpeech: 'danh từ', meaningVi: 'năng lượng, quyền lực' },
  behavior: { phonetic: '/bɪˈheɪ.vjər/', partOfSpeech: 'danh từ', meaningVi: 'hành vi, cử chỉ' },
  brains: { phonetic: '/breɪnz/', partOfSpeech: 'danh từ', meaningVi: 'bộ não' },
  brain: { phonetic: '/breɪn/', partOfSpeech: 'danh từ', meaningVi: 'não bộ' },
  tiny: { phonetic: '/ˈtaɪ.ni/', partOfSpeech: 'tính từ', meaningVi: 'nhỏ bé' },
  tweaks: { phonetic: '/twiːks/', partOfSpeech: 'danh từ', meaningVi: 'những tinh chỉnh nhỏ' },
  big: { phonetic: '/bɪɡ/', partOfSpeech: 'tính từ', meaningVi: 'lớn' },
  changes: { phonetic: '/ˈtʃeɪn.dʒɪz/', partOfSpeech: 'danh từ', meaningVi: 'những sự thay đổi' },
  good: { phonetic: '/ɡʊd/', partOfSpeech: 'tính từ', meaningVi: 'tốt, ngon' },
  today: { phonetic: '/təˈdeɪ/', partOfSpeech: 'danh từ', meaningVi: 'hôm nay' },
  iced: { phonetic: '/aɪst/', partOfSpeech: 'tính từ', meaningVi: 'có đá' },
  milk: { phonetic: '/mɪlk/', partOfSpeech: 'danh từ', meaningVi: 'sữa' },
  please: { phonetic: '/pliːz/', partOfSpeech: 'trạng từ', meaningVi: 'làm ơn, nhé' },
  sure: { phonetic: '/ʃʊr/', partOfSpeech: 'tính từ', meaningVi: 'chắc chắn' },
  thing: { phonetic: '/θɪŋ/', partOfSpeech: 'danh từ', meaningVi: 'điều, thứ' },
  paper: { phonetic: '/ˈpeɪ.pər/', partOfSpeech: 'danh từ', meaningVi: 'giấy' },
  awesome: { phonetic: '/ˈɔː.səm/', partOfSpeech: 'tính từ', meaningVi: 'tuyệt vời' },
  window: { phonetic: '/ˈwɪn.doʊ/', partOfSpeech: 'danh từ', meaningVi: 'cửa sổ' },
  thank: { phonetic: '/θæŋk/', partOfSpeech: 'động từ', meaningVi: 'cảm ơn' },
  much: { phonetic: '/mʌtʃ/', partOfSpeech: 'lượng từ', meaningVi: 'nhiều' },
  wonderful: { phonetic: '/ˈwʌn.dər.fəl/', partOfSpeech: 'tính từ', meaningVi: 'tuyệt diệu' },
  coffee: { phonetic: '/ˈkɔː.fi/', partOfSpeech: 'danh từ', meaningVi: 'cà phê' },
  warm: { phonetic: '/wɔːrm/', partOfSpeech: 'tính từ', meaningVi: 'ấm áp' },
  phone: { phonetic: '/foʊn/', partOfSpeech: 'danh từ', meaningVi: 'điện thoại' },
  three: { phonetic: '/θriː/', partOfSpeech: 'số đếm', meaningVi: 'ba' },
  top: { phonetic: '/tɑːp/', partOfSpeech: 'tính từ', meaningVi: 'hàng đầu' },
  every: { phonetic: '/ˈev.ri/', partOfSpeech: 'lượng từ', meaningVi: 'mỗi' },
  pen: { phonetic: '/pen/', partOfSpeech: 'danh từ', meaningVi: 'cây bút' },
  apple: { phonetic: '/ˈæp.əl/', partOfSpeech: 'danh từ', meaningVi: 'quả táo' },
  key: { phonetic: '/kiː/', partOfSpeech: 'danh từ', meaningVi: 'chìa khóa' },
  desk: { phonetic: '/desk/', partOfSpeech: 'danh từ', meaningVi: 'bàn làm việc' },
  water: { phonetic: '/ˈwɔː.tər/', partOfSpeech: 'danh từ', meaningVi: 'nước' },
  time: { phonetic: '/taɪm/', partOfSpeech: 'danh từ', meaningVi: 'thời gian' },
  day: { phonetic: '/deɪ/', partOfSpeech: 'danh từ', meaningVi: 'ngày' },
  week: { phonetic: '/wiːk/', partOfSpeech: 'danh từ', meaningVi: 'tuần' },
  people: { phonetic: '/ˈpiː.pəl/', partOfSpeech: 'danh từ', meaningVi: 'mọi người' },
  friend: { phonetic: '/frend/', partOfSpeech: 'danh từ', meaningVi: 'người bạn' },
  team: { phonetic: '/tiːm/', partOfSpeech: 'danh từ', meaningVi: 'nhóm, đội' },
  'life hack': { phonetic: '/ˈlaɪf hæk/', partOfSpeech: 'cụm danh từ', meaningVi: 'mẹo hay giúp cuộc sống dễ dàng hơn' },
  'body language': { phonetic: '/ˈbɑː.di ˈlæŋ.ɡwɪdʒ/', partOfSpeech: 'cụm danh từ', meaningVi: 'ngôn ngữ cơ thể' },
  nonverbal: { phonetic: '/ˌnɑːnˈvɜːr.bəl/', partOfSpeech: 'tính từ', meaningVi: 'phi ngôn ngữ' },
  'circle back': { phonetic: '/ˈsɜːr.kəl bæk/', partOfSpeech: 'cụm động từ', meaningVi: 'quay lại trao đổi sau' },
  'warm up': { phonetic: '/wɔːrm ʌp/', partOfSpeech: 'cụm động từ', meaningVi: 'khởi động' },
  'take notes': { phonetic: '/teɪk noʊts/', partOfSpeech: 'cụm động từ', meaningVi: 'ghi chú lại' },
  'break the ice': { phonetic: '/breɪk ði aɪs/', partOfSpeech: 'thành ngữ', meaningVi: 'phá tan sự ngại ngùng ban đầu' },
  bed: { phonetic: '/bed/', partOfSpeech: 'danh từ', meaningVi: 'chiếc giường' },
  out: { phonetic: '/aʊt/', partOfSpeech: 'giới từ', meaningVi: 'ra ngoài' },
  even: { phonetic: '/ˈiː.vən/', partOfSpeech: 'trạng từ', meaningVi: 'thậm chí' },
  before: { phonetic: '/bɪˈfɔːr/', partOfSpeech: 'liên từ', meaningVi: 'trước khi' },
  millions: { phonetic: '/ˈmɪl.jənz/', partOfSpeech: 'danh từ', meaningVi: 'hàng triệu' },
  constant: { phonetic: '/ˈkɑːn.stənt/', partOfSpeech: 'tính từ', meaningVi: 'liên tục, không ngừng' },
  attention: { phonetic: '/əˈten.ʃən/', partOfSpeech: 'danh từ', meaningVi: 'sự chú ý' },
  smartphone: { phonetic: '/ˈsmɑːrt.foʊn/', partOfSpeech: 'danh từ', meaningVi: 'điện thoại thông minh' },
  focus: { phonetic: '/ˈfoʊ.kəs/', partOfSpeech: 'danh từ / động từ', meaningVi: 'sự tập trung, tập trung vào' },
  distraction: { phonetic: '/dɪˈstræk.ʃən/', partOfSpeech: 'danh từ', meaningVi: 'sự xao nhãng' },
  habit: { phonetic: '/ˈhæb.ɪt/', partOfSpeech: 'danh từ', meaningVi: 'thói quen' },
  consistent: { phonetic: '/kənˈsɪs.tənt/', partOfSpeech: 'tính từ', meaningVi: 'kiên trì đều đặn, nhất quán' },
  routine: { phonetic: '/ruːˈtiːn/', partOfSpeech: 'danh từ', meaningVi: 'thói quen sinh hoạt hằng ngày' },
  retain: { phonetic: '/rɪˈteɪn/', partOfSpeech: 'động từ', meaningVi: 'giữ lại, ghi nhớ lâu' },
  vocabulary: { phonetic: '/voʊˈkæb.jə.ler.i/', partOfSpeech: 'danh từ', meaningVi: 'từ vựng' },
  multitasking: { phonetic: '/ˌmʌl.tiˈtæs.kɪŋ/', partOfSpeech: 'danh từ', meaningVi: 'làm nhiều việc cùng lúc' },
  sustainable: { phonetic: '/səˈsteɪ.nə.bəl/', partOfSpeech: 'tính từ', meaningVi: 'bền vững lâu dài' },
  calm: { phonetic: '/kɑːm/', partOfSpeech: 'tính từ', meaningVi: 'bình tĩnh, êm đềm' },
  single: { phonetic: '/ˈsɪŋ.ɡəl/', partOfSpeech: 'tính từ', meaningVi: 'từng cái một, duy nhất' },
  builds: { phonetic: '/bɪldz/', partOfSpeech: 'động từ', meaningVi: 'xây dựng, bồi đắp' },
  build: { phonetic: '/bɪld/', partOfSpeech: 'động từ', meaningVi: 'xây dựng' },
  morning: { phonetic: '/ˈmɔːr.nɪŋ/', partOfSpeech: 'danh từ', meaningVi: 'buổi sáng' },
  evening: { phonetic: '/ˈiːv.nɪŋ/', partOfSpeech: 'danh từ', meaningVi: 'buổi tối' },
  afternoon: { phonetic: '/ˌæf.tərˈnuːn/', partOfSpeech: 'danh từ', meaningVi: 'buổi chiều' },
  agenda: { phonetic: '/əˈdʒen.də/', partOfSpeech: 'danh từ', meaningVi: 'chương trình nghị sự cuộc họp' },
  priority: { phonetic: '/praɪˈɔːr.ə.ti/', partOfSpeech: 'danh từ', meaningVi: 'việc ưu tiên hàng đầu' },
  collaborate: { phonetic: '/kəˈlæb.ə.reɪt/', partOfSpeech: 'động từ', meaningVi: 'phối hợp, cộng tác' },
  proposal: { phonetic: '/prəˈpoʊ.zəl/', partOfSpeech: 'danh từ', meaningVi: 'bản đề xuất' },
  aligned: { phonetic: '/əˈlaɪnd/', partOfSpeech: 'tính từ', meaningVi: 'đồng thuận, thống nhất' },
  audience: { phonetic: '/ˈɔː.di.əns/', partOfSpeech: 'danh từ', meaningVi: 'khán giả, người nghe' },
  nervous: { phonetic: '/ˈnɜːr.vəs/', partOfSpeech: 'tính từ', meaningVi: 'hồi hộp, lo lắng' },
  authentic: { phonetic: '/ɔːˈθen.tɪk/', partOfSpeech: 'tính từ', meaningVi: 'chân thật, xác thực' },
  pacing: { phonetic: '/ˈpeɪ.sɪŋ/', partOfSpeech: 'danh từ', meaningVi: 'nhịp độ nói / trình bày' },
  automate: { phonetic: '/ˈɔː.tə.meɪt/', partOfSpeech: 'động từ', meaningVi: 'tự động hóa' },
  workflow: { phonetic: '/ˈwɜːrk.floʊ/', partOfSpeech: 'danh từ', meaningVi: 'luồng quy trình công việc' },
  verify: { phonetic: '/ˈver.ɪ.faɪ/', partOfSpeech: 'động từ', meaningVi: 'xác minh, kiểm chứng' },
  personalized: { phonetic: '/ˈpɜːr.sən.ə.laɪzd/', partOfSpeech: 'tính từ', meaningVi: 'được cá nhân hóa' },
  judgment: { phonetic: '/ˈdʒʌdʒ.mənt/', partOfSpeech: 'danh từ', meaningVi: 'khả năng phán đoán' },
  productivity: { phonetic: '/ˌprɑː.dʌkˈtɪv.ə.ti/', partOfSpeech: 'danh từ', meaningVi: 'năng suất làm việc' },
  memory: { phonetic: '/ˈmem.ər.i/', partOfSpeech: 'danh từ', meaningVi: 'trí nhớ' },
  circadian: { phonetic: '/sɜːrˈkeɪ.di.ən/', partOfSpeech: 'tính từ', meaningVi: 'thuộc nhịp sinh học ngày đêm' },
  sleep: { phonetic: '/sliːp/', partOfSpeech: 'danh từ / động từ', meaningVi: 'giấc ngủ, ngủ' },
  recharge: { phonetic: '/ˌriːˈtʃɑːrdʒ/', partOfSpeech: 'động từ', meaningVi: 'nạp lại năng lượng' },
  itinerary: { phonetic: '/aɪˈtɪn.ə.rer.i/', partOfSpeech: 'danh từ', meaningVi: 'lịch trình chuyến đi' },
  platform: { phonetic: '/ˈplæt.fɔːrm/', partOfSpeech: 'danh từ', meaningVi: 'sân ga tàu / nền tảng' },
  direction: { phonetic: '/dəˈrek.ʃən/', partOfSpeech: 'danh từ', meaningVi: 'phương hướng, chỉ dẫn' },
  helpful: { phonetic: '/ˈhelp.fəl/', partOfSpeech: 'tính từ', meaningVi: 'hữu ích, nhiệt tình giúp đỡ' },
  subject: { phonetic: '/ˈsʌb.dʒekt/', partOfSpeech: 'danh từ', meaningVi: 'tiêu đề (email), chủ đề' },
  attached: { phonetic: '/əˈtætʃt/', partOfSpeech: 'tính từ', meaningVi: 'được đính kèm' },
  clarify: { phonetic: '/ˈkler.ə.faɪ/', partOfSpeech: 'động từ', meaningVi: 'làm rõ hơn' },
  update: { phonetic: '/ˈʌp.deɪt/', partOfSpeech: 'danh từ / động từ', meaningVi: 'cập nhật' },
  appreciate: { phonetic: '/əˈpriː.ʃi.eɪt/', partOfSpeech: 'động từ', meaningVi: 'trân trọng, cảm kích' },
  mindful: { phonetic: '/ˈmaɪnd.fəl/', partOfSpeech: 'tính từ', meaningVi: 'chú tâm, tỉnh thức' },
  unplug: { phonetic: '/ʌnˈplʌɡ/', partOfSpeech: 'động từ', meaningVi: 'ngắt kết nối thiết bị số' },
  scroll: { phonetic: '/skroʊl/', partOfSpeech: 'động từ', meaningVi: 'cuộn lướt màn hình' },
  clarity: { phonetic: '/ˈkler.ə.ti/', partOfSpeech: 'danh từ', meaningVi: 'sự sáng suốt, rõ ràng' },
  intentional: { phonetic: '/ɪnˈten.ʃən.əl/', partOfSpeech: 'tính từ', meaningVi: 'có chủ đích, cân nhắc kỹ' },
  balance: { phonetic: '/ˈbæl.əns/', partOfSpeech: 'danh từ / động từ', meaningVi: 'sự cân bằng' },
  situation: { phonetic: '/ˌsɪtʃ.uˈeɪ.ʃən/', partOfSpeech: 'danh từ', meaningVi: 'tình huống, bối cảnh' },
  ownership: { phonetic: '/ˈoʊ.nər.ʃɪp/', partOfSpeech: 'danh từ', meaningVi: 'tinh thần làm chủ trách nhiệm' },
  measurable: { phonetic: '/ˈmeʒ.ər.ə.bəl/', partOfSpeech: 'tính từ', meaningVi: 'đo lường được' },
  outcome: { phonetic: '/ˈaʊt.kʌm/', partOfSpeech: 'danh từ', meaningVi: 'kết quả đầu ra' },
  interview: { phonetic: '/ˈɪn.tər.vjuː/', partOfSpeech: 'danh từ / động từ', meaningVi: 'buổi phỏng vấn' },
  challenge: { phonetic: '/ˈtʃæl.ɪndʒ/', partOfSpeech: 'danh từ', meaningVi: 'thử thách' },
  strategy: { phonetic: '/ˈstræt.ə.dʒi/', partOfSpeech: 'danh từ', meaningVi: 'chiến lược' },
  feedback: { phonetic: '/ˈfiːd.bæk/', partOfSpeech: 'danh từ', meaningVi: 'phản hồi góp ý' },
  schedule: { phonetic: '/ˈskedʒ.uːl/', partOfSpeech: 'danh từ', meaningVi: 'lịch trình, thời gian biểu' },
  creative: { phonetic: '/kriˈeɪ.tɪv/', partOfSpeech: 'tính từ', meaningVi: 'sáng tạo' },
  creativity: { phonetic: '/ˌkriː.eɪˈtɪv.ə.ti/', partOfSpeech: 'danh từ', meaningVi: 'sự sáng tạo' },
  education: { phonetic: '/ˌedʒ.uˈkeɪ.ʃən/', partOfSpeech: 'danh từ', meaningVi: 'giáo dục' },
  curiosity: { phonetic: '/ˌkjʊr.iˈɑː.sə.ti/', partOfSpeech: 'danh từ', meaningVi: 'sự tò mò học hỏi' },
  curious: { phonetic: '/ˈkjʊr.i.əs/', partOfSpeech: 'tính từ', meaningVi: 'tò mò, ham học hỏi' },
  procrastination: { phonetic: '/prəˌkræs.tɪˈneɪ.ʃən/', partOfSpeech: 'danh từ', meaningVi: 'thói quen trì hoãn' },
  inspire: { phonetic: '/ɪnˈspaɪər/', partOfSpeech: 'động từ', meaningVi: 'truyền cảm hứng' },
  leader: { phonetic: '/ˈliː.dər/', partOfSpeech: 'danh từ', meaningVi: 'người lãnh đạo' },
  leadership: { phonetic: '/ˈliː.dər.ʃɪp/', partOfSpeech: 'danh từ', meaningVi: 'năng lực lãnh đạo' },
  passion: { phonetic: '/ˈpæʃ.ən/', partOfSpeech: 'danh từ', meaningVi: 'niềm đam mê' },
  perseverance: { phonetic: '/ˌpɜːr.səˈvɪr.əns/', partOfSpeech: 'danh từ', meaningVi: 'sự kiên trì bền bỉ' },
  grit: { phonetic: '/ɡrɪt/', partOfSpeech: 'danh từ', meaningVi: 'bản lĩnh kiên cường' },
  mistake: { phonetic: '/mɪˈsteɪk/', partOfSpeech: 'danh từ', meaningVi: 'lỗi sai' },
  mistakes: { phonetic: '/mɪˈsteɪks/', partOfSpeech: 'danh từ', meaningVi: 'những lỗi sai' },
  imagination: { phonetic: '/ɪˌmædʒ.ɪˈneɪ.ʃən/', partOfSpeech: 'danh từ', meaningVi: 'trí tưởng tượng' },
  believe: { phonetic: '/bɪˈliːv/', partOfSpeech: 'động từ', meaningVi: 'tin tưởng' },
  purpose: { phonetic: '/ˈpɜːr.pəs/', partOfSpeech: 'danh từ', meaningVi: 'mục đích, lý do tồn tại' },
  everyday: { phonetic: '/ˈev.ri.deɪ/', partOfSpeech: 'tính từ', meaningVi: 'hằng ngày, thường nhật' },
  easier: { phonetic: '/ˈiː.zi.ər/', partOfSpeech: 'tính từ so sánh', meaningVi: 'dễ dàng hơn' },

  // High-frequency function & everyday words
  am: { phonetic: '/æm/', partOfSpeech: 'động từ', meaningVi: 'là, thì (ngôi tôi)' },
  me: { phonetic: '/miː/', partOfSpeech: 'đại từ', meaningVi: 'tôi, mình' },
  us: { phonetic: '/ʌs/', partOfSpeech: 'đại từ', meaningVi: 'chúng tôi, chúng ta' },
  them: { phonetic: '/ðem/', partOfSpeech: 'đại từ', meaningVi: 'họ, chúng' },
  yourself: { phonetic: '/jʊrˈself/', partOfSpeech: 'đại từ phản thân', meaningVi: 'chính bạn' },
  ourselves: { phonetic: '/ɑːrˈselvz/', partOfSpeech: 'đại từ phản thân', meaningVi: 'chính chúng ta' },
  someone: { phonetic: '/ˈsʌm.wʌn/', partOfSpeech: 'đại từ', meaningVi: 'ai đó' },
  something: { phonetic: '/ˈsʌm.θɪŋ/', partOfSpeech: 'đại từ', meaningVi: 'điều gì đó' },
  everything: { phonetic: '/ˈev.ri.θɪŋ/', partOfSpeech: 'đại từ', meaningVi: 'mọi thứ' },
  everyone: { phonetic: '/ˈev.ri.wʌn/', partOfSpeech: 'đại từ', meaningVi: 'mọi người' },
  nobody: { phonetic: '/ˈnoʊ.bɑː.di/', partOfSpeech: 'đại từ', meaningVi: 'không ai cả' },
  not: { phonetic: '/nɑːt/', partOfSpeech: 'phó từ', meaningVi: 'không' },
  no: { phonetic: '/noʊ/', partOfSpeech: 'phó từ', meaningVi: 'không' },
  now: { phonetic: '/naʊ/', partOfSpeech: 'trạng từ', meaningVi: 'bây giờ' },
  then: { phonetic: '/ðen/', partOfSpeech: 'trạng từ', meaningVi: 'sau đó, vậy thì' },
  after: { phonetic: '/ˈæf.tər/', partOfSpeech: 'giới từ', meaningVi: 'sau khi' },
  while: { phonetic: '/waɪl/', partOfSpeech: 'liên từ', meaningVi: 'trong khi' },
  which: { phonetic: '/wɪtʃ/', partOfSpeech: 'đại từ', meaningVi: 'cái nào, điều mà' },
  through: { phonetic: '/θruː/', partOfSpeech: 'giới từ', meaningVi: 'xuyên qua, thông qua' },
  without: { phonetic: '/wɪˈðaʊt/', partOfSpeech: 'giới từ', meaningVi: 'mà không có' },
  within: { phonetic: '/wɪˈðɪn/', partOfSpeech: 'giới từ', meaningVi: 'trong vòng' },
  over: { phonetic: '/ˈoʊ.vər/', partOfSpeech: 'giới từ', meaningVi: 'qua, hơn, trên' },
  up: { phonetic: '/ʌp/', partOfSpeech: 'giới từ', meaningVi: 'lên' },
  down: { phonetic: '/daʊn/', partOfSpeech: 'giới từ', meaningVi: 'xuống' },
  off: { phonetic: '/ɔːf/', partOfSpeech: 'giới từ', meaningVi: 'tắt, rời khỏi' },
  than: { phonetic: '/ðæn/', partOfSpeech: 'liên từ', meaningVi: 'hơn' },
  however: { phonetic: '/ˌhaʊˈev.ər/', partOfSpeech: 'liên từ', meaningVi: 'tuy nhiên' },
  instead: { phonetic: '/ɪnˈsted/', partOfSpeech: 'trạng từ', meaningVi: 'thay vào đó' },
  also: { phonetic: '/ˈɔːl.soʊ/', partOfSpeech: 'trạng từ', meaningVi: 'cũng' },
  only: { phonetic: '/ˈoʊn.li/', partOfSpeech: 'trạng từ', meaningVi: 'chỉ' },
  very: { phonetic: '/ˈver.i/', partOfSpeech: 'trạng từ', meaningVi: 'rất' },
  often: { phonetic: '/ˈɔːf.ən/', partOfSpeech: 'trạng từ', meaningVi: 'thường xuyên' },
  ever: { phonetic: '/ˈev.ər/', partOfSpeech: 'trạng từ', meaningVi: 'từng, bao giờ' },
  never: { phonetic: '/ˈnev.ər/', partOfSpeech: 'trạng từ', meaningVi: 'không bao giờ' },
  later: { phonetic: '/ˈleɪ.tər/', partOfSpeech: 'trạng từ', meaningVi: 'sau này, lát nữa' },
  actually: { phonetic: '/ˈæk.tʃu.ə.li/', partOfSpeech: 'trạng từ', meaningVi: 'thực ra, thực sự' },
  simply: { phonetic: '/ˈsɪm.pli/', partOfSpeech: 'trạng từ', meaningVi: 'đơn giản là' },
  truly: { phonetic: '/ˈtruː.li/', partOfSpeech: 'trạng từ', meaningVi: 'thực sự, chân thành' },
  completely: { phonetic: '/kəmˈpliːt.li/', partOfSpeech: 'trạng từ', meaningVi: 'hoàn toàn' },
  finally: { phonetic: '/ˈfaɪ.nəl.i/', partOfSpeech: 'trạng từ', meaningVi: 'cuối cùng' },
  far: { phonetic: '/fɑːr/', partOfSpeech: 'trạng từ', meaningVi: 'xa, nhiều' },
  more: { phonetic: '/mɔːr/', partOfSpeech: 'lượng từ', meaningVi: 'nhiều hơn' },
  most: { phonetic: '/moʊst/', partOfSpeech: 'lượng từ', meaningVi: 'hầu hết, nhất' },
  less: { phonetic: '/les/', partOfSpeech: 'lượng từ', meaningVi: 'ít hơn' },
  least: { phonetic: '/liːst/', partOfSpeech: 'lượng từ', meaningVi: 'ít nhất' },
  many: { phonetic: '/ˈmen.i/', partOfSpeech: 'lượng từ', meaningVi: 'nhiều' },
  some: { phonetic: '/sʌm/', partOfSpeech: 'lượng từ', meaningVi: 'một vài, một ít' },
  both: { phonetic: '/boʊθ/', partOfSpeech: 'lượng từ', meaningVi: 'cả hai' },
  other: { phonetic: '/ˈʌð.ər/', partOfSpeech: 'tính từ', meaningVi: 'khác' },
  another: { phonetic: '/əˈnʌð.ər/', partOfSpeech: 'tính từ', meaningVi: 'một cái khác' },
  same: { phonetic: '/seɪm/', partOfSpeech: 'tính từ', meaningVi: 'giống nhau, cùng' },
  one: { phonetic: '/wʌn/', partOfSpeech: 'số đếm', meaningVi: 'một' },
  first: { phonetic: '/fɜːrst/', partOfSpeech: 'số thứ tự', meaningVi: 'đầu tiên' },
  second: { phonetic: '/ˈsek.ənd/', partOfSpeech: 'số thứ tự', meaningVi: 'thứ hai, giây' },
  third: { phonetic: '/θɜːrd/', partOfSpeech: 'số thứ tự', meaningVi: 'thứ ba' },
  ten: { phonetic: '/ten/', partOfSpeech: 'số đếm', meaningVi: 'mười' },
  twenty: { phonetic: '/ˈtwen.ti/', partOfSpeech: 'số đếm', meaningVi: 'hai mươi' },
  thirty: { phonetic: '/ˈθɜːr.ti/', partOfSpeech: 'số đếm', meaningVi: 'ba mươi' },

  // Common verbs & modals
  go: { phonetic: '/ɡoʊ/', partOfSpeech: 'động từ', meaningVi: 'đi' },
  goes: { phonetic: '/ɡoʊz/', partOfSpeech: 'động từ', meaningVi: 'đi, diễn ra' },
  going: { phonetic: '/ˈɡoʊ.ɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang đi, sắp' },
  went: { phonetic: '/went/', partOfSpeech: 'động từ', meaningVi: 'đã đi' },
  got: { phonetic: '/ɡɑːt/', partOfSpeech: 'động từ', meaningVi: 'đã nhận được, có' },
  did: { phonetic: '/dɪd/', partOfSpeech: 'động từ', meaningVi: 'đã làm' },
  doing: { phonetic: '/ˈduː.ɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang làm' },
  done: { phonetic: '/dʌn/', partOfSpeech: 'tính từ / V3', meaningVi: 'hoàn thành, xong' },
  let: { phonetic: '/let/', partOfSpeech: 'động từ', meaningVi: 'hãy, để cho' },
  lets: { phonetic: '/lets/', partOfSpeech: 'động từ', meaningVi: 'cho phép' },
  say: { phonetic: '/seɪ/', partOfSpeech: 'động từ', meaningVi: 'nói' },
  saying: { phonetic: '/ˈseɪ.ɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang nói' },
  tell: { phonetic: '/tel/', partOfSpeech: 'động từ', meaningVi: 'kể, nói với' },
  ask: { phonetic: '/æsk/', partOfSpeech: 'động từ', meaningVi: 'hỏi, yêu cầu' },
  talk: { phonetic: '/tɔːk/', partOfSpeech: 'động từ', meaningVi: 'nói chuyện' },
  talking: { phonetic: '/ˈtɔː.kɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang nói chuyện' },
  speaking: { phonetic: '/ˈspiː.kɪŋ/', partOfSpeech: 'danh từ / V-ing', meaningVi: 'việc nói, thuyết trình' },
  listening: { phonetic: '/ˈlɪs.ən.ɪŋ/', partOfSpeech: 'danh từ / V-ing', meaningVi: 'việc lắng nghe' },
  reading: { phonetic: '/ˈriː.dɪŋ/', partOfSpeech: 'danh từ / V-ing', meaningVi: 'việc đọc' },
  learning: { phonetic: '/ˈlɜːr.nɪŋ/', partOfSpeech: 'danh từ / V-ing', meaningVi: 'việc học' },
  practicing: { phonetic: '/ˈpræk.tɪ.sɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang luyện tập' },
  studying: { phonetic: '/ˈstʌd.i.ɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang học tập' },
  thinking: { phonetic: '/ˈθɪŋ.kɪŋ/', partOfSpeech: 'danh từ / V-ing', meaningVi: 'tư duy, suy nghĩ' },
  use: { phonetic: '/juːz/', partOfSpeech: 'động từ', meaningVi: 'sử dụng' },
  using: { phonetic: '/ˈjuː.zɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang sử dụng' },
  try: { phonetic: '/traɪ/', partOfSpeech: 'động từ', meaningVi: 'thử, cố gắng' },
  mean: { phonetic: '/miːn/', partOfSpeech: 'động từ', meaningVi: 'có nghĩa là' },
  means: { phonetic: '/miːnz/', partOfSpeech: 'động từ', meaningVi: 'có nghĩa là' },
  seem: { phonetic: '/siːm/', partOfSpeech: 'động từ', meaningVi: 'dường như' },
  happen: { phonetic: '/ˈhæp.ən/', partOfSpeech: 'động từ', meaningVi: 'xảy ra' },
  leave: { phonetic: '/liːv/', partOfSpeech: 'động từ', meaningVi: 'rời đi, để lại' },
  leaving: { phonetic: '/ˈliː.vɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang rời đi' },
  left: { phonetic: '/left/', partOfSpeech: 'tính từ / V2', meaningVi: 'bên trái, đã rời đi' },
  spend: { phonetic: '/spend/', partOfSpeech: 'động từ', meaningVi: 'dành (thời gian), tiêu' },
  send: { phonetic: '/send/', partOfSpeech: 'động từ', meaningVi: 'gửi' },
  sends: { phonetic: '/sendz/', partOfSpeech: 'động từ', meaningVi: 'gửi' },
  call: { phonetic: '/kɔːl/', partOfSpeech: 'động từ / danh từ', meaningVi: 'gọi, cuộc gọi' },
  show: { phonetic: '/ʃoʊ/', partOfSpeech: 'động từ', meaningVi: 'cho thấy, thể hiện' },
  shows: { phonetic: '/ʃoʊz/', partOfSpeech: 'động từ', meaningVi: 'cho thấy' },
  play: { phonetic: '/pleɪ/', partOfSpeech: 'động từ', meaningVi: 'chơi, phát' },
  lose: { phonetic: '/luːz/', partOfSpeech: 'động từ', meaningVi: 'mất, thua' },
  stand: { phonetic: '/stænd/', partOfSpeech: 'động từ', meaningVi: 'đứng' },
  standing: { phonetic: '/ˈstæn.dɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang đứng' },
  remain: { phonetic: '/rɪˈmeɪn/', partOfSpeech: 'động từ', meaningVi: 'vẫn còn, duy trì' },
  explain: { phonetic: '/ɪkˈspleɪn/', partOfSpeech: 'động từ', meaningVi: 'giải thích' },
  achieve: { phonetic: '/əˈtʃiːv/', partOfSpeech: 'động từ', meaningVi: 'đạt được' },
  expect: { phonetic: '/ɪkˈspekt/', partOfSpeech: 'động từ', meaningVi: 'kỳ vọng, ngờ tới' },
  avoid: { phonetic: '/əˈvɔɪd/', partOfSpeech: 'động từ', meaningVi: 'tránh' },
  connect: { phonetic: '/kəˈnekt/', partOfSpeech: 'động từ', meaningVi: 'kết nối' },
  confirm: { phonetic: '/kənˈfɜːrm/', partOfSpeech: 'động từ', meaningVi: 'xác nhận' },
  respond: { phonetic: '/rɪˈspɑːnd/', partOfSpeech: 'động từ', meaningVi: 'phản hồi' },
  summarize: { phonetic: '/ˈsʌm.ə.raɪz/', partOfSpeech: 'động từ', meaningVi: 'tóm tắt' },
  copy: { phonetic: '/ˈkɑː.pi/', partOfSpeech: 'động từ', meaningVi: 'sao chép' },
  handle: { phonetic: '/ˈhæn.dəl/', partOfSpeech: 'động từ', meaningVi: 'xử lý' },
  sharpen: { phonetic: '/ˈʃɑːr.pən/', partOfSpeech: 'động từ', meaningVi: 'mài sắc, rèn giũa' },
  differentiate: { phonetic: '/ˌdɪf.əˈren.ʃi.eɪt/', partOfSpeech: 'động từ', meaningVi: 'tạo nên sự khác biệt' },
  remove: { phonetic: '/rɪˈmuːv/', partOfSpeech: 'động từ', meaningVi: 'loại bỏ' },
  replace: { phonetic: '/rɪˈpleɪs/', partOfSpeech: 'động từ', meaningVi: 'thay thế' },
  turns: { phonetic: '/tɜːrnz/', partOfSpeech: 'động từ', meaningVi: 'biến thành, xoay' },
  turning: { phonetic: '/ˈtɜːr.nɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang biến thành' },
  moved: { phonetic: '/muːvd/', partOfSpeech: 'động từ', meaningVi: 'đã chuyển, bước sang' },
  generated: { phonetic: '/ˈdʒen.ə.reɪ.tɪd/', partOfSpeech: 'tính từ / V3', meaningVi: 'được tạo ra (bởi máy/AI)' },
  verifying: { phonetic: '/ˈver.ɪ.faɪ.ɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang kiểm chứng' },
  formatting: { phonetic: '/ˈfɔːr.mæt.ɪŋ/', partOfSpeech: 'danh từ / V-ing', meaningVi: 'định dạng (văn bản/bảng)' },
  winning: { phonetic: '/ˈwɪn.ɪŋ/', partOfSpeech: 'tính từ', meaningVi: 'chiến thắng, thành công' },
  matter: { phonetic: '/ˈmæt.ər/', partOfSpeech: 'động từ', meaningVi: 'quan trọng, có ý nghĩa' },
  matters: { phonetic: '/ˈmæt.ərz/', partOfSpeech: 'động từ', meaningVi: 'quan trọng' },
  teach: { phonetic: '/tiːtʃ/', partOfSpeech: 'động từ', meaningVi: 'dạy' },
  teaching: { phonetic: '/ˈtiː.tʃɪŋ/', partOfSpeech: 'danh từ / V-ing', meaningVi: 'việc giảng dạy' },
  review: { phonetic: '/rɪˈvjuː/', partOfSpeech: 'động từ / danh từ', meaningVi: 'ôn tập, xem lại' },
  reviewing: { phonetic: '/rɪˈvjuː.ɪŋ/', partOfSpeech: 'động từ', meaningVi: 'đang ôn tập' },

  // Adjectives & Nouns across Reading & TED Talks
  best: { phonetic: '/best/', partOfSpeech: 'tính từ', meaningVi: 'tốt nhất' },
  better: { phonetic: '/ˈbet.ər/', partOfSpeech: 'tính từ', meaningVi: 'tốt hơn' },
  great: { phonetic: '/ɡreɪt/', partOfSpeech: 'tính từ', meaningVi: 'tuyệt vời, vĩ đại' },
  new: { phonetic: '/nuː/', partOfSpeech: 'tính từ', meaningVi: 'mới' },
  old: { phonetic: '/oʊld/', partOfSpeech: 'tính từ', meaningVi: 'cũ, già' },
  real: { phonetic: '/ˈriː.əl/', partOfSpeech: 'tính từ', meaningVi: 'thực tế, có thật' },
  clear: { phonetic: '/klɪr/', partOfSpeech: 'tính từ', meaningVi: 'rõ ràng, mạch lạc' },
  simple: { phonetic: '/ˈsɪm.pəl/', partOfSpeech: 'tính từ', meaningVi: 'đơn giản' },
  smart: { phonetic: '/smɑːrt/', partOfSpeech: 'tính từ', meaningVi: 'thông minh' },
  human: { phonetic: '/ˈhjuː.mən/', partOfSpeech: 'tính từ / danh từ', meaningVi: 'thuộc con người' },
  modern: { phonetic: '/ˈmɑː.dərn/', partOfSpeech: 'tính từ', meaningVi: 'hiện đại' },
  different: { phonetic: '/ˈdɪf.ər.ənt/', partOfSpeech: 'tính từ', meaningVi: 'khác biệt' },
  important: { phonetic: '/ɪmˈpɔːr.tənt/', partOfSpeech: 'tính từ', meaningVi: 'quan trọng' },
  artificial: { phonetic: '/ˌɑːr.tɪˈfɪʃ.əl/', partOfSpeech: 'tính từ', meaningVi: 'nhân tạo' },
  intelligence: { phonetic: '/ɪnˈtel.ɪ.dʒəns/', partOfSpeech: 'danh từ', meaningVi: 'trí tuệ' },
  interactive: { phonetic: '/ˌɪn.tərˈæk.tɪv/', partOfSpeech: 'tính từ', meaningVi: 'có tính tương tác' },
  passive: { phonetic: '/ˈpæs.ɪv/', partOfSpeech: 'tính từ', meaningVi: 'thụ động' },
  instant: { phonetic: '/ˈɪn.stənt/', partOfSpeech: 'tính từ', meaningVi: 'tức thì' },
  repetitive: { phonetic: '/rɪˈpet.ə.tɪv/', partOfSpeech: 'tính từ', meaningVi: 'lặp đi lặp lại' },
  lengthy: { phonetic: '/ˈleŋ.θi/', partOfSpeech: 'tính từ', meaningVi: 'dài dòng' },
  polite: { phonetic: '/pəˈlaɪt/', partOfSpeech: 'tính từ', meaningVi: 'lịch sự' },
  concise: { phonetic: '/kənˈsaɪs/', partOfSpeech: 'tính từ', meaningVi: 'ngắn gọn, súc tích' },
  genuine: { phonetic: '/ˈdʒen.ju.ɪn/', partOfSpeech: 'tính từ', meaningVi: 'chân thành, thật' },
  sincere: { phonetic: '/sɪnˈsɪr/', partOfSpeech: 'tính từ', meaningVi: 'chân thành' },
  short: { phonetic: '/ʃɔːrt/', partOfSpeech: 'tính từ', meaningVi: 'ngắn' },
  small: { phonetic: '/smɔːl/', partOfSpeech: 'tính từ', meaningVi: 'nhỏ' },
  smaller: { phonetic: '/ˈsmɔː.lər/', partOfSpeech: 'tính từ', meaningVi: 'nhỏ hơn' },
  hard: { phonetic: '/hɑːrd/', partOfSpeech: 'tính từ', meaningVi: 'khó, chăm chỉ' },
  harder: { phonetic: '/ˈhɑːr.dər/', partOfSpeech: 'tính từ', meaningVi: 'khó hơn, chăm hơn' },
  fast: { phonetic: '/fæst/', partOfSpeech: 'tính từ', meaningVi: 'nhanh' },
  quick: { phonetic: '/kwɪk/', partOfSpeech: 'tính từ', meaningVi: 'nhanh chóng' },
  slow: { phonetic: '/sloʊ/', partOfSpeech: 'tính từ', meaningVi: 'chậm' },
  slowly: { phonetic: '/ˈsloʊ.li/', partOfSpeech: 'trạng từ', meaningVi: 'một cách chậm rãi' },
  steady: { phonetic: '/ˈsted.i/', partOfSpeech: 'tính từ', meaningVi: 'đều đặn, vững chắc' },
  smooth: { phonetic: '/smuːð/', partOfSpeech: 'tính từ', meaningVi: 'mượt mà, trôi chảy' },
  strong: { phonetic: '/strɔːŋ/', partOfSpeech: 'tính từ', meaningVi: 'mạnh mẽ' },
  busy: { phonetic: '/ˈbɪz.i/', partOfSpeech: 'tính từ', meaningVi: 'bận rộn' },
  friendly: { phonetic: '/ˈfrend.li/', partOfSpeech: 'tính từ', meaningVi: 'thân thiện' },
  energetic: { phonetic: '/ˌen.ərˈdʒet.ɪk/', partOfSpeech: 'tính từ', meaningVi: 'tràn đầy năng lượng' },
  exhausted: { phonetic: '/ɪɡˈzɔːs.tɪd/', partOfSpeech: 'tính từ', meaningVi: 'kiệt sức' },
  relaxed: { phonetic: '/rɪˈlækst/', partOfSpeech: 'tính từ', meaningVi: 'thư giãn' },
  natural: { phonetic: '/ˈnætʃ.ər.əl/', partOfSpeech: 'tính từ', meaningVi: 'tự nhiên' },
  digital: { phonetic: '/ˈdɪdʒ.ɪ.təl/', partOfSpeech: 'tính từ', meaningVi: 'kỹ thuật số' },
  mental: { phonetic: '/ˈmen.təl/', partOfSpeech: 'tính từ', meaningVi: 'tinh thần' },
  blindly: { phonetic: '/ˈblaɪnd.li/', partOfSpeech: 'trạng từ', meaningVi: 'mù quáng' },
  software: { phonetic: '/ˈsɔːft.wer/', partOfSpeech: 'danh từ', meaningVi: 'phần mềm' },
  tools: { phonetic: '/tuːlz/', partOfSpeech: 'danh từ', meaningVi: 'công cụ' },
  data: { phonetic: '/ˈdeɪ.tə/', partOfSpeech: 'danh từ', meaningVi: 'dữ liệu' },
  research: { phonetic: '/rɪˈsɜːrtʃ/', partOfSpeech: 'danh từ', meaningVi: 'nghiên cứu' },
  labs: { phonetic: '/læbz/', partOfSpeech: 'danh từ', meaningVi: 'phòng thí nghiệm' },
  browsers: { phonetic: '/ˈbraʊ.zərz/', partOfSpeech: 'danh từ', meaningVi: 'trình duyệt web' },
  notebooks: { phonetic: '/ˈnoʊt.bʊks/', partOfSpeech: 'danh từ', meaningVi: 'sổ tay' },
  meetings: { phonetic: '/ˈmiː.tɪŋz/', partOfSpeech: 'danh từ', meaningVi: 'các cuộc họp' },
  emails: { phonetic: '/ˈiː.meɪlz/', partOfSpeech: 'danh từ', meaningVi: 'thư điện tử' },
  spreadsheet: { phonetic: '/ˈspred.ʃiːt/', partOfSpeech: 'danh từ', meaningVi: 'bảng tính' },
  learners: { phonetic: '/ˈlɜːr.nərz/', partOfSpeech: 'danh từ', meaningVi: 'người học' },
  coaching: { phonetic: '/ˈkoʊ.tʃɪŋ/', partOfSpeech: 'danh từ', meaningVi: 'sự huấn luyện, kèm cặp' },
  session: { phonetic: '/ˈseʃ.ən/', partOfSpeech: 'danh từ', meaningVi: 'phiên, buổi học' },
  sessions: { phonetic: '/ˈseʃ.ənz/', partOfSpeech: 'danh từ', meaningVi: 'các buổi học' },
  professionals: { phonetic: '/prəˈfeʃ.ən.əlz/', partOfSpeech: 'danh từ', meaningVi: 'những người làm chuyên nghiệp' },
  outputs: { phonetic: '/ˈaʊt.pʊts/', partOfSpeech: 'danh từ', meaningVi: 'kết quả đầu ra' },
  fact: { phonetic: '/fækt/', partOfSpeech: 'danh từ', meaningVi: 'sự thật' },
  facts: { phonetic: '/fækts/', partOfSpeech: 'danh từ', meaningVi: 'những sự thật, dữ kiện' },
  empathy: { phonetic: '/ˈem.pə.θi/', partOfSpeech: 'danh từ', meaningVi: 'sự thấu cảm' },
  story: { phonetic: '/ˈstɔːr.i/', partOfSpeech: 'danh từ', meaningVi: 'câu chuyện' },
  stories: { phonetic: '/ˈstɔːr.iz/', partOfSpeech: 'danh từ', meaningVi: 'những câu chuyện' },
  storytelling: { phonetic: '/ˈstɔːr.iˌtel.ɪŋ/', partOfSpeech: 'danh từ', meaningVi: 'nghệ thuật kể chuyện' },
  skills: { phonetic: '/skɪlz/', partOfSpeech: 'danh từ', meaningVi: 'các kỹ năng' },
  skill: { phonetic: '/skɪl/', partOfSpeech: 'danh từ', meaningVi: 'kỹ năng' },
  formula: { phonetic: '/ˈfɔːr.mjə.lə/', partOfSpeech: 'danh từ', meaningVi: 'công thức' },
  difference: { phonetic: '/ˈdɪf.ər.əns/', partOfSpeech: 'danh từ', meaningVi: 'sự khác biệt' },
  example: { phonetic: '/ɪɡˈzæm.pəl/', partOfSpeech: 'danh từ', meaningVi: 'ví dụ' },
  talent: { phonetic: '/ˈtæl.ənt/', partOfSpeech: 'danh từ', meaningVi: 'tài năng, nhân tài' },
  agencies: { phonetic: '/ˈeɪ.dʒən.siz/', partOfSpeech: 'danh từ', meaningVi: 'các công ty đối tác' },
  media: { phonetic: '/ˈmiː.di.ə/', partOfSpeech: 'danh từ', meaningVi: 'truyền thông' },
  assumptions: { phonetic: '/əˈsʌmp.ʃənz/', partOfSpeech: 'danh từ', meaningVi: 'những giả định, định kiến' },
  honesty: { phonetic: '/ˈɑː.nə.sti/', partOfSpeech: 'danh từ', meaningVi: 'sự trung thực' },
  authenticity: { phonetic: '/ˌɔː.θenˈtɪs.ə.ti/', partOfSpeech: 'danh từ', meaningVi: 'sự chân thật' },
  integrity: { phonetic: '/ɪnˈteɡ.rə.ti/', partOfSpeech: 'danh từ', meaningVi: 'sự chính trực' },
  love: { phonetic: '/lʌv/', partOfSpeech: 'danh từ / động từ', meaningVi: 'tình yêu thương' },
  deadly: { phonetic: '/ˈded.li/', partOfSpeech: 'tính từ', meaningVi: 'nghiêm trọng, chết người' },
  foundation: { phonetic: '/faʊnˈdeɪ.ʃən/', partOfSpeech: 'danh từ', meaningVi: 'nền tảng' },
  years: { phonetic: '/jɪrz/', partOfSpeech: 'danh từ', meaningVi: 'những năm' },
  year: { phonetic: '/jɪr/', partOfSpeech: 'danh từ', meaningVi: 'năm' },
  hours: { phonetic: '/ˈaʊ.ərz/', partOfSpeech: 'danh từ', meaningVi: 'nhiều giờ đồng hồ' },
  english: { phonetic: '/ˈɪŋ.ɡlɪʃ/', partOfSpeech: 'danh từ', meaningVi: 'tiếng Anh' },
  voice: { phonetic: '/vɔɪs/', partOfSpeech: 'danh từ', meaningVi: 'giọng nói' },
  breath: { phonetic: '/breθ/', partOfSpeech: 'danh từ', meaningVi: 'hơi thở' },
  smile: { phonetic: '/smaɪl/', partOfSpeech: 'danh từ / động từ', meaningVi: 'nụ cười, mỉm cười' },
  stage: { phonetic: '/steɪdʒ/', partOfSpeech: 'danh từ', meaningVi: 'sân khấu, giai đoạn' },
  listeners: { phonetic: '/ˈlɪs.ən.ərz/', partOfSpeech: 'danh từ', meaningVi: 'người nghe' },
  script: { phonetic: '/skrɪpt/', partOfSpeech: 'danh từ', meaningVi: 'kịch bản, bài viết sẵn' },
  memories: { phonetic: '/ˈmem.ə.riz/', partOfSpeech: 'danh từ', meaningVi: 'ký ức, trí nhớ' },
  retention: { phonetic: '/rɪˈten.ʃən/', partOfSpeech: 'danh từ', meaningVi: 'khả năng ghi nhớ lâu' },
  melatonin: { phonetic: '/ˌmel.əˈtoʊ.nɪn/', partOfSpeech: 'danh từ', meaningVi: 'hoóc-môn điều hòa giấc ngủ' },
  cramming: { phonetic: '/ˈkræm.ɪŋ/', partOfSpeech: 'danh từ', meaningVi: 'học nhồi nhét cấp tốc' },
  colleagues: { phonetic: '/ˈkɑː.liːɡz/', partOfSpeech: 'danh từ', meaningVi: 'đồng nghiệp' },
  teammates: { phonetic: '/ˈtiːm.meɪts/', partOfSpeech: 'danh từ', meaningVi: 'bạn cùng nhóm' },
  timeline: { phonetic: '/ˈtaɪm.laɪn/', partOfSpeech: 'danh từ', meaningVi: 'mốc thời gian' },
  context: { phonetic: '/ˈkɑːn.tekst/', partOfSpeech: 'danh từ', meaningVi: 'bối cảnh, ngữ cảnh' },
  result: { phonetic: '/rɪˈzʌlt/', partOfSpeech: 'danh từ', meaningVi: 'kết quả' },
  action: { phonetic: '/ˈæk.ʃən/', partOfSpeech: 'danh từ', meaningVi: 'hành động' },
  questions: { phonetic: '/ˈkwes.tʃənz/', partOfSpeech: 'danh từ', meaningVi: 'các câu hỏi' },
  answers: { phonetic: '/ˈæn.sərz/', partOfSpeech: 'danh từ', meaningVi: 'câu trả lời' },
  points: { phonetic: '/pɔɪnts/', partOfSpeech: 'danh từ', meaningVi: 'luận điểm, điểm số' },
  point: { phonetic: '/pɔɪnt/', partOfSpeech: 'danh từ', meaningVi: 'ý chính, điểm' },
  line: { phonetic: '/laɪn/', partOfSpeech: 'danh từ', meaningVi: 'dòng, hàng' },
  room: { phonetic: '/ruːm/', partOfSpeech: 'danh từ', meaningVi: 'căn phòng' },
  city: { phonetic: '/ˈsɪt.i/', partOfSpeech: 'danh từ', meaningVi: 'thành phố' },
  hotel: { phonetic: '/hoʊˈtel/', partOfSpeech: 'danh từ', meaningVi: 'khách sạn' },
  passport: { phonetic: '/ˈpæs.pɔːrt/', partOfSpeech: 'danh từ', meaningVi: 'hộ chiếu' },
  locals: { phonetic: '/ˈloʊ.kəlz/', partOfSpeech: 'danh từ', meaningVi: 'người dân địa phương' },
  neighborhood: { phonetic: '/ˈneɪ.bər.hʊd/', partOfSpeech: 'danh từ', meaningVi: 'khu phố' },
  stress: { phonetic: '/stres/', partOfSpeech: 'danh từ', meaningVi: 'căng thẳng, trọng âm' },
  notifications: { phonetic: '/ˌnoʊ.tə.fɪˈkeɪ.ʃənz/', partOfSpeech: 'danh từ', meaningVi: 'thông báo' },
  distractions: { phonetic: '/dɪˈstræk.ʃənz/', partOfSpeech: 'danh từ', meaningVi: 'những yếu tố gây xao nhãng' },
  deconstruct: { phonetic: '/ˌdiː.kənˈstrʌkt/', partOfSpeech: 'động từ', meaningVi: 'tách nhỏ để phân tích' },
  'self-correct': { phonetic: '/ˌself kəˈrekt/', partOfSpeech: 'động từ', meaningVi: 'tự điều chỉnh sửa lỗi' },
  subskills: { phonetic: '/ˈsʌb.skɪlz/', partOfSpeech: 'danh từ', meaningVi: 'các kỹ năng thành phần' },
  manageable: { phonetic: '/ˈmæn.ɪ.dʒə.bəl/', partOfSpeech: 'tính từ', meaningVi: 'dễ quản lý, vừa sức' },
  schools: { phonetic: '/skuːlz/', partOfSpeech: 'danh từ', meaningVi: 'trường học' },
  kids: { phonetic: '/kɪdz/', partOfSpeech: 'danh từ', meaningVi: 'trẻ em' },
  students: { phonetic: '/ˈstuː.dənts/', partOfSpeech: 'danh từ', meaningVi: 'học sinh, sinh viên' },
  student: { phonetic: '/ˈstuː.dənt/', partOfSpeech: 'danh từ', meaningVi: 'học sinh, sinh viên' },
  math: { phonetic: '/mæθ/', partOfSpeech: 'danh từ', meaningVi: 'toán học' },
  grades: { phonetic: '/ɡreɪdz/', partOfSpeech: 'danh từ', meaningVi: 'điểm số, khối lớp' },
  iq: { phonetic: '/ˌaɪˈkjuː/', partOfSpeech: 'danh từ', meaningVi: 'chỉ số thông minh IQ' },
  longterm: { phonetic: '/ˌlɔːŋˈtɜːrm/', partOfSpeech: 'tính từ', meaningVi: 'dài hạn' },
  'long-term': { phonetic: '/ˌlɔːŋˈtɜːrm/', partOfSpeech: 'tính từ', meaningVi: 'dài hạn' },
  extraordinary: { phonetic: '/ɪkˈstrɔːr.də.ner.i/', partOfSpeech: 'tính từ', meaningVi: 'phi thường' },
  fascinated: { phonetic: '/ˈfæs.ə.neɪ.tɪd/', partOfSpeech: 'tính từ', meaningVi: 'bị cuốn hút, say mê' },
  unstoppable: { phonetic: '/ʌnˈstɑː.pə.bəl/', partOfSpeech: 'tính từ', meaningVi: 'không thể ngăn cản' },
  flashcards: { phonetic: '/ˈflæʃ.kɑːrdz/', partOfSpeech: 'danh từ', meaningVi: 'thẻ ghi nhớ' },
  podcasts: { phonetic: '/ˈpɑːd.kæsts/', partOfSpeech: 'danh từ', meaningVi: 'chương trình âm thanh podcast' },
  bilingual: { phonetic: '/baɪˈlɪŋ.ɡwəl/', partOfSpeech: 'tính từ', meaningVi: 'song ngữ' },

  // Expanded high-frequency everyday, lyric, story & conversation words for 0ms lookup
  heart: { phonetic: '/hɑːrt/', partOfSpeech: 'danh từ', meaningVi: 'trái tim, tấm lòng' },
  secret: { phonetic: '/ˈsiː.krət/', partOfSpeech: 'danh từ / tính từ', meaningVi: 'bí mật' },
  way: { phonetic: '/weɪ/', partOfSpeech: 'danh từ', meaningVi: 'con đường, cách thức' },
  eyes: { phonetic: '/aɪz/', partOfSpeech: 'danh từ', meaningVi: 'đôi mắt' },
  eye: { phonetic: '/aɪ/', partOfSpeech: 'danh từ', meaningVi: 'con mắt' },
  dream: { phonetic: '/driːm/', partOfSpeech: 'danh từ / động từ', meaningVi: 'giấc mơ, mơ ước' },
  alone: { phonetic: '/əˈloʊn/', partOfSpeech: 'tính từ / trạng từ', meaningVi: 'một mình, cô đơn' },
  promise: { phonetic: '/ˈprɑː.mɪs/', partOfSpeech: 'danh từ / động từ', meaningVi: 'lời hứa, hứa hẹn' },
  wait: { phonetic: '/weɪt/', partOfSpeech: 'động từ', meaningVi: 'chờ đợi' },
  watch: { phonetic: '/wɑːtʃ/', partOfSpeech: 'động từ', meaningVi: 'xem, theo dõi' },
  hear: { phonetic: '/hɪr/', partOfSpeech: 'động từ', meaningVi: 'nghe thấy' },
  heard: { phonetic: '/hɜːrd/', partOfSpeech: 'động từ', meaningVi: 'đã nghe thấy' },
  hurt: { phonetic: '/hɜːrt/', partOfSpeech: 'động từ / tính từ', meaningVi: 'làm đau, tổn thương' },
  hope: { phonetic: '/hoʊp/', partOfSpeech: 'danh từ / động từ', meaningVi: 'hy vọng' },
  wish: { phonetic: '/wɪʃ/', partOfSpeech: 'động từ / danh từ', meaningVi: 'ước mong, điều ước' },
  soul: { phonetic: '/soʊl/', partOfSpeech: 'danh từ', meaningVi: 'tâm hồn' },
  truth: { phonetic: '/truːθ/', partOfSpeech: 'danh từ', meaningVi: 'sự thật' },
  trust: { phonetic: '/trʌst/', partOfSpeech: 'danh từ / động từ', meaningVi: 'niềm tin, tin tưởng' },
  pain: { phonetic: '/peɪn/', partOfSpeech: 'danh từ', meaningVi: 'nỗi đau' },
  fear: { phonetic: '/fɪr/', partOfSpeech: 'danh từ / động từ', meaningVi: 'nỗi sợ, lo sợ' },
  tear: { phonetic: '/tɪr/', partOfSpeech: 'danh từ', meaningVi: 'giọt nước mắt' },
  tears: { phonetic: '/tɪrz/', partOfSpeech: 'danh từ', meaningVi: 'những giọt nước mắt' },
  sky: { phonetic: '/skaɪ/', partOfSpeech: 'danh từ', meaningVi: 'bầu trời' },
  rain: { phonetic: '/reɪn/', partOfSpeech: 'danh từ / động từ', meaningVi: 'cơn mưa, mưa' },
  sun: { phonetic: '/sʌn/', partOfSpeech: 'danh từ', meaningVi: 'mặt trời' },
  moon: { phonetic: '/muːn/', partOfSpeech: 'danh từ', meaningVi: 'mặt trăng' },
  star: { phonetic: '/stɑːr/', partOfSpeech: 'danh từ', meaningVi: 'ngôi sao' },
  night: { phonetic: '/naɪt/', partOfSpeech: 'danh từ', meaningVi: 'ban đêm' },
  light: { phonetic: '/laɪt/', partOfSpeech: 'danh từ / tính từ', meaningVi: 'ánh sáng, nhẹ nhàng' },
  dark: { phonetic: '/dɑːrk/', partOfSpeech: 'tính từ / danh từ', meaningVi: 'tối tăm, bóng tối' },
  home: { phonetic: '/hoʊm/', partOfSpeech: 'danh từ / trạng từ', meaningVi: 'nhà, tổ ấm' },
  world: { phonetic: '/wɜːrld/', partOfSpeech: 'danh từ', meaningVi: 'thế giới' },
  hand: { phonetic: '/hænd/', partOfSpeech: 'danh từ', meaningVi: 'bàn tay' },
  face: { phonetic: '/feɪs/', partOfSpeech: 'danh từ / động từ', meaningVi: 'khuôn mặt, đối mặt' },
  name: { phonetic: '/neɪm/', partOfSpeech: 'danh từ', meaningVi: 'tên gọi' },
  word: { phonetic: '/wɜːrd/', partOfSpeech: 'danh từ', meaningVi: 'từ ngữ, lời nói' },
  song: { phonetic: '/sɔːŋ/', partOfSpeech: 'danh từ', meaningVi: 'bài hát' },
  sing: { phonetic: '/sɪŋ/', partOfSpeech: 'động từ', meaningVi: 'hát' },
  dance: { phonetic: '/dæns/', partOfSpeech: 'động từ / danh từ', meaningVi: 'nhảy múa, điệu nhảy' },
  shine: { phonetic: '/ʃaɪn/', partOfSpeech: 'động từ', meaningVi: 'tỏa sáng' },
  laugh: { phonetic: '/læf/', partOfSpeech: 'động từ', meaningVi: 'cười lớn' },
  cry: { phonetic: '/kraɪ/', partOfSpeech: 'động từ', meaningVi: 'khóc' },
  fall: { phonetic: '/fɔːl/', partOfSpeech: 'động từ', meaningVi: 'rơi, ngã' },
  fly: { phonetic: '/flaɪ/', partOfSpeech: 'động từ', meaningVi: 'bay' },
  run: { phonetic: '/rʌn/', partOfSpeech: 'động từ', meaningVi: 'chạy, vận hành' },
  walk: { phonetic: '/wɔːk/', partOfSpeech: 'động từ', meaningVi: 'đi bộ' },
  come: { phonetic: '/kʌm/', partOfSpeech: 'động từ', meaningVi: 'đến, bước tới' },
  back: { phonetic: '/bæk/', partOfSpeech: 'trạng từ / danh từ', meaningVi: 'quay lại, phía sau' },
  again: { phonetic: '/əˈɡen/', partOfSpeech: 'trạng từ', meaningVi: 'một lần nữa' },
  forever: { phonetic: '/fərˈev.ər/', partOfSpeech: 'trạng từ', meaningVi: 'mãi mãi' },
  together: { phonetic: '/təˈɡeð.ər/', partOfSpeech: 'trạng từ', meaningVi: 'cùng nhau' },
  inside: { phonetic: '/ˌɪnˈsaɪd/', partOfSpeech: 'giới từ / trạng từ', meaningVi: 'bên trong' },
  outside: { phonetic: '/ˌaʊtˈsaɪd/', partOfSpeech: 'giới từ / trạng từ', meaningVi: 'bên ngoài' },
  behind: { phonetic: '/bɪˈhaɪnd/', partOfSpeech: 'giới từ', meaningVi: 'phía sau' },
  under: { phonetic: '/ˈʌn.dər/', partOfSpeech: 'giới từ', meaningVi: 'bên dưới' },
  above: { phonetic: '/əˈbʌv/', partOfSpeech: 'giới từ', meaningVi: 'phía trên' },
  across: { phonetic: '/əˈkrɔːs/', partOfSpeech: 'giới từ', meaningVi: 'băng qua' },
  still: { phonetic: '/stɪl/', partOfSpeech: 'trạng từ', meaningVi: 'vẫn còn' },
  already: { phonetic: '/ɔːlˈred.i/', partOfSpeech: 'trạng từ', meaningVi: 'đã rồi' },
  maybe: { phonetic: '/ˈmeɪ.bi/', partOfSpeech: 'trạng từ', meaningVi: 'có lẽ' },
  almost: { phonetic: '/ˈɔːl.moʊst/', partOfSpeech: 'trạng từ', meaningVi: 'gần như' },
  enough: { phonetic: '/ɪˈnʌf/', partOfSpeech: 'lượng từ / trạng từ', meaningVi: 'đủ' },
  true: { phonetic: '/truː/', partOfSpeech: 'tính từ', meaningVi: 'đúng, chân thật' },
  kind: { phonetic: '/kaɪnd/', partOfSpeech: 'tính từ / danh từ', meaningVi: 'tử tế, loại' },
  deep: { phonetic: '/diːp/', partOfSpeech: 'tính từ', meaningVi: 'sâu sắc' },
  high: { phonetic: '/haɪ/', partOfSpeech: 'tính từ', meaningVi: 'cao' },
  long: { phonetic: '/lɔːŋ/', partOfSpeech: 'tính từ', meaningVi: 'dài, lâu' },
  close: { phonetic: '/kloʊs/', partOfSpeech: 'tính từ / động từ', meaningVi: 'gần gũi, đóng lại' },
  near: { phonetic: '/nɪr/', partOfSpeech: 'giới từ / tính từ', meaningVi: 'gần' },
  lost: { phonetic: '/lɔːst/', partOfSpeech: 'tính từ / V3', meaningVi: 'lạc lối, bị mất' },
  found: { phonetic: '/faʊnd/', partOfSpeech: 'động từ', meaningVi: 'tìm thấy' },
  find: { phonetic: '/faɪnd/', partOfSpeech: 'động từ', meaningVi: 'tìm kiếm, nhận thấy' },
  live: { phonetic: '/lɪv/', partOfSpeech: 'động từ', meaningVi: 'sống' },
  alive: { phonetic: '/əˈlaɪv/', partOfSpeech: 'tính từ', meaningVi: 'còn sống, đầy sức sống' },
  grow: { phonetic: '/ɡroʊ/', partOfSpeech: 'động từ', meaningVi: 'lớn lên, phát triển' },
  fade: { phonetic: '/feɪd/', partOfSpeech: 'động từ', meaningVi: 'phai nhạt, mờ dần' },
  burn: { phonetic: '/bɜːrn/', partOfSpeech: 'động từ', meaningVi: 'cháy, rực cháy' },
  break: { phonetic: '/breɪk/', partOfSpeech: 'động từ / danh từ', meaningVi: 'làm vỡ, giờ nghỉ' },
  broken: { phonetic: '/ˈbroʊ.kən/', partOfSpeech: 'tính từ', meaningVi: 'bị vỡ, tan vỡ' },
  glow: { phonetic: '/ɡloʊ/', partOfSpeech: 'động từ / danh từ', meaningVi: 'tỏa sáng ấm áp' },
  miss: { phonetic: '/mɪs/', partOfSpeech: 'động từ', meaningVi: 'nhớ nhung, bỏ lỡ' },
  remember: { phonetic: '/rɪˈmem.bər/', partOfSpeech: 'động từ', meaningVi: 'ghi nhớ' },
  forget: { phonetic: '/fərˈɡet/', partOfSpeech: 'động từ', meaningVi: 'quên' },
  forgive: { phonetic: '/fərˈɡɪv/', partOfSpeech: 'động từ', meaningVi: 'tha thứ' },
  understand: { phonetic: '/ˌʌn.dərˈstænd/', partOfSpeech: 'động từ', meaningVi: 'hiểu' },
  imagine: { phonetic: '/ɪˈmædʒ.ɪn/', partOfSpeech: 'động từ', meaningVi: 'tưởng tượng' },
  wonder: { phonetic: '/ˈwʌn.dər/', partOfSpeech: 'động từ / danh từ', meaningVi: 'tự hỏi, điều kỳ diệu' },
  care: { phonetic: '/ker/', partOfSpeech: 'động từ / danh từ', meaningVi: 'quan tâm, chăm sóc' },
  share: { phonetic: '/ʃer/', partOfSpeech: 'động từ', meaningVi: 'chia sẻ' },
  reach: { phonetic: '/riːtʃ/', partOfSpeech: 'động từ', meaningVi: 'với tới, đạt tới' },
  touch: { phonetic: '/tʌtʃ/', partOfSpeech: 'động từ / danh từ', meaningVi: 'chạm vào' },
  reason: { phonetic: '/ˈriː.zən/', partOfSpeech: 'danh từ', meaningVi: 'lý do, nguyên nhân' },
  moment: { phonetic: '/ˈmoʊ.mənt/', partOfSpeech: 'danh từ', meaningVi: 'khoảnh khắc' },
  hour: { phonetic: '/ˈaʊ.ər/', partOfSpeech: 'danh từ', meaningVi: 'giờ đồng hồ' },
  tomorrow: { phonetic: '/təˈmɔːr.oʊ/', partOfSpeech: 'danh từ / trạng từ', meaningVi: 'ngày mai' },
  yesterday: { phonetic: '/ˈjes.tər.deɪ/', partOfSpeech: 'danh từ / trạng từ', meaningVi: 'hôm qua' },
  sometimes: { phonetic: '/ˈsʌm.taɪmz/', partOfSpeech: 'trạng từ', meaningVi: 'thỉnh thoảng' },
  anyone: { phonetic: '/ˈen.i.wʌn/', partOfSpeech: 'đại từ', meaningVi: 'bất kỳ ai' },
  nothing: { phonetic: '/ˈnʌθ.ɪŋ/', partOfSpeech: 'đại từ', meaningVi: 'không gì cả' },
  anything: { phonetic: '/ˈen.i.θɪŋ/', partOfSpeech: 'đại từ', meaningVi: 'bất cứ điều gì' },
  myself: { phonetic: '/maɪˈself/', partOfSpeech: 'đại từ phản thân', meaningVi: 'chính bản thân tôi' },
  earth: { phonetic: '/ɜːrθ/', partOfSpeech: 'danh từ', meaningVi: 'trái đất, mặt đất' },
  early: { phonetic: '/ˈɜːr.li/', partOfSpeech: 'tính từ / trạng từ', meaningVi: 'sớm' },
  search: { phonetic: '/sɜːrtʃ/', partOfSpeech: 'động từ / danh từ', meaningVi: 'tìm kiếm' },
  head: { phonetic: '/hed/', partOfSpeech: 'danh từ', meaningVi: 'cái đầu, người đứng đầu' },
  ready: { phonetic: '/ˈred.i/', partOfSpeech: 'tính từ', meaningVi: 'sẵn sàng' },
  heavy: { phonetic: '/ˈhev.i/', partOfSpeech: 'tính từ', meaningVi: 'nặng nề' },
  vulnerable: { phonetic: '/ˈvʌl.nər.ə.bəl/', partOfSpeech: 'tính từ', meaningVi: 'dễ tổn thương, cởi mở' },
  vulnerability: { phonetic: '/ˌvʌl.nər.əˈbɪl.ə.ti/', partOfSpeech: 'danh từ', meaningVi: 'sự mong manh, dám mở lòng' },
  shame: { phonetic: '/ʃeɪm/', partOfSpeech: 'danh từ', meaningVi: 'sự xấu hổ, mặc cảm' },
  worthy: { phonetic: '/ˈwɜːr.ði/', partOfSpeech: 'tính từ', meaningVi: 'xứng đáng' },
  courage: { phonetic: '/ˈkɜːr.ɪdʒ/', partOfSpeech: 'danh từ', meaningVi: 'lòng dũng cảm' },
  health: { phonetic: '/helθ/', partOfSpeech: 'danh từ', meaningVi: 'sức khỏe' },
  harmful: { phonetic: '/ˈhɑːrm.fəl/', partOfSpeech: 'tính từ', meaningVi: 'có hại' },
  resilience: { phonetic: '/rɪˈzɪl.jəns/', partOfSpeech: 'danh từ', meaningVi: 'khả năng phục hồi kiên cường' },
  resilient: { phonetic: '/rɪˈzɪl.jənt/', partOfSpeech: 'tính từ', meaningVi: 'kiên cường, bền bỉ' },
  measure: { phonetic: '/ˈmeʒ.ər/', partOfSpeech: 'động từ / danh từ', meaningVi: 'đo lường, biện pháp' },
  create: { phonetic: '/kriˈeɪt/', partOfSpeech: 'động từ', meaningVi: 'tạo ra, sáng tạo' },
  follow: { phonetic: '/ˈfɑː.loʊ/', partOfSpeech: 'động từ', meaningVi: 'theo dõi, làm theo' },
  choose: { phonetic: '/tʃuːz/', partOfSpeech: 'động từ', meaningVi: 'lựa chọn' },
  begin: { phonetic: '/bɪˈɡɪn/', partOfSpeech: 'động từ', meaningVi: 'bắt đầu' },
  cause: { phonetic: '/kɔːz/', partOfSpeech: 'danh từ / động từ', meaningVi: 'nguyên nhân, gây ra' },
  protect: { phonetic: '/prəˈtekt/', partOfSpeech: 'động từ', meaningVi: 'bảo vệ' },
  prepare: { phonetic: '/prɪˈper/', partOfSpeech: 'động từ', meaningVi: 'chuẩn bị' },
  remembered: { phonetic: '/rɪˈmem.bərd/', partOfSpeech: 'động từ', meaningVi: 'đã ghi nhớ' },
  happy: { phonetic: '/ˈhæp.i/', partOfSpeech: 'tính từ', meaningVi: 'hạnh phúc, vui vẻ' },
  sad: { phonetic: '/sæd/', partOfSpeech: 'tính từ', meaningVi: 'buồn bã' },
  quiet: { phonetic: '/ˈkwaɪ.ət/', partOfSpeech: 'tính từ', meaningVi: 'yên tĩnh' },
  loud: { phonetic: '/laʊd/', partOfSpeech: 'tính từ', meaningVi: 'ồn ào, to tiếng' },
  sweet: { phonetic: '/swiːt/', partOfSpeech: 'tính từ', meaningVi: 'ngọt ngào' },
};

/**
 * Lightweight rule-based English-to-IPA estimator used only as a seamless instant
 * phonetic guide when a word isn't yet in our curated dictionary.
 */
export function estimateEnglishIpa(rawWord: string): string {
  const parts = rawWord
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((p) => p.replace(/[^a-z'-]/g, ''))
    .filter(Boolean);
  if (parts.length === 0) return '';

  const estimateSingle = (w: string): string => {
    let s = w;
    // Irregular vowel clusters before generic ea/ar rules
    s = s
      .replace(/^heart/, 'hɑːrt')
      .replace(/^earth/, 'ɜːrθ')
      .replace(/ear(?=[a-z])/, 'ɜːr')
      .replace(/tion$/, 'ʃən')
      .replace(/sion$/, 'ʒən')
      .replace(/ness$/, 'nəs')
      .replace(/ment$/, 'mənt')
      .replace(/able$/, 'ə.bəl')
      .replace(/ing$/, 'ɪŋ')
      .replace(/([a-z]{2,})ed$/, '$1d')
      .replace(/ly$/, 'li')
      .replace(/er$/, 'ər')
      .replace(/igh/, 'aɪ')
      .replace(/j/g, 'dʒ')
      .replace(/th/g, 'θ')
      .replace(/sh/g, 'ʃ')
      .replace(/ch/g, 'tʃ')
      .replace(/ph/g, 'f')
      .replace(/ng/g, 'ŋ')
      .replace(/qu/g, 'kw')
      .replace(/ee/g, 'iː')
      .replace(/ea/g, 'iː')
      .replace(/oo/g, 'uː')
      .replace(/ou/g, 'aʊ')
      .replace(/ow/g, 'oʊ')
      .replace(/ai/g, 'eɪ')
      .replace(/ay/g, 'eɪ')
      .replace(/oi/g, 'ɔɪ')
      .replace(/oy/g, 'ɔɪ')
      .replace(/ar/g, 'ɑːr')
      .replace(/or/g, 'ɔːr')
      .replace(/c(?=[eiy])/g, 's')
      .replace(/c/g, 'k')
      .replace(/x/g, 'ks')
      .replace(/y$/g, 'i')
      .replace(/y/g, 'j');
    return s;
  };

  return `/${parts.map(estimateSingle).join(' ')}/`;
}

function buildStemCandidates(clean: string): string[] {
  const candidates = [clean];
  if (clean.includes(' ') || clean.length <= 3) return candidates;
  if (clean.endsWith('ies') && clean.length > 4) {
    candidates.push(`${clean.slice(0, -3)}y`);
  }
  if (clean.endsWith('es') && clean.length > 4) {
    candidates.push(clean.slice(0, -2), clean.slice(0, -1));
  }
  if (clean.endsWith('s') && !clean.endsWith('ss')) {
    candidates.push(clean.slice(0, -1));
  }
  if (clean.endsWith('ied') && clean.length > 4) {
    candidates.push(`${clean.slice(0, -3)}y`);
  }
  if (clean.endsWith('ed') && clean.length > 4) {
    candidates.push(clean.slice(0, -2), clean.slice(0, -1));
  }
  if (clean.endsWith('ing') && clean.length > 5) {
    const stem = clean.slice(0, -3);
    candidates.push(stem, `${stem}e`);
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (clean.endsWith('ly') && clean.length > 4) {
    candidates.push(clean.slice(0, -2));
  }
  return Array.from(new Set(candidates));
}

function applyPluralIpa(basePhonetic: string): string {
  const inner = basePhonetic.replace(/^\/|\/$/g, '');
  if (!inner) return basePhonetic;
  if (/(?:s|z|ʃ|ʒ|tʃ|dʒ)$/.test(inner)) {
    return `/${inner}ɪz/`;
  }
  if (/(?:p|t|k|f|θ)$/.test(inner)) {
    return `/${inner}s/`;
  }
  return `/${inner}z/`;
}

export function lookupWordInstant(rawWord: string, contextSentence = ''): DefinedWordResult | null {
  const clean = rawWord
    .replace(/^[^A-Za-z]+|[^A-Za-z\s'-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!clean) return null;

  const stems = buildStemCandidates(clean);
  for (const cand of stems) {
    const glossaryHit = lookupLocalVideoGlossary(cand);
    if (glossaryHit) {
      return {
        ...glossaryHit,
        word: clean,
        phonetic:
          cand !== clean && clean.endsWith('s')
            ? applyPluralIpa(glossaryHit.phonetic)
            : glossaryHit.phonetic,
        exampleEn: contextSentence || glossaryHit.exampleEn,
      };
    }
    const coreHit = CORE_IPA_MAP[cand];
    if (coreHit) {
      return {
        word: clean,
        phonetic:
          cand !== clean && clean.endsWith('s')
            ? applyPluralIpa(coreHit.phonetic)
            : coreHit.phonetic,
        partOfSpeech: coreHit.partOfSpeech,
        meaningVi: coreHit.meaningVi,
        exampleEn: contextSentence || `Try using "${clean}" in your daily speaking.`,
        exampleVi: contextSentence
          ? 'Ví dụ trích trực tiếp từ câu bạn đang xem.'
          : 'Hãy thử dùng từ này khi luyện nói hằng ngày.',
        synonyms: [],
      };
    }
  }

  return null;
}

export function getWordIpa(rawWord: string): string {
  const clean = rawWord
    .replace(/^[^A-Za-z]+|[^A-Za-z\s'-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!clean) return '';

  const stems = buildStemCandidates(clean);
  for (const cand of stems) {
    const glossaryHit = lookupLocalVideoGlossary(cand);
    if (glossaryHit?.phonetic) {
      if (cand !== clean && clean.endsWith('s')) {
        return applyPluralIpa(glossaryHit.phonetic);
      }
      return glossaryHit.phonetic;
    }
    const coreHit = CORE_IPA_MAP[cand];
    if (coreHit?.phonetic) {
      if (cand !== clean && clean.endsWith('s')) {
        return applyPluralIpa(coreHit.phonetic);
      }
      return coreHit.phonetic;
    }
  }

  if (clean.includes(' ')) {
    const tokenIpas = clean
      .split(' ')
      .map((part) => getWordIpa(part).replace(/^\/|\/$/g, ''))
      .filter(Boolean);
    return tokenIpas.length > 0 ? `/${tokenIpas.join(' ')}/` : '';
  }

  return estimateEnglishIpa(clean);
}

export interface SentenceIpaToken {
  word: string;
  ipa: string;
}

export function buildSentenceIpaTokens(sentence: string): SentenceIpaToken[] {
  const matches = sentence.match(/[A-Za-z]+(?:['-][A-Za-z]+)*/g) ?? [];
  return matches.map((word) => ({
    word,
    ipa: getWordIpa(word),
  }));
}
