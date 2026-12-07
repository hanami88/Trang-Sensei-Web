import {
  INITIAL_EXAMS,
  INITIAL_FLASHCARD_DECKS,
  QUESTION_BANK,
} from '../data/mockData';
import { SAMPLE_SEED_QUESTIONS } from '../data/questionMeta';
import { supabase } from '../lib/supabase';
import { formatTimestamp } from '../utils/storage';

function mapDeckRow(row) {
  return {
    id: row.id,
    title: row.title,
    level: row.level || 'N5',
    description: row.description || '',
    cards: Array.isArray(row.cards) ? row.cards : [],
    createdBy: row.created_by || null,
    createdAt: row.created_at ? row.created_at.slice(0, 10) : '',
  };
}

function mapQuestionRow(row) {
  return {
    id: row.id,
    level: row.level || 'N5',
    skill: row.skill || 'vocab',
    question_type: row.question_type || 'kanji_reading',
    lesson_tag: row.lesson_tag || '',
    passage: row.passage || '',
    content: row.content || '',
    options: Array.isArray(row.options) ? row.options : ['', '', '', ''],
    correct_index: Number.isInteger(row.correct_index) ? row.correct_index : 0,
    explanation: row.explanation || '',
    createdAt: row.created_at ? row.created_at.slice(0, 10) : '',
  };
}

export function buildQuestionSnapshot(q) {
  return {
    id: q.id,
    level: q.level || 'N5',
    skill: q.skill || 'vocab',
    question_type: q.question_type || 'kanji_reading',
    lesson_tag: q.lesson_tag || '',
    passage: q.passage || '',
    content: q.content || q.question || '',
    options: Array.isArray(q.options) ? q.options : [],
    correct_index:
      Number.isInteger(q.correct_index)
        ? q.correct_index
        : Number.isInteger(q.correctIndex)
        ? q.correctIndex
        : 0,
    explanation: q.explanation || '',
  };
}

function mapExamRow(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    level: row.level || 'N5',
    durationMinutes: row.duration_minutes || 15,
    questionIds: Array.isArray(row.question_ids) ? row.question_ids : [],
    questions: Array.isArray(row.questions) ? row.questions : [],
    createdBy: row.created_by || null,
    createdAt: row.created_at ? row.created_at.slice(0, 10) : '',
  };
}

function mapSubmissionRow(row) {
  const totalCount = row.total ?? 0;
  const correctCount =
    row.correct_count ??
    (row.score != null && totalCount > 0
      ? Math.round((row.score / 100) * totalCount)
      : 0);

  return {
    id: row.id,
    studentId: row.student_id || null,
    studentName:
      row.student_name ||
      row.profiles?.full_name ||
      row.profiles?.username ||
      'Học viên',
    assignmentType: row.item_type,
    assignmentId: row.item_id,
    assignmentTitle: row.item_title,
    mode:
      row.mode || (row.item_type === 'flashcard' ? 'Flashcard' : 'Thi thử JLPT'),
    status: 'Đã làm',
    score: row.score ?? null,
    correctCount,
    totalCount,
    durationSeconds: row.duration_seconds || 0,
    wrongWords: Array.isArray(row.wrong_items) ? row.wrong_items : [],
    submittedAt: row.submitted_at
      ? formatTimestamp(new Date(row.submitted_at))
      : '—',
    submittedAtRaw: row.submitted_at || null,
  };
}

export async function fetchProfile(userId) {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, full_name, role, is_active, created_at')
    .eq('id', userId)
    .single();

  if (error) throw error;
  return data;
}

// ==================== FLASHCARD SETS ====================

export async function fetchFlashcardSets() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('flashcard_sets')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(mapDeckRow);
}

export async function createFlashcardSet(deck, teacherId) {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');
  const { data, error } = await supabase
    .from('flashcard_sets')
    .insert({
      title: deck.title,
      level: deck.level,
      description: deck.description || '',
      cards: deck.cards || [],
      created_by: teacherId,
    })
    .select('*')
    .single();

  if (error) throw error;
  return mapDeckRow(data);
}

// ==================== QUESTIONS BANK (public.questions) ====================

export async function fetchQuestions() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('questions')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(mapQuestionRow);
}

export async function createQuestion(payload) {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');
  const { data, error } = await supabase
    .from('questions')
    .insert({
      level: payload.level,
      skill: payload.skill,
      question_type: payload.question_type,
      lesson_tag: payload.lesson_tag || '',
      passage: payload.passage || '',
      content: payload.content,
      options: payload.options,
      correct_index: payload.correct_index,
      explanation: payload.explanation || '',
    })
    .select('*')
    .single();

  if (error) throw error;
  return mapQuestionRow(data);
}

export async function updateQuestion(id, payload) {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');
  const { data, error } = await supabase
    .from('questions')
    .update({
      level: payload.level,
      skill: payload.skill,
      question_type: payload.question_type,
      lesson_tag: payload.lesson_tag || '',
      passage: payload.passage || '',
      content: payload.content,
      options: payload.options,
      correct_index: payload.correct_index,
      explanation: payload.explanation || '',
    })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return mapQuestionRow(data);
}

export async function deleteQuestion(id) {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');
  const { error } = await supabase.from('questions').delete().eq('id', id);
  if (error) throw error;
  return true;
}

/**
 * Nhập hàng loạt câu hỏi vào public.questions theo batch 50 câu/lần
 */
export async function bulkInsertQuestions(questionList, batchSize = 50) {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');
  const insertedAll = [];

  for (let i = 0; i < questionList.length; i += batchSize) {
    const batch = questionList.slice(i, i + batchSize).map((q) => ({
      level: q.level,
      skill: q.skill,
      question_type: q.question_type,
      lesson_tag: q.lesson_tag || '',
      passage: q.passage || '',
      content: q.content,
      options: q.options,
      correct_index: q.correct_index,
      explanation: q.explanation || '',
    }));

    const { data, error } = await supabase
      .from('questions')
      .insert(batch)
      .select('*');

    if (error) throw error;
    insertedAll.push(...(data || []).map(mapQuestionRow));
  }

  return insertedAll;
}

export async function seedSampleQuestions() {
  return bulkInsertQuestions(SAMPLE_SEED_QUESTIONS, 50);
}

// ==================== EXAMS (with Snapshot in exams.questions) ====================

export async function fetchExams() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('exams')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(mapExamRow);
}

export async function createExam(exam, teacherId) {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');
  const snapshots = (exam.questions || []).map(buildQuestionSnapshot);
  const questionIds = snapshots.map((q) => q.id);

  const { data, error } = await supabase
    .from('exams')
    .insert({
      title: exam.title,
      description: exam.description || '',
      level: exam.level,
      duration_minutes: exam.durationMinutes,
      question_ids: questionIds,
      questions: snapshots,
      created_by: teacherId,
    })
    .select('*')
    .single();

  if (error) throw error;
  return mapExamRow(data);
}

// ==================== SUBMISSIONS ====================

export async function fetchSubmissions({ role, studentId }) {
  if (!supabase) return [];
  let query = supabase
    .from('submissions')
    .select('*')
    .order('submitted_at', { ascending: false });

  if (role !== 'teacher' && studentId) {
    query = query.eq('student_id', studentId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(mapSubmissionRow);
}

export async function createSubmission(record, studentId) {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');
  const { data, error } = await supabase
    .from('submissions')
    .insert({
      student_id: studentId || null,
      student_name: record.studentName,
      item_type: record.assignmentType,
      item_id: String(record.assignmentId),
      item_title: record.assignmentTitle,
      mode: record.mode || '',
      score: record.score ?? null,
      correct_count: record.correctCount || 0,
      total: record.totalCount || 0,
      duration_seconds: record.durationSeconds || 0,
      wrong_items: record.wrongWords || [],
    })
    .select('*')
    .single();

  if (error) throw error;
  return mapSubmissionRow(data);
}

// ==================== STUDENTS & SEED ====================

export async function fetchStudents() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, full_name, role, is_active, created_at')
    .eq('role', 'student')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Nạp dữ liệu mẫu N5-N3 (Flashcard + Đề thi có Snapshot câu hỏi) vào Supabase
 */
export async function seedDemoData(teacherId) {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');

  const sampleDecksPayload = INITIAL_FLASHCARD_DECKS.map((d) => ({
    title: d.title,
    level: d.level,
    description: d.description,
    cards: d.cards,
    created_by: teacherId,
  }));

  const sampleExamsPayload = INITIAL_EXAMS.filter((e) =>
    ['N5', 'N4', 'N3'].includes(e.level)
  ).map((e) => {
    const snapshots = e.questionIds
      .map((qid) => QUESTION_BANK.find((q) => q.id === qid))
      .filter(Boolean)
      .map((q) => ({
        id: q.id,
        level: q.level,
        skill: q.category === 'Ngữ pháp' ? 'grammar' : q.category === 'Đọc hiểu' ? 'reading' : 'vocab',
        question_type:
          q.category === 'Kanji'
            ? 'kanji_reading'
            : q.category === 'Ngữ pháp'
            ? 'grammar_fill'
            : q.category === 'Đọc hiểu'
            ? 'reading_short'
            : 'context_vocab',
        lesson_tag: `Mẫu ${q.level}`,
        passage: '',
        content: q.question,
        options: q.options,
        correct_index: q.correctIndex,
        explanation: q.explanation,
      }));

    return {
      title: e.title,
      description: '',
      level: e.level,
      duration_minutes: e.durationMinutes,
      question_ids: e.questionIds,
      questions: snapshots,
      created_by: teacherId,
    };
  });

  const [decksRes, examsRes] = await Promise.all([
    supabase.from('flashcard_sets').insert(sampleDecksPayload).select('*'),
    supabase.from('exams').insert(sampleExamsPayload).select('*'),
  ]);

  if (decksRes.error) throw decksRes.error;
  if (examsRes.error) throw examsRes.error;

  return {
    decks: (decksRes.data || []).map(mapDeckRow),
    exams: (examsRes.data || []).map(mapExamRow),
  };
}

/**
 * Gọi Vercel Serverless Function /api/manage-student với JWT của giáo viên
 */
export async function callManageStudentApi(payload) {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.');

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const token = session?.access_token;
  if (!token) {
    throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  }

  const response = await fetch('/api/manage-student', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Không thể xử lý yêu cầu quản lý học viên.');
  }

  return data;
}
