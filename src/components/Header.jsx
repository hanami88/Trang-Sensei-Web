import { BookOpen, GraduationCap, UserCheck } from 'lucide-react';

export function Header({ role, onSwitchRole, onGoHome, studentName }) {
  return (
    <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E6E0D4]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-[#4A7C59] text-white flex items-center justify-center shadow-sm group-hover:bg-[#3B6448] transition-colors">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-jp font-extrabold text-lg sm:text-xl text-[#2C3531] tracking-tight">
                Trang Sensei
              </span>
              <span className="hidden sm:inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EDF4EE] text-[#4A7C59] border border-[#C6DFCD]">
                日本語
              </span>
            </div>
            <p className="text-[11px] text-[#6B726E] leading-tight hidden sm:block">
              Sổ tay học tiếng Nhật &amp; Luyện thi JLPT
            </p>
          </div>
        </button>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {studentName && role === 'student' && (
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#4A7C59] bg-[#EDF4EE] border border-[#C6DFCD] px-3 py-1.5 rounded-full">
              <UserCheck className="w-3.5 h-3.5" />
              {studentName}
            </span>
          )}

          {/* Role Toggle Pill */}
          <div
            className="inline-flex items-center p-1 rounded-full bg-[#EFEAE0] border border-[#E6E0D4]"
            role="tablist"
            aria-label="Chuyển đổi vai trò"
          >
            <button
              type="button"
              role="tab"
              aria-selected={role === 'student'}
              onClick={() => onSwitchRole('student')}
              className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                role === 'student'
                  ? 'bg-[#FFFFFF] text-[#4A7C59] shadow-sm border border-[#E6E0D4]'
                  : 'text-[#6B726E] hover:text-[#2C3531]'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>Góc Học Viên</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === 'teacher'}
              onClick={() => onSwitchRole('teacher')}
              className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                role === 'teacher'
                  ? 'bg-[#4A7C59] text-white shadow-sm'
                  : 'text-[#6B726E] hover:text-[#2C3531]'
              }`}
            >
              <span>Góc Trang Sensei</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
