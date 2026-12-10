import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  KeyRound,
  Loader2,
  Lock,
  School,
  Unlock,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { JLPT_LEVELS } from '../data/mockData';
import { JLPT_LEVEL_LIST } from '../data/questionMeta';
import {
  buildStudentCredentialsMessage,
  copyTextToClipboard,
} from '../utils/storage';

function generateSimplePassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < 8; i += 1) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function ClassesAndStudentsTab({
  classes = [],
  students = [],
  onCreateClass,
  onUpdateClass,
  onToggleClassStatus,
  onCreateStudent,
  onToggleStudentStatus,
  onResetStudentPassword,
  onUpdateStudentClass,
  onShowToast,
}) {
  // --- Class Form State ---
  const [editingClassId, setEditingClassId] = useState(null);
  const [className, setClassName] = useState('');
  const [classLevel, setClassLevel] = useState('N4');
  const [classDesc, setClassDesc] = useState('');
  const [savingClass, setSavingClass] = useState(false);
  const [busyClassId, setBusyClassId] = useState(null);

  // --- Student Form & Filter State ---
  const [studentFullName, setStudentFullName] = useState('');
  const [studentUsername, setStudentUsername] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [studentClassId, setStudentClassId] = useState('');
  const [creatingStudent, setCreatingStudent] = useState(false);
  const [studentError, setStudentError] = useState('');
  const [recentCredential, setRecentCredential] = useState(null);

  const [filterClassId, setFilterClassId] = useState('ALL');
  const [busyStudentId, setBusyStudentId] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resettingPassword, setResettingPassword] = useState(false);

  const activeClasses = useMemo(
    () => classes.filter((c) => c.isActive),
    [classes]
  );

  const classStudentCounts = useMemo(() => {
    const map = {};
    students.forEach((st) => {
      if (st.class_id) {
        map[st.class_id] = (map[st.class_id] || 0) + 1;
      }
    });
    return map;
  }, [students]);

  const filteredStudents = useMemo(() => {
    if (filterClassId === 'ALL') return students;
    if (filterClassId === 'NONE') return students.filter((s) => !s.class_id);
    return students.filter((s) => s.class_id === filterClassId);
  }, [students, filterClassId]);

  // --- Class Handlers ---
  const handleStartEditClass = (cls) => {
    setEditingClassId(cls.id);
    setClassName(cls.name);
    setClassLevel(cls.level || 'N4');
    setClassDesc(cls.description || '');
  };

  const handleCancelEditClass = () => {
    setEditingClassId(null);
    setClassName('');
    setClassLevel('N4');
    setClassDesc('');
  };

  const handleSaveClassSubmit = async (e) => {
    e.preventDefault();
    if (!className.trim() || savingClass) return;
    setSavingClass(true);
    try {
      const payload = {
        name: className.trim(),
        level: classLevel,
        description: classDesc.trim(),
      };
      const ok = editingClassId
        ? await onUpdateClass(editingClassId, payload)
        : await onCreateClass(payload);
      if (ok) {
        handleCancelEditClass();
      }
    } finally {
      setSavingClass(false);
    }
  };

  const handleToggleClassClick = async (cls) => {
    setBusyClassId(cls.id);
    try {
      await onToggleClassStatus(cls.id, !cls.isActive);
    } finally {
      setBusyClassId(null);
    }
  };

  // --- Student Handlers ---
  const handleCreateStudentSubmit = async (e) => {
    e.preventDefault();
    setStudentError('');
    if (creatingStudent) return;

    const fullName = studentFullName.trim();
    const username = studentUsername.trim().toLowerCase();
    const password = studentPassword;

    if (!fullName || !username || password.length < 6) {
      setStudentError(
        'Vui lòng nhập đầy đủ họ tên, tên đăng nhập và mật khẩu tối thiểu 6 ký tự.'
      );
      return;
    }

    setCreatingStudent(true);
    try {
      const created = await onCreateStudent({
        fullName,
        username,
        password,
        classId: studentClassId || null,
      });
      if (created) {
        setRecentCredential({
          fullName: created.full_name,
          username: created.username,
          password,
        });
        setStudentFullName('');
        setStudentUsername('');
        setStudentPassword('');
      }
    } catch (err) {
      setStudentError(err?.message || 'Không thể tạo tài khoản học viên.');
    } finally {
      setCreatingStudent(false);
    }
  };

  const handleToggleStatusClick = async (student) => {
    setBusyStudentId(student.id);
    try {
      await onToggleStudentStatus(student.id, !student.is_active);
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleChangeStudentClass = async (student, nextClassId) => {
    setBusyStudentId(student.id);
    try {
      await onUpdateStudentClass(student.id, nextClassId || null);
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!resetTarget || resetPasswordValue.length < 6 || resettingPassword) {
      return;
    }
    setResettingPassword(true);
    try {
      const ok = await onResetStudentPassword(
        resetTarget.id,
        resetPasswordValue
      );
      if (ok) {
        setRecentCredential({
          fullName: resetTarget.full_name,
          username: resetTarget.username,
          password: resetPasswordValue,
        });
        setResetTarget(null);
        setResetPasswordValue('');
      }
    } finally {
      setResettingPassword(false);
    }
  };

  const handleCopyCredentials = async (cred) => {
    const msg = buildStudentCredentialsMessage(cred);
    await copyTextToClipboard(msg);
    onShowToast?.('Đã copy thông tin đăng nhập để gửi Zalo cho học viên!');
  };

  return (
    <div className="space-y-8">
      {/* ==================== SECTION 1: QUẢN LÝ LỚP HỌC ==================== */}
      <section className="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
        {/* Form Tạo / Sửa lớp */}
        <div className="paper-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <School className="w-5 h-5 text-[#4A7C59]" />
              <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                {editingClassId ? 'Chỉnh sửa lớp học' : 'Tạo lớp học mới'}
              </h2>
            </div>
            {editingClassId && (
              <button
                type="button"
                onClick={handleCancelEditClass}
                className="text-xs font-semibold text-[#B54C35] hover:underline cursor-pointer"
              >
                Hủy sửa
              </button>
            )}
          </div>
          <p className="text-xs text-[#6B726E]">
            Đặt tên lớp theo lịch học hoặc khóa để dễ giao bài và điểm danh (VD: N4 Tối 2-4-6, N3 Cấp tốc T12).
          </p>

          <form onSubmit={handleSaveClassSubmit} className="space-y-3.5">
            <div className="grid grid-cols-[1fr_100px] gap-2.5">
              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Tên lớp học *
                </label>
                <input
                  type="text"
                  required
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="VD: N4 Tối 2-4-6"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Cấp độ
                </label>
                <select
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value)}
                  className="w-full px-2.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-semibold focus:outline-none focus:border-[#4A7C59]"
                >
                  {JLPT_LEVEL_LIST.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2C3531] mb-1">
                Mô tả ngắn (lịch học, ghi chú)
              </label>
              <input
                type="text"
                value={classDesc}
                onChange={(e) => setClassDesc(e.target.value)}
                placeholder="VD: 19h30 - 21h00 thứ 2, 4, 6 • Khai giảng T12"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={savingClass || !className.trim()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] disabled:opacity-60 text-white font-semibold text-sm shadow-xs cursor-pointer"
            >
              {savingClass ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FolderPlus className="w-4 h-4" />
              )}
              {editingClassId ? 'Lưu cập nhật lớp' : 'Tạo lớp học'}
            </button>
          </form>
        </div>

        {/* Danh sách lớp học */}
        <div className="paper-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                Danh sách lớp học ({classes.length})
              </h2>
              <p className="text-xs text-[#6B726E]">
                Bấm vào từng lớp để lọc nhanh danh sách học viên bên dưới.
              </p>
            </div>
          </div>

          {classes.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#6B726E] bg-[#FAF7F2] rounded-xl border border-[#E6E0D4]">
              Cô Trang chưa tạo lớp học nào. Hãy tạo lớp đầu tiên ở khung bên trái nhé!
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {classes.map((cls) => {
                const lvl = JLPT_LEVELS[cls.level] || JLPT_LEVELS.N5;
                const count = classStudentCounts[cls.id] || 0;
                const isBusy = busyClassId === cls.id;
                const isSelectedFilter = filterClassId === cls.id;
                return (
                  <div
                    key={cls.id}
                    className={`p-4 rounded-2xl border transition-all space-y-3 ${
                      cls.isActive
                        ? isSelectedFilter
                          ? 'bg-[#EDF4EE]/60 border-[#4A7C59]'
                          : 'bg-[#FAF7F2] border-[#E6E0D4]'
                        : 'bg-[#F5F2EC] border-[#E6E0D4] opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 mb-1">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                          >
                            {cls.level}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A7C59] bg-white px-2 py-0.5 rounded-full border border-[#E6E0D4]">
                            <Users className="w-3 h-3" />
                            {count} học viên
                          </span>
                          {!cls.isActive && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#EFECE6] text-[#6B726E]">
                              Đã kết thúc
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setFilterClassId(isSelectedFilter ? 'ALL' : cls.id)
                          }
                          className="font-jp font-bold text-base text-[#2C3531] hover:text-[#4A7C59] text-left cursor-pointer"
                        >
                          {cls.name}
                        </button>
                        {cls.description && (
                          <p className="text-xs text-[#6B726E] mt-0.5">
                            {cls.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E6E0D4]">
                      <button
                        type="button"
                        onClick={() => handleStartEditClass(cls)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFEAE0] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#4A7C59]" />
                        Sửa
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleClassClick(cls)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                          cls.isActive
                            ? 'bg-[#FDF0EC] hover:bg-[#F9DFD6] text-[#B54C35] border-[#F0CBC4]'
                            : 'bg-[#EDF4EE] hover:bg-[#DCECE0] text-[#356244] border-[#C6DFCD]'
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : cls.isActive ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        {cls.isActive ? 'Ẩn / Kết thúc' : 'Mở lại lớp'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ==================== SECTION 2: QUẢN LÝ HỌC VIÊN ==================== */}
      <section className="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
        {/* Form Cấp tài khoản học viên mới */}
        <div className="paper-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#4A7C59]" />
            <h2 className="font-jp font-bold text-lg text-[#2C3531]">
              Cấp tài khoản học viên mới
            </h2>
          </div>
          <p className="text-xs text-[#6B726E] leading-relaxed">
            Học viên không thể tự đăng ký. Cô Trang tạo tên đăng nhập, chọn lớp rồi copy gửi qua Zalo cho từng bạn.
          </p>

          {studentError && (
            <div className="p-3 rounded-xl bg-[#FDF0EC] border border-[#F0CBC4] text-xs text-[#B54C35]">
              {studentError}
            </div>
          )}

          <form onSubmit={handleCreateStudentSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-[#2C3531] mb-1">
                Họ và tên học viên *
              </label>
              <input
                type="text"
                required
                value={studentFullName}
                onChange={(e) => setStudentFullName(e.target.value)}
                placeholder="VD: Nguyễn Minh Anh"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2C3531] mb-1">
                Xếp vào lớp học
              </label>
              <select
                value={studentClassId}
                onChange={(e) => setStudentClassId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-medium focus:outline-none focus:border-[#4A7C59]"
              >
                <option value="">Chưa phân lớp</option>
                {activeClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    [{cls.level}] {cls.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2C3531] mb-1">
                Tên đăng nhập * (không dấu, không khoảng trắng)
              </label>
              <input
                type="text"
                required
                value={studentUsername}
                onChange={(e) =>
                  setStudentUsername(e.target.value.replace(/\s+/g, ''))
                }
                placeholder="VD: minh_n4"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-[#2C3531]">
                  Mật khẩu * (tối thiểu 6 ký tự)
                </label>
                <button
                  type="button"
                  onClick={() => setStudentPassword(generateSimplePassword())}
                  className="text-xs font-semibold text-[#4A7C59] hover:underline cursor-pointer"
                >
                  Tạo mật khẩu ngẫu nhiên
                </button>
              </div>
              <input
                type="text"
                required
                minLength={6}
                value={studentPassword}
                onChange={(e) => setStudentPassword(e.target.value)}
                placeholder="VD: sakura2026"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-mono focus:outline-none focus:border-[#4A7C59] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={creatingStudent}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] disabled:opacity-60 text-white font-semibold text-sm shadow-sm cursor-pointer"
            >
              {creatingStudent ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              {creatingStudent ? 'Đang tạo tài khoản...' : 'Cấp tài khoản học viên'}
            </button>
          </form>

          {recentCredential && (
            <div className="p-4 rounded-xl bg-[#EDF4EE] border border-[#C6DFCD] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#2B5238]">
                  Thông tin sẵn sàng gửi Zalo:
                </span>
                <button
                  type="button"
                  onClick={() => setRecentCredential(null)}
                  className="text-[#4A7C59] hover:text-[#2B5238] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs text-[#2C3531] bg-white/80 p-2.5 rounded-lg border border-[#C6DFCD] space-y-1">
                <div>
                  Học viên: <strong>{recentCredential.fullName}</strong>
                </div>
                <div>
                  Tên đăng nhập:{' '}
                  <code className="font-mono font-bold text-[#4A7C59]">
                    {recentCredential.username}
                  </code>
                </div>
                <div>
                  Mật khẩu:{' '}
                  <code className="font-mono font-bold text-[#E07A5F]">
                    {recentCredential.password}
                  </code>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCredentials(recentCredential)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] text-white text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy thông tin gửi Zalo cho học viên
              </button>
            </div>
          )}
        </div>

        {/* Danh sách học viên + lọc theo lớp + gán lớp nhanh */}
        <div className="paper-card overflow-hidden">
          <div className="p-5 border-b border-[#E6E0D4] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                Danh sách học viên ({filteredStudents.length}/{students.length})
              </h2>
              <p className="text-xs text-[#6B726E]">
                Chuyển lớp nhanh trực tiếp trên bảng. Khóa tài khoản vẫn giữ nguyên lịch sử điểm.
              </p>
            </div>

            <select
              value={filterClassId}
              onChange={(e) => setFilterClassId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-xs sm:text-sm font-semibold text-[#2C3531] focus:outline-none focus:border-[#4A7C59]"
            >
              <option value="ALL">Tất cả lớp ({students.length})</option>
              <option value="NONE">
                Chưa phân lớp ({students.filter((s) => !s.class_id).length})
              </option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  [{cls.level}] {cls.name} ({classStudentCounts[cls.id] || 0})
                </option>
              ))}
            </select>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6B726E]">
              Chưa có học viên nào trong mục lọc này.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF7F2] border-b border-[#E6E0D4] text-xs font-bold text-[#6B726E] uppercase">
                    <th className="py-3 px-4">Học viên</th>
                    <th className="py-3 px-4">Lớp học</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0] text-sm">
                  {filteredStudents.map((st) => {
                    const isBusy = busyStudentId === st.id;
                    const isActive = st.is_active !== false;
                    return (
                      <tr key={st.id} className="hover:bg-[#FAF7F2]/60">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#2C3531]">
                            {st.full_name}
                          </div>
                          <div className="font-mono text-xs text-[#4A7C59]">
                            {st.username}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            disabled={isBusy}
                            value={st.class_id || ''}
                            onChange={(e) =>
                              handleChangeStudentClass(st, e.target.value)
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E6E0D4] text-xs font-medium text-[#2C3531] focus:outline-none focus:border-[#4A7C59] max-w-[170px]"
                          >
                            <option value="">Chưa phân lớp</option>
                            {classes.map((cls) => (
                              <option key={cls.id} value={cls.id}>
                                [{cls.level}] {cls.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isActive ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EDF4EE] text-[#356244] border border-[#C6DFCD]">
                              <Check className="w-3 h-3" />
                              Hoạt động
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FDF0EC] text-[#B54C35] border border-[#F0CBC4]">
                              <Lock className="w-3 h-3" />
                              Đã khóa
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyCredentials({
                                  fullName: st.full_name,
                                  username: st.username,
                                  password: '',
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE0] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                              title="Copy thông tin đăng nhập gửi Zalo"
                            >
                              <Copy className="w-3.5 h-3.5 text-[#4A7C59]" />
                              Zalo
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(st);
                                setResetPasswordValue(generateSimplePassword());
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE0] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                              title="Đặt lại mật khẩu mới"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-[#E07A5F]" />
                              Đổi MK
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleStatusClick(st)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                                isActive
                                  ? 'bg-[#FDF0EC] hover:bg-[#F9DFD6] text-[#B54C35] border-[#F0CBC4]'
                                  : 'bg-[#EDF4EE] hover:bg-[#DCECE0] text-[#356244] border-[#C6DFCD]'
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : isActive ? (
                                <Lock className="w-3.5 h-3.5" />
                              ) : (
                                <Unlock className="w-3.5 h-3.5" />
                              )}
                              {isActive ? 'Khóa' : 'Mở khóa'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Modal Đổi mật khẩu học viên */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C3531]/40 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white border border-[#E6E0D4] rounded-2xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-jp font-bold text-lg text-[#2C3531]">
                Đặt lại mật khẩu học viên
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1 rounded-lg text-[#6B726E] hover:bg-[#FAF7F2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#6B726E] mb-4">
              Cấp mật khẩu mới cho{' '}
              <strong className="text-[#2C3531]">{resetTarget.full_name}</strong>{' '}
              (<code className="font-mono text-[#4A7C59]">{resetTarget.username}</code>):
            </p>
            <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#2C3531]">
                    Mật khẩu mới (tối thiểu 6 ký tự)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setResetPasswordValue(generateSimplePassword())
                    }
                    className="text-xs font-semibold text-[#4A7C59] hover:underline cursor-pointer"
                  >
                    Tạo ngẫu nhiên
                  </button>
                </div>
                <input
                  type="text"
                  required
                  minLength={6}
                  autoFocus
                  value={resetPasswordValue}
                  onChange={(e) => setResetPasswordValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-mono focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#E6E0D4] bg-white text-sm font-semibold text-[#6B726E] hover:bg-[#FAF7F2] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={resettingPassword || resetPasswordValue.length < 6}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  {resettingPassword && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  Lưu mật khẩu mới
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
