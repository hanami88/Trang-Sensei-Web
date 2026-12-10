import { createClient } from '@supabase/supabase-js';

const USERNAME_DOMAIN = 'trangsensei.local';

function normalizeCredentials(rawUsername) {
  const cleaned = String(rawUsername || '').trim().toLowerCase();
  if (!cleaned) return { username: '', email: '' };
  if (cleaned.includes('@')) {
    const username = cleaned.endsWith(`@${USERNAME_DOMAIN}`)
      ? cleaned.slice(0, -(`@${USERNAME_DOMAIN}`.length))
      : cleaned;
    return { username, email: cleaned };
  }
  return {
    username: cleaned,
    email: `${cleaned}@${USERNAME_DOMAIN}`,
  };
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Phương thức không được hỗ trợ.' });
  }

  const supabaseUrl =
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({
      error:
        'Thiếu cấu hình SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY trên server.',
    });
  }

  // 1. Kiểm tra JWT token từ header Authorization
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Thiếu token xác thực.' });
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Token xác thực không hợp lệ.' });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  try {
    const {
      data: { user: caller },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !caller) {
      return res
        .status(401)
        .json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
    }

    // 2. Xác nhận người gọi là giáo viên đang hoạt động trong bảng profiles
    const { data: callerProfile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, role, is_active')
      .eq('id', caller.id)
      .single();

    if (
      profileError ||
      !callerProfile ||
      callerProfile.role !== 'teacher' ||
      callerProfile.is_active === false
    ) {
      return res.status(403).json({
        error: 'Chỉ tài khoản Giáo viên (Trang Sensei) mới có quyền thực hiện.',
      });
    }

    const body =
      typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const { action } = body;

    // 3. Xử lý 3 hành động: create, toggle_status, reset_password
    if (action === 'create') {
      const fullName = String(body.fullName || '').trim();
      const password = String(body.password || '');
      const { username, email } = normalizeCredentials(body.username);

      if (!fullName) {
        return res.status(400).json({ error: 'Vui lòng nhập họ tên học viên.' });
      }
      if (!username || /\s/.test(username)) {
        return res.status(400).json({
          error: 'Tên đăng nhập không được để trống và không chứa khoảng trắng.',
        });
      }
      if (password.length < 6) {
        return res
          .status(400)
          .json({ error: 'Mật khẩu phải có ít nhất 6 ký tự.' });
      }

      // Kiểm tra trùng username trong bảng profiles
      const { data: existingProfile } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('username', username)
        .maybeSingle();

      if (existingProfile) {
        return res.status(409).json({
          error: `Tên đăng nhập "${username}" đã tồn tại. Vui lòng chọn tên khác.`,
        });
      }

      // Tạo tài khoản trong Supabase Auth
      const { data: createdAuth, error: createAuthError } =
        await supabaseAdmin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: fullName,
            username,
          },
        });

      if (createAuthError || !createdAuth?.user) {
        return res.status(400).json({
          error:
            createAuthError?.message || 'Không thể tạo tài khoản trong Auth.',
        });
      }

      // Thêm dòng vào bảng profiles
      const classId = body.classId ? String(body.classId).trim() : null;
      const { data: createdProfile, error: insertProfileError } =
        await supabaseAdmin
          .from('profiles')
          .insert({
            id: createdAuth.user.id,
            username,
            full_name: fullName,
            role: 'student',
            is_active: true,
            class_id: classId || null,
          })
          .select('id, username, full_name, role, is_active, class_id, created_at')
          .single();

      if (insertProfileError) {
        // Rollback user vừa tạo nếu thêm profile thất bại
        await supabaseAdmin.auth.admin.deleteUser(createdAuth.user.id);
        return res.status(500).json({
          error:
            insertProfileError.message ||
            'Không thể lưu thông tin học viên vào bảng profiles.',
        });
      }

      return res.status(201).json({ student: createdProfile });
    }

    if (action === 'toggle_status') {
      const { studentId, isActive } = body;
      if (!studentId || typeof isActive !== 'boolean') {
        return res.status(400).json({ error: 'Thiếu studentId hoặc isActive.' });
      }

      const { data: target, error: targetError } = await supabaseAdmin
        .from('profiles')
        .select('id, role')
        .eq('id', studentId)
        .single();

      if (targetError || !target) {
        return res.status(404).json({ error: 'Không tìm thấy tài khoản học viên.' });
      }
      if (target.role !== 'student') {
        return res
          .status(400)
          .json({ error: 'Không thể thay đổi trạng thái tài khoản giáo viên.' });
      }

      const { data: updated, error: updateError } = await supabaseAdmin
        .from('profiles')
        .update({ is_active: isActive })
        .eq('id', studentId)
        .select('id, username, full_name, role, is_active, class_id, created_at')
        .single();

      if (updateError) {
        return res.status(500).json({ error: updateError.message });
      }

      return res.status(200).json({ student: updated });
    }

    if (action === 'reset_password') {
      const { studentId } = body;
      const newPassword = String(body.newPassword || '');

      if (!studentId) {
        return res.status(400).json({ error: 'Thiếu studentId.' });
      }
      if (newPassword.length < 6) {
        return res
          .status(400)
          .json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
      }

      const { data: target, error: targetError } = await supabaseAdmin
        .from('profiles')
        .select('id, role')
        .eq('id', studentId)
        .single();

      if (targetError || !target) {
        return res.status(404).json({ error: 'Không tìm thấy tài khoản học viên.' });
      }
      if (target.role !== 'student') {
        return res
          .status(400)
          .json({ error: 'Không thể đặt lại mật khẩu cho tài khoản giáo viên.' });
      }

      const { error: resetError } =
        await supabaseAdmin.auth.admin.updateUserById(studentId, {
          password: newPassword,
        });

      if (resetError) {
        return res.status(500).json({ error: resetError.message });
      }

      return res.status(200).json({ success: true });
    }

    if (action === 'update_class') {
      const { studentId } = body;
      const classId = body.classId ? String(body.classId).trim() : null;

      if (!studentId) {
        return res.status(400).json({ error: 'Thiếu mã học viên.' });
      }

      const { data: target, error: targetError } = await supabaseAdmin
        .from('profiles')
        .select('id, role')
        .eq('id', studentId)
        .single();

      if (targetError || !target) {
        return res.status(404).json({ error: 'Không tìm thấy tài khoản học viên.' });
      }
      if (target.role !== 'student') {
        return res
          .status(400)
          .json({ error: 'Không thể chuyển lớp cho tài khoản giáo viên.' });
      }

      const { data: updated, error: updateError } = await supabaseAdmin
        .from('profiles')
        .update({ class_id: classId || null })
        .eq('id', studentId)
        .select('id, username, full_name, role, is_active, class_id, created_at')
        .single();

      if (updateError) {
        return res.status(500).json({ error: updateError.message });
      }

      return res.status(200).json({ student: updated });
    }

    return res.status(400).json({
      error:
        'Hành động không hợp lệ. Chỉ hỗ trợ: create, toggle_status, reset_password, update_class.',
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Đã xảy ra lỗi không mong muốn trên máy chủ.',
    });
  }
}
