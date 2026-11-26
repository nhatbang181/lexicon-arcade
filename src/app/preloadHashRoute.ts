// Khởi động tải trước chunk Hub/MotionScope ngay khi entry module bắt đầu chạy (trước khi React/Dexie khởi tạo),
// giúp `#/hub` không rơi vào khoảng lặng mạng > 500 ms trước lúc Suspense gọi import(), mà vẫn giữ 0 byte thêm cho `#/`.
if (
  typeof window !== 'undefined' &&
  (window.location.hash.startsWith('#/hub') || window.location.hash.startsWith('#/practice'))
) {
  void import('./MotionScope');
  void import('./screens/HubScreen');
}
