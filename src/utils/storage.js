import {
  INITIAL_EXAMS,
  INITIAL_FLASHCARD_DECKS,
  INITIAL_RESULTS,
} from '../data/mockData';

const STORAGE_KEYS = {
  DECKS: 'trang_sensei_decks_v1',
  EXAMS: 'trang_sensei_exams_v1',
  RESULTS: 'trang_sensei_results_v1',
  STUDENT_NAME: 'trang_sensei_last_student_name_v1',
};

function safeRead(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function loadDecks() {
  const existing = safeRead(STORAGE_KEYS.DECKS, null);
  if (existing && Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  safeWrite(STORAGE_KEYS.DECKS, INITIAL_FLASHCARD_DECKS);
  return INITIAL_FLASHCARD_DECKS;
}

export function saveDecks(decks) {
  safeWrite(STORAGE_KEYS.DECKS, decks);
}

export function loadExams() {
  const existing = safeRead(STORAGE_KEYS.EXAMS, null);
  if (existing && Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  safeWrite(STORAGE_KEYS.EXAMS, INITIAL_EXAMS);
  return INITIAL_EXAMS;
}

export function saveExams(exams) {
  safeWrite(STORAGE_KEYS.EXAMS, exams);
}

export function loadResults() {
  const existing = safeRead(STORAGE_KEYS.RESULTS, null);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  safeWrite(STORAGE_KEYS.RESULTS, INITIAL_RESULTS);
  return INITIAL_RESULTS;
}

export function saveResults(results) {
  safeWrite(STORAGE_KEYS.RESULTS, results);
}

export function loadLastStudentName() {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.STUDENT_NAME) || '';
  } catch {
    return '';
  }
}

export function saveLastStudentName(name) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.STUDENT_NAME, name);
  } catch {
    // Ignore
  }
}

export function resetAllDemoData() {
  safeWrite(STORAGE_KEYS.DECKS, INITIAL_FLASHCARD_DECKS);
  safeWrite(STORAGE_KEYS.EXAMS, INITIAL_EXAMS);
  safeWrite(STORAGE_KEYS.RESULTS, INITIAL_RESULTS);
  return {
    decks: INITIAL_FLASHCARD_DECKS,
    exams: INITIAL_EXAMS,
    results: INITIAL_RESULTS,
  };
}

export function buildAssignmentLink(type, id) {
  const url = new URL(window.location.href);
  url.search = `?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`;
  url.hash = '';
  return url.toString();
}

export function buildZaloMessage({ type, id, title, level }) {
  const link = buildAssignmentLink(type, id);
  const typeLabel = type === 'flashcard' ? 'bộ Flashcard từ vựng' : 'đề luyện thi JLPT';
  return `Chào cả lớp mình ơi! 🌸\nTrang Sensei vừa giao ${typeLabel} [${level}] "${title}" rồi nhé.\nCác bạn bấm vào link bên dưới, nhập tên mình rồi làm bài luôn (không cần đăng nhập nha):\n👉 ${link}\nCố gắng hoàn thành trước buổi học tới nhé! がんばってね! 💪`;
}

export function formatTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  if (mins === 0) return `${secs} giây`;
  return `${mins} phút ${secs < 10 ? '0' : ''}${secs} giây`;
}

export function speakJapanese(text) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    utterance.rate = 0.92;
    const voices = window.speechSynthesis.getVoices();
    const jaVoice = voices.find(
      (v) => v.lang === 'ja-JP' || v.lang.toLowerCase().startsWith('ja')
    );
    if (jaVoice) {
      utterance.voice = jaVoice;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    return true;
  } catch {
    return false;
  }
}
