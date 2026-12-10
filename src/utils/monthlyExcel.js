import * as XLSX from 'xlsx';

export function exportMonthlySummaryXlsx({
  monthLabel,
  className,
  summaryStats,
  rows,
}) {
  const wb = XLSX.utils.book_new();

  const sheetData = rows.map((r, idx) => ({
    'STT': idx + 1,
    'Họ và tên': r.fullName,
    'Lớp học': r.className || 'Chưa phân lớp',
    'Số bài đã làm': r.doneAssignments,
    'Tổng bài giao': r.totalAssigned,
    'Số lượt nộp trong tháng': r.submissionCount,
    'Điểm trung bình tháng': r.avgScore !== null ? r.avgScore : 'Chưa có',
    'Xếp hạng / Ghi chú': r.note,
  }));

  const wsMain = XLSX.utils.json_to_sheet(sheetData);
  wsMain['!cols'] = [
    { wch: 6 },
    { wch: 24 },
    { wch: 20 },
    { wch: 15 },
    { wch: 15 },
    { wch: 22 },
    { wch: 22 },
    { wch: 26 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMain, 'TongKetThang');

  const overviewSheet = XLSX.utils.json_to_sheet([
    { 'Chỉ số': 'Tháng tổng kết', 'Giá trị': monthLabel },
    { 'Chỉ số': 'Lớp học', 'Giá trị': className },
    {
      'Chỉ số': 'Tổng lượt nộp bài trong tháng',
      'Giá trị': summaryStats.totalSubmissions,
    },
    {
      'Chỉ số': 'Điểm trung bình lớp',
      'Giá trị': `${summaryStats.avgScore}/100`,
    },
    {
      'Chỉ số': 'Tỷ lệ hoàn thành bài giao',
      'Giá trị': `${summaryStats.completionRate}%`,
    },
  ]);
  overviewSheet['!cols'] = [{ wch: 30 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, overviewSheet, 'TongQuan');

  const safeMonth = String(monthLabel || 'thang').replace(/[^0-9a-zA-Z_-]/g, '-');
  XLSX.writeFile(wb, `tong-ket-lop-trang-sensei-${safeMonth}.xlsx`);
}
