import { useState } from 'react';
import { ArrowRight, BookOpen, ClipboardList, X } from 'lucide-react';
import { JLPT_LEVELS } from '../data/mockData';
import { TrangSenseiIllustration } from './Illustrations';

export function NameEntryModal({
  assignment,
  defaultName = '',
  onConfirm,
  onCancel,
}) {
  const [name, setName] = useState(defaultName);
  const [error, setError] = useState('');

  if (!assignment) return null;

  const levelInfo = JLPT_LEVELS[assignment.level] || JLPT_LEVELS.N5;
  const isFlashcard = assignment.type === 'flashcard';

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Em hãy nhập tên của mình để Trang Sensei ghi nhận kết quả nhé!');
      return;
    }
    onConfirm(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C3531]/40 backdrop-blur-[2px]">
      <div className="relative w-full max-w-md bg-[#FFFFFF] border border-[#E6E0D4] rounded-2xl shadow-lg p-6 sm:p-7">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Đóng"
            className="absolute top-4 right-4 p-1.5 rounded-lg text-[#6B726E] hover:bg-[#FAF7F2] hover:text-[#2C3531] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <div className="flex flex-col items-center text-center">
          <TrangSenseiIllustration className="w-24 h-24 mb-2" />

          <div className="flex items-center gap-2 mb-2">
            <span
              className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border ${levelInfo.badgeBg} ${levelInfo.badgeText} ${levelInfo.border}`}
            >
              {levelInfo.code}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#6B726E] bg-[#FAF7F2] px-2.5 py-0.5 rounded-full border border-[#E6E0D4]">
              {isFlashcard ? (
                <>
                  <BookOpen className="w-3.5 h-3.5 text-[#4A7C59]" />
                  Flashcard ({assignment.count} thẻ)
                </>
              ) : (
                <>
                  <ClipboardList className="w-3.5 h-3.5 text-[#E07A5F]" />
                  Đề thi ({assignment.count} câu • {assignment.durationMinutes} phút)
                </>
              )}
            </span>
          </div>

          <h2 className="font-jp font-bold text-xl text-[#2C3531] mb-1">
            {assignment.title}
          </h2>
          <p className="text-sm text-[#6B726E] mb-5">
            Chào em! Nhập tên rồi mình bắt đầu làm bài luôn nhé, không cần mật khẩu đâu.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="student-name-input"
              className="block text-sm font-semibold text-[#2C3531] mb-1.5"
            >
              Họ và tên học viên
            </label>
            <input
              id="student-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ví dụ: Nguyễn Minh Anh"
              className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-[#2C3531] placeholder:text-[#9CA39F] focus:outline-none focus:border-[#4A7C59] focus:bg-white transition-colors"
            />
            {error && <p className="mt-1.5 text-xs text-[#D95D43] font-medium">{error}</p>}
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] text-white font-semibold text-base shadow-sm transition-colors cursor-pointer"
          >
            <span>Bắt đầu làm bài</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
