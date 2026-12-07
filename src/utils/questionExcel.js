import * as XLSX from 'xlsx';
import { JLPT_LEVEL_LIST, QUESTION_TYPES, SKILLS } from '../data/questionMeta';

const TEMPLATE_ROWS = [
  {
    level: 'N5',
    skill: 'vocab',
    question_type: 'kanji_reading',
    lesson_tag: 'Minna Bài 5',
    content: 'あした [u]学校[/u] へ いきます。',
    option_a: 'がっこう',
    option_b: 'がこう',
    option_c: 'かっこう',
    option_d: 'ぎょうこう',
    correct_answer: 'A',
    explanation: '学校 đọc là がっこう (trường học), nhớ có âm ngắt っ ở giữa.',
    passage: '',
  },
  {
    level: 'N4',
    skill: 'grammar',
    question_type: 'grammar_fill',
    lesson_tag: 'Bài 3 - Biến đổi',
    content: 'にほんごが 話せる（　）なりました。',
    option_a: 'ことに',
    option_b: 'ように',
    option_c: 'ために',
    option_d: 'そうに',
    correct_answer: 'B',
    explanation: 'V khả năng + ようになる: trở nên có thể làm gì.',
    passage: '',
  },
  {
    level: 'N4',
    skill: 'grammar',
    question_type: 'star_order',
    lesson_tag: 'Bài 4 - Dự định',
    content: 'らいしゅう ともだちと ＿＿ ★ ＿＿ ＿＿ おもっています。',
    option_a: 'えいがを',
    option_b: 'みに',
    option_c: 'いこう',
    option_d: 'と',
    correct_answer: 'B',
    explanation: 'Thứ tự đúng: えいがを ★みに いこう と おもっています.',
    passage: '',
  },
];

const GUIDE_ROWS = [
  {
    'Tên cột': 'level',
    'Bắt buộc': 'Có',
    'Giá trị hợp lệ': 'N5, N4, N3, N2, N1',
  },
  {
    'Tên cột': 'skill',
    'Bắt buộc': 'Có',
    'Giá trị hợp lệ': 'vocab (Từ vựng), grammar (Ngữ pháp), reading (Đọc hiểu)',
  },
  {
    'Tên cột': 'question_type',
    'Bắt buộc': 'Có',
    'Giá trị hợp lệ':
      'vocab: kanji_reading, kanji_writing, context_vocab, synonym, usage | grammar: grammar_fill, star_order, cloze_text | reading: reading_short, reading_long',
  },
  {
    'Tên cột': 'lesson_tag',
    'Bắt buộc': 'Tùy chọn',
    'Giá trị hợp lệ': 'VD: Bài 1, Minna 15, Đề 07/2023',
  },
  {
    'Tên cột': 'content',
    'Bắt buộc': 'Có',
    'Giá trị hợp lệ': 'Dùng [u]chữ[/u] để gạch chân, dùng ★ cho bài hái sao',
  },
  {
    'Tên cột': 'option_a .. option_d',
    'Bắt buộc': 'Có',
    'Giá trị hợp lệ': '4 đáp án A, B, C, D',
  },
  {
    'Tên cột': 'correct_answer',
    'Bắt buộc': 'Có',
    'Giá trị hợp lệ': 'A, B, C, D (hoặc 1, 2, 3, 4)',
  },
  {
    'Tên cột': 'explanation',
    'Bắt buộc': 'Tùy chọn',
    'Giá trị hợp lệ': 'Giải thích chi tiết của Trang Sensei',
  },
  {
    'Tên cột': 'passage',
    'Bắt buộc': 'Tùy chọn',
    'Giá trị hợp lệ': 'Đoạn văn đính kèm cho bài đục lỗ hoặc đọc hiểu',
  },
];

export function downloadQuestionTemplateXlsx() {
  const wb = XLSX.utils.book_new();

  const wsQuestions = XLSX.utils.json_to_sheet(TEMPLATE_ROWS);
  wsQuestions['!cols'] = [
    { wch: 8 },
    { wch: 10 },
    { wch: 16 },
    { wch: 18 },
    { wch: 44 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 15 },
    { wch: 42 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, wsQuestions, 'CauHoi_Mau');

  const wsGuide = XLSX.utils.json_to_sheet(GUIDE_ROWS);
  wsGuide['!cols'] = [{ wch: 20 }, { wch: 12 }, { wch: 75 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'HuongDan');

  XLSX.writeFile(wb, 'mau-cau-hoi-jlpt-trang-sensei.xlsx');
}

function parseCorrectAnswer(raw) {
  const val = String(raw ?? '').trim().toUpperCase();
  if (val === 'A' || val === '1') return 0;
  if (val === 'B' || val === '2') return 1;
  if (val === 'C' || val === '3') return 2;
  if (val === 'D' || val === '4') return 3;
  return null;
}

function normalizeRowKeys(rawObj) {
  const normalized = {};
  Object.entries(rawObj || {}).forEach(([k, v]) => {
    const cleanKey = String(k || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_');
    normalized[cleanKey] = typeof v === 'string' ? v.trim() : v;
  });
  return normalized;
}

export async function parseQuestionImportFile(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File không có sheet dữ liệu nào.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  if (!rawRows || rawRows.length === 0) {
    throw new Error('File không có dòng dữ liệu nào.');
  }

  const rows = rawRows.map((raw, idx) => {
    const rowNumber = idx + 2; // Dòng 1 là tiêu đề
    const r = normalizeRowKeys(raw);
    const errors = [];

    const level = String(r.level || '').trim().toUpperCase();
    const skill = String(r.skill || '').trim().toLowerCase();
    const questionType = String(r.question_type || '').trim().toLowerCase();
    const lessonTag = String(r.lesson_tag || '').trim();
    const content = String(r.content || '').trim();
    const optionA = String(r.option_a ?? '').trim();
    const optionB = String(r.option_b ?? '').trim();
    const optionC = String(r.option_c ?? '').trim();
    const optionD = String(r.option_d ?? '').trim();
    const explanation = String(r.explanation || '').trim();
    const passage = String(r.passage || '').trim();

    const correctIndex = parseCorrectAnswer(r.correct_answer);

    if (!JLPT_LEVEL_LIST.includes(level)) {
      errors.push(`Sai cấp độ "${level || '(trống)'}" (chỉ nhận N5–N1)`);
    }
    if (!SKILLS[skill]) {
      errors.push(`Sai kỹ năng "${skill || '(trống)'}" (vocab/grammar/reading)`);
    }
    if (!QUESTION_TYPES[questionType]) {
      errors.push(`Sai dạng bài "${questionType || '(trống)'}"`);
    } else if (SKILLS[skill] && QUESTION_TYPES[questionType].skill !== skill) {
      errors.push(
        `Dạng bài "${questionType}" không thuộc kỹ năng "${skill}"`
      );
    }
    if (!content) {
      errors.push('Thiếu nội dung câu hỏi (content)');
    }
    if (!optionA || !optionB || !optionC || !optionD) {
      errors.push('Thiếu 1 trong 4 đáp án (option_a..option_d)');
    }
    if (correctIndex === null) {
      errors.push(
        `Đáp án đúng "${r.correct_answer || '(trống)'}" phải là A/B/C/D hoặc 1/2/3/4`
      );
    }

    return {
      rowNumber,
      valid: errors.length === 0,
      errors,
      data: {
        level,
        skill,
        question_type: questionType,
        lesson_tag: lessonTag,
        passage,
        content,
        options: [optionA, optionB, optionC, optionD],
        correct_index: correctIndex ?? 0,
        explanation,
      },
    };
  });

  return {
    rows,
    validRows: rows.filter((r) => r.valid),
    invalidRows: rows.filter((r) => !r.valid),
  };
}
