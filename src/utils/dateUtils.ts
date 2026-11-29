/**
 * Trả về chuỗi ngày 'YYYY-MM-DD' theo GIỜ ĐỊA PHƯƠNG của trình duyệt.
 *
 * KHÔNG dùng `date.toISOString().split('T')[0]` để lấy "hôm nay": toISOString()
 * quy đổi sang UTC, nên ở Việt Nam (UTC+7) trong khoảng 00:00–06:59 sẽ ra ngày hôm trước.
 */
export function toLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
