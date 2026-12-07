import {
  INITIAL_EXAMS,
  INITIAL_FLASHCARD_DECKS,
} from '../data/mockData';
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

function mapExamRow(row) {
  return {
    id: row.id,
    title: row.title,
    level: row.level || 'N5',
    durationMinutes: row.duration_minutes || 15,
    questionIds: Array.isArray(row.question_ids) ? row.question_ids : [],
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
    mode: row.mode || (row.item_type === 'flashcard' ? 'Flashcard' : 'Thi thử JLPT'),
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
  const { data, error } = await supabase
    .from('exams')
    .insert({
      title: exam.title,
      level: exam.level,
      duration_minutes: exam.durationMinutes,
      question_ids: exam.questionIds || [],
      created_by: teacherId,
    })
    .select('*')
    .single();

  if (error) throw error;
  return mapExamRow(data);
}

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
 * Nạp dữ liệu mẫu N5-N3 vào Supabase (chỉ dùng khi thư viện đang trống)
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
  ).map((e) => ({
    title: e.title,
    level: e.level,
    duration_minutes: e.durationMinutes,
    question_ids: e.questionIds,
    created_by: teacherId,
  }));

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
