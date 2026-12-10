import { BookOpen, GraduationCap, LogOut, ShieldCheck } from 'lucide-react';

export function Header({ profile, onGoHome, onSignOut }) {
  const isTeacher = profile?.role === 'teacher';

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
              <span className="font-jp font-extrabold text-base sm:text-lg text-[#2C3531] tracking-tight">
                Lớp tiếng Nhật Trang Sensei
              </span>
              <span className="hidden md:inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EDF4EE] text-[#4A7C59] border border-[#C6DFCD]">
                日本語
              </span>
            </div>
            <p className="text-[11px] text-[#6B726E] leading-tight hidden sm:block">
              Sổ tay học tiếng Nhật &amp; Luyện thi JLPT
            </p>
          </div>
        </button>

        {/* Right Controls: User Profile Badge + Logout */}
        {profile && (
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#E6E0D4] shadow-2xs">
              {isTeacher ? (
                <ShieldCheck className="w-4 h-4 text-[#4A7C59] shrink-0" />
              ) : (
                <GraduationCap className="w-4 h-4 text-[#E07A5F] shrink-0" />
              )}
              <div className="flex items-center gap-1.5 text-xs sm:text-sm">
                <span className="font-semibold text-[#2C3531] max-w-[120px] sm:max-w-[180px] truncate">
                  {profile.full_name || profile.username}
                </span>
                <span
                  className={`hidden sm:inline-block text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    isTeacher
                      ? 'bg-[#EDF4EE] text-[#356244]'
                      : 'bg-[#FDF0EC] text-[#B54C35]'
                  }`}
                >
                  {isTeacher ? 'Giáo viên' : 'Học viên'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-white hover:bg-[#FDF0EC] text-[#6B726E] hover:text-[#B54C35] border border-[#E6E0D4] hover:border-[#F0CBC4] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
