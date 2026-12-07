export const JLPT_LEVEL_LIST = ['N5', 'N4', 'N3', 'N2', 'N1'];

export const SKILLS = {
  vocab: {
    code: 'vocab',
    label: 'Từ vựng',
    badgeBg: 'bg-[#EDF4EE]',
    badgeText: 'text-[#356244]',
    border: 'border-[#C6DFCD]',
  },
  grammar: {
    code: 'grammar',
    label: 'Ngữ pháp',
    badgeBg: 'bg-[#FDF0EC]',
    badgeText: 'text-[#B54C35]',
    border: 'border-[#F0CBC4]',
  },
  reading: {
    code: 'reading',
    label: 'Đọc hiểu',
    badgeBg: 'bg-[#F7F2E2]',
    badgeText: 'text-[#876B22]',
    border: 'border-[#E6D9B3]',
  },
  listening: {
    code: 'listening',
    label: 'Nghe hiểu',
    badgeBg: 'bg-[#EFECE6]',
    badgeText: 'text-[#5A4E3C]',
    border: 'border-[#D9D0C1]',
  },
};

export const PRIMARY_SKILL_LIST = ['vocab', 'grammar', 'reading'];

export const QUESTION_TYPES = {
  // Nhóm Từ vựng (vocab)
  kanji_reading: {
    code: 'kanji_reading',
    skill: 'vocab',
    label: 'Cách đọc Kanji',
  },
  kanji_writing: {
    code: 'kanji_writing',
    skill: 'vocab',
    label: 'Chọn chữ Kanji đúng',
  },
  context_vocab: {
    code: 'context_vocab',
    skill: 'vocab',
    label: 'Điền từ vào ngữ cảnh',
  },
  synonym: {
    code: 'synonym',
    skill: 'vocab',
    label: 'Từ đồng nghĩa',
  },
  usage: {
    code: 'usage',
    skill: 'vocab',
    label: 'Cách dùng từ',
  },

  // Nhóm Ngữ pháp (grammar)
  grammar_fill: {
    code: 'grammar_fill',
    skill: 'grammar',
    label: 'Chọn ngữ pháp đúng',
  },
  star_order: {
    code: 'star_order',
    skill: 'grammar',
    label: 'Bài hái sao ★',
  },
  cloze_text: {
    code: 'cloze_text',
    skill: 'grammar',
    label: 'Đục lỗ đoạn văn',
  },

  // Nhóm Đọc hiểu (reading - mở rộng sau)
  reading_short: {
    code: 'reading_short',
    skill: 'reading',
    label: 'Đọc hiểu ngắn',
  },
  reading_long: {
    code: 'reading_long',
    skill: 'reading',
    label: 'Đọc hiểu dài',
  },
};

export function getQuestionTypesBySkill(skill) {
  if (!skill || skill === 'ALL') {
    return Object.values(QUESTION_TYPES);
  }
  return Object.values(QUESTION_TYPES).filter((qt) => qt.skill === skill);
}

export function getQuestionTypeLabel(code) {
  return QUESTION_TYPES[code]?.label || code || 'Tổng hợp';
}

export function getSkillLabel(code) {
  return SKILLS[code]?.label || code || '';
}

export const SAMPLE_SEED_QUESTIONS = [
  // N5
  {
    level: 'N5',
    skill: 'vocab',
    question_type: 'kanji_reading',
    lesson_tag: 'Minna Bài 5',
    passage: '',
    content: 'あした [u]学校[/u] へ いきます。',
    options: ['がっこう', 'がこう', 'かっこう', 'ぎょうこう'],
    correct_index: 0,
    explanation:
      '「学校」 đọc là がっこう (gakkou - trường học). Nhớ có âm ngắt っ (xúc âm) ở giữa nhé các em!',
  },
  {
    level: 'N5',
    skill: 'vocab',
    question_type: 'kanji_writing',
    lesson_tag: 'Minna Bài 6',
    passage: '',
    content: 'まいあさ コーヒーを [u]のみます[/u]。',
    options: ['食べます', '飲みます', '読みます', '見ます'],
    correct_index: 1,
    explanation:
      'のみます (uống) viết bằng Kanji là 飲みます. 食べます là ăn, 読みます là đọc.',
  },
  {
    level: 'N5',
    skill: 'grammar',
    question_type: 'grammar_fill',
    lesson_tag: 'Minna Bài 5',
    passage: '',
    content: 'わたしは まいにち バス（　） かいしゃへ いきます。',
    options: ['を', 'で', 'に', 'が'],
    correct_index: 1,
    explanation:
      'Trợ từ 「で」 dùng để chỉ phương tiện di chuyển (đi bằng xe buýt → バスで).',
  },
  {
    level: 'N5',
    skill: 'grammar',
    question_type: 'star_order',
    lesson_tag: 'Minna Bài 10',
    passage: '',
    content: 'つくえの うえに ＿＿ ＿＿ ★ ＿＿ あります。',
    options: ['ほん', 'と', 'えんぴつ', 'が'],
    correct_index: 2,
    explanation:
      'Thứ tự đúng: つくえの うえに [ほん] [と] [★えんぴつ] [が] あります。(Trên bàn có sách và bút chì). Vị trí ★ là えんぴつ.',
  },

  // N4
  {
    level: 'N4',
    skill: 'vocab',
    question_type: 'kanji_reading',
    lesson_tag: 'Bài 1 - Đời sống',
    passage: '',
    content: '日本での生活は とても いい [u]経験[/u] に なりました。',
    options: ['けいけん', 'きゅうけん', 'けいげん', 'きょうけん'],
    correct_index: 0,
    explanation:
      '「経験」 (kinh nghiệm) đọc là けいけん. Chú ý chữ 験 đọc là けん, không có tenten.',
  },
  {
    level: 'N4',
    skill: 'vocab',
    question_type: 'context_vocab',
    lesson_tag: 'Bài 2 - Trường học',
    passage: '',
    content: 'じゅぎょうに（　）ので、いそいで いきましょう。',
    options: ['まにあう', 'おくれる', 'まもる', 'なおす'],
    correct_index: 1,
    explanation:
      'おくれる nghĩa là "trễ / muộn". Cả câu: "Vì sắp trễ giờ học rồi nên hãy đi nhanh lên nào".',
  },
  {
    level: 'N4',
    skill: 'grammar',
    question_type: 'grammar_fill',
    lesson_tag: 'Bài 3 - Biến đổi',
    passage: '',
    content: '毎日 れんしゅうして、にほんごが 話せる（　）なりました。',
    options: ['ことに', 'ように', 'ために', 'そうに'],
    correct_index: 1,
    explanation:
      '「V khả năng + ようになる」 diễn tả sự thay đổi năng lực: "đã trở nên có thể nói tiếng Nhật".',
  },
  {
    level: 'N4',
    skill: 'grammar',
    question_type: 'star_order',
    lesson_tag: 'Bài 4 - Dự định',
    passage: '',
    content: 'らいしゅう ともだちと ＿＿ ★ ＿＿ ＿＿ おもっています。',
    options: ['えいがを', 'みに', 'いこう', 'と'],
    correct_index: 1,
    explanation:
      'Thứ tự đúng: らいしゅう ともだちと [えいがを] [★みに] [いこう] [と] おもっています。(Tuần sau tôi định đi xem phim với bạn).',
  },

  // N3
  {
    level: 'N3',
    skill: 'vocab',
    question_type: 'kanji_reading',
    lesson_tag: 'Đề 07/2023',
    passage: '',
    content: '台風の [u]影響[/u] で 電車が 遅れています。',
    options: ['えいきょう', 'いんきょう', 'えいごう', 'あんきょう'],
    correct_index: 0,
    explanation:
      '「影響」 (ảnh hưởng) đọc là えいきょう. Rất thường gặp với cấu trúc 「〜の影響で」.',
  },
  {
    level: 'N3',
    skill: 'vocab',
    question_type: 'synonym',
    lesson_tag: 'Chuyên đề Đồng nghĩa',
    passage: '',
    content: '会議の時間を メールで [u]チェック[/u] してください。',
    options: ['確認', '解決', '印象', '習慣'],
    correct_index: 0,
    explanation:
      'チェック (kiểm tra, xác nhận) đồng nghĩa với 確認 (かくにん - xác nhận).',
  },
  {
    level: 'N3',
    skill: 'grammar',
    question_type: 'cloze_text',
    lesson_tag: 'Chuyên đề Đục lỗ N3',
    passage:
      'わたしは去年から毎朝ジョギングを始めました。最初は10分走るのも大変でしたが、毎日続けた（ 1 ）、今では30分以上走れるようになりました。',
    content: 'Chọn đáp án đúng điền vào vị trí ( 1 ) trong đoạn văn trên:',
    options: ['せいで', 'おかげで', 'わりに', 'くせに'],
    correct_index: 1,
    explanation:
      'Kết quả phía sau là tích cực ("bây giờ đã chạy được hơn 30 phút") nên dùng 「おかげで」(nhờ vào việc kiên trì mỗi ngày).',
  },

  // N2
  {
    level: 'N2',
    skill: 'vocab',
    question_type: 'kanji_reading',
    lesson_tag: 'Từ vựng Công sở N2',
    passage: '',
    content: 'プロジェクトの進捗状況を 正確に [u]把握[/u] する。',
    options: ['はあく', 'はっく', 'ばあく', 'はわく'],
    correct_index: 0,
    explanation:
      '「把握」(はあく) nghĩa là nắm bắt rõ tình hình. Rất hay xuất hiện trong đề thi N2 và môi trường công sở.',
  },
  {
    level: 'N2',
    skill: 'vocab',
    question_type: 'synonym',
    lesson_tag: 'Đề 12/2023',
    passage: '',
    content: '大雪で電車が止まったのだから、遅刻しても [u]やむを得ない[/u]。',
    options: ['仕方がない', 'もったいない', 'つまらない', '頼りない'],
    correct_index: 0,
    explanation:
      '「やむを得ない」(bất khả kháng, đành chịu) đồng nghĩa với 「仕方がない」.',
  },
  {
    level: 'N2',
    skill: 'grammar',
    question_type: 'star_order',
    lesson_tag: 'Chuyên đề Hái sao N2',
    passage: '',
    content: 'どんなに 忙しくても、家族と ＿＿ ＿＿ ★ ＿＿ に している。',
    options: ['話す', '時間を', '大切にする', 'こと'],
    correct_index: 2,
    explanation:
      'Thứ tự đúng: 家族と [話す] [時間を] [★大切にする] [こと] に している。(Dù bận đến mấy tôi vẫn giữ thói quen trân trọng thời gian trò chuyện cùng gia đình).',
  },

  // N1
  {
    level: 'N1',
    skill: 'vocab',
    question_type: 'usage',
    lesson_tag: 'Chuyên đề Cách dùng từ N1',
    passage: '',
    content: '長年の努力が実を結び、ついに [u]念願[/u] の優勝を果たした。',
    options: ['念願', '懸念', '概念', '観念'],
    correct_index: 0,
    explanation:
      '「念願」(ねんがん - ước nguyện bấy lâu) đi tự nhiên với 「〜を果たす / 念願の優勝」.',
  },
  {
    level: 'N1',
    skill: 'grammar',
    question_type: 'grammar_fill',
    lesson_tag: 'Ngữ pháp Cao cấp N1',
    passage: '',
    content: '彼の熱意に（　）、プロジェクトへの協力を決めた。',
    options: ['ほだされて', 'かぎって', 'いたっては', 'ともなって'],
    correct_index: 0,
    explanation:
      '「〜にほだされる」 mang nghĩa bị lay động, cảm động bởi sự nhiệt huyết hoặc tình cảm của đối phương.',
  },
];
