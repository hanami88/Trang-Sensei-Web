import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  User,
} from 'lucide-react';
import {
  formatLoginEmail,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import { TrangSenseiIllustration } from './Illustrations';

export function LoginView({ externalError = '', onClearExternalError }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const displayError = error || externalError;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (onClearExternalError) onClearExternalError();

    if (!isSupabaseConfigured || !supabase) {
      setError(
        'Ứng dụng chưa được cấu hình biến môi trường Supabase (VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY).'
      );
      return;
    }

    const email = formatLoginEmail(username);
    if (!email) {
      setError('Vui lòng nhập tên đăng nhập.');
      return;
    }
    if (!password) {
      setError('Vui lòng nhập mật khẩu.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        if (
          signInError.message.toLowerCase().includes('invalid login credentials')
        ) {
          setError('Tên đăng nhập hoặc mật khẩu chưa đúng. Vui lòng thử lại.');
        } else {
          setError(signInError.message);
        }
      }
    } catch (err) {
      setError(err?.message || 'Không thể kết nối đến máy chủ đăng nhập.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen washi-dots flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        {/* Brand mark */}
        <div className="flex items-center justify-center gap-2.5 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#4A7C59] text-white flex items-center justify-center shadow-sm">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-jp font-extrabold text-2xl text-[#2C3531] tracking-tight">
                Trang Sensei
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EDF4EE] text-[#4A7C59] border border-[#C6DFCD]">
                日本語
              </span>
            </div>
          </div>
        </div>

        {/* Washi Login Card */}
        <div className="paper-card p-6 sm:p-8 bg-[#FFFFFF]">
          <div className="flex flex-col items-center text-center mb-6">
            <TrangSenseiIllustration className="w-28 h-28 mb-2" />
            <h1 className="font-jp font-bold text-xl sm:text-2xl text-[#2C3531] mb-1">
              Chào mừng vào lớp học! 🍵
            </h1>
            <p className="text-sm text-[#6B726E]">
              Đăng nhập bằng tài khoản do Trang Sensei cấp để bắt đầu luyện tập.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#FDF1E6] border border-[#F2D5BC] text-xs text-[#A85926] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>Chưa có cấu hình Supabase:</strong> Hãy tạo file{' '}
                <code className="font-mono">.env</code> dựa theo{' '}
                <code className="font-mono">.env.example</code> và khởi động lại
                server.
              </div>
            </div>
          )}

          {displayError && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#FDF0EC] border border-[#F0CBC4] text-sm text-[#B54C35] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-semibold text-[#2C3531] mb-1.5"
              >
                Tên đăng nhập
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#6B726E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Ví dụ: minh_n4 hoặc trang"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-[#2C3531] placeholder:text-[#9CA39F] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-[#2C3531] mb-1.5"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B726E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Nhập mật khẩu"
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-[#2C3531] placeholder:text-[#9CA39F] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#6B726E] hover:text-[#2C3531] cursor-pointer"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-60 text-white font-semibold text-base shadow-sm transition-colors cursor-pointer disabled:cursor-default"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Đang đăng nhập...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-5 h-5" />
                  <span>Đăng nhập</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#EFEAE0] text-center text-xs text-[#6B726E]">
            Chưa có tài khoản hoặc quên mật khẩu? Hãy nhắn tin trực tiếp cho{' '}
            <strong className="text-[#4A7C59]">Trang Sensei</strong> qua Zalo lớp
            nhé.
          </div>
        </div>
      </div>
    </div>
  );
}
