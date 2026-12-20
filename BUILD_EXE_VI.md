# Hướng dẫn xuất bản WinWeb 11 thành 1 file `.exe`

Dự án đã được cấu hình sẵn để đóng gói thành **1 file chạy độc lập (`WinWeb11-Portable.exe`)** bằng Electron — không cần cài Node.js trên máy đích, chỉ cần chép file `.exe` sang bất kỳ máy Windows 10/11 64-bit nào và chạy.

## Cách 1: Tự động build bằng GitHub Actions (không cần cài gì trên máy)
1. Đưa mã nguồn này lên GitHub.
2. Mở tab **Actions** trên repo GitHub -> chọn workflow **Build Windows EXE** -> nhấn **Run workflow** (hoặc push lên nhánh `main`).
3. Khi chạy xong (khoảng 2–4 phút), tải artifact **WinWeb11-Portable-exe** về giải nén để lấy file `WinWeb11-Portable.exe`.

## Cách 2: Tự build ngay trên máy Windows của bạn
Cài sẵn Node.js 20/22+, mở Terminal tại thư mục dự án và chạy:

```bash
npm install
npm install --no-save electron electron-builder
npm run build
npm run build:server
npx electron-builder --win portable --x64
```

File thành phẩm nằm tại: `release\WinWeb11-Portable.exe`.
