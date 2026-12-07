export function buildAssignmentLink(type, id) {
  const url = new URL(window.location.href);
  url.search = `?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`;
  url.hash = '';
  return url.toString();
}

export function buildZaloMessage({ type, id, title, level }) {
  const link = buildAssignmentLink(type, id);
  const typeLabel =
    type === 'flashcard' ? 'bộ Flashcard từ vựng' : 'đề luyện thi JLPT';
  return `Chào cả lớp mình ơi! 🌸\nTrang Sensei vừa giao ${typeLabel} [${level}] "${title}" rồi nhé.\nCác bạn bấm vào link bên dưới, đăng nhập tài khoản lớp rồi làm bài nha:\n👉 ${link}\nCố gắng hoàn thành trước buổi học tới nhé! がんばってね! 💪`;
}

export function buildStudentCredentialsMessage({ fullName, username, password }) {
  const appUrl = `${window.location.origin}${window.location.pathname}`;
  const passLine = password
    ? `• Mật khẩu: ${password}\n`
    : '• Mật khẩu: (như cô đã cấp / vừa đổi)\n';
  return `Chào ${fullName} nhé! 🌸\nTrang Sensei gửi em thông tin đăng nhập vào lớp học tiếng Nhật:\n👉 Link học: ${appUrl}\n• Tên đăng nhập: ${username}\n${passLine}Em đăng nhập để luyện Flashcard và làm bài tập mỗi ngày nha! がんばってね! 🍵`;
}

export function formatTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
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

export function downloadJsonBackup(payload) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `trang-sensei-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function readDraft(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeDraft(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/private mode errors
  }
}

export function clearDraft(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}
