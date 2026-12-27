# Hướng dẫn chuyển mã nguồn LinguaLens sang Google Antigravity & Triển khai Production

Dự án **LinguaLens (LinguaDex)** đã được hoàn thiện toàn diện qua 6 bước:
1. Camera LinguaDex & Hội thoại Lumi
2. Video & Báo song ngữ kiểu eJOY
3. Lộ trình học & 8 Mini-game kiểu Duolingo
4. Sổ từ, Ôn tập FSRS & Chi tiết mẫu từ LinguaDex
5. Điều hướng, Light/Dark theme không chớp trắng, Mobile Shell chuẩn safe-area, Splash screen & PWA
6. Chuẩn hóa `.env.example`, script kiểm thử/chạy production và tài liệu bàn giao này

---

## 1. Cấu trúc chính của dự án

- `server.ts` — Express server kiêm proxy gọi Gemini API (`@google/genai`), phụ đề YouTube/TED/LRCLIB, trích xuất bài báo, TTS, và tải gói Chrome Extension `.zip`. Ở chế độ `development` sẽ tự mount `vite.middlewares`; ở `production` sẽ phục vụ thư mục `dist/`.
- `src/` — Giao diện React 19 + TypeScript + Tailwind CSS v4:
  - `App.tsx`, `components/BottomTabBar.tsx`, `components/AppSplashScreen.tsx`, `components/SettingsTab.tsx`
  - Camera Dex: `CaptureTab.tsx`, `CaptureConversationPanel.tsx`, `ResultCard.tsx`
  - Video & Báo eJOY: `VideoTab.tsx`, `EjoyYoutubeClipBar.tsx`
  - Lộ trình & Mini-game: `LearningPathTab.tsx`, `InteractiveLessonModal.tsx`, `GamesPanel.tsx`
  - Sổ từ & FSRS: `DeckTab.tsx`, `ReviewTab.tsx`, `CardDetailView.tsx`
  - `utils/` — Logic FSRS, Dex, video, từ điển, âm thanh, đồng bộ cloud + bộ **92 unit test**.
- `extension/` — Mã nguồn Chrome Extension Manifest V3.
- `public/` — Icon PWA (`192x192`, `512x512`, `maskable`, `apple-touch-icon.png`, `icon.svg`) và mascot Lumi.
- `firebase-applet-config.json`, `firestore.rules`, `firebase-blueprint.json` — Cấu hình và rule bảo mật Firestore.

---

## 2. Chạy trên máy hoặc trong Google Antigravity

1. Mở thư mục dự án trong **Google Antigravity** (hoặc VS Code / terminal).
2. Cài đặt dependencies:
   ```bash
   npm install
   ```
3. Tạo file `.env` từ mẫu:
   ```bash
   cp .env.example .env
   ```
   Điền `GEMINI_API_KEY` thật của bạn vào `.env` (file `.env` đã nằm trong `.gitignore`, không bị commit lên Git).
4. Chạy dev server (cổng `3000`):
   ```bash
   npm run dev
   ```
5. Kiểm tra chất lượng mã nguồn bất cứ lúc nào:
   ```bash
   npm run lint
   npm test
   npm run build
   ```

---

## 3. Triển khai Production (Backend + Frontend)

Vì các tính năng AI (nhận diện ảnh, Lumi, dịch phụ đề, chấm viết, TTS) chạy qua `/api/*` trên `server.ts`, hãy deploy theo mô hình full-stack trên **Google Cloud Run**, **Render**, hoặc **Railway**:

- **Build command**: `npm run build`
- **Start command**: `npm run start:prod` (hoặc `NODE_ENV=production npx tsx server.ts`)
- **Biến môi trường bắt buộc**:
  - `GEMINI_API_KEY` — Key Gemini API của bạn
  - `NODE_ENV=production`
  - `PORT` — Thường nền tảng tự cấp (mặc định `3000`)
  - `APP_URL` — Domain HTTPS công khai của ứng dụng
  - `EXTENSION_SIGNING_SECRET` — Chuỗi ngẫu nhiên dài (nên cố định để token Chrome Extension không mất hiệu lực khi server restart)

---

## 4. Firebase Auth & Firestore

1. Đảm bảo domain production (ví dụ `your-app.run.app` hoặc domain riêng) đã được thêm vào **Firebase Console → Authentication → Settings → Authorized domains**.
2. Nếu bạn tạo dự án Firebase riêng thay cho dự án hiện tại, cập nhật `firebase-applet-config.json` và deploy lại rule:
   ```bash
   firebase deploy --only firestore:rules
   ```
3. App hỗ trợ tốt cả chế độ offline/localStorage (khi người dùng chưa đăng nhập hoặc mất mạng) và tự động đồng bộ đám mây khi đăng nhập Google.

---

## 5. Đóng gói ứng dụng điện thoại (PWA & Capacitor)

- **Cách nhanh nhất (PWA)**: Sau khi deploy lên HTTPS, mở bằng **Chrome (Android)** → *Cài đặt ứng dụng* hoặc **Safari (iPhone)** → *Chia sẻ → Thêm vào Màn hình chính*. Manifest, icon maskable, service worker và màn hình khởi động đã sẵn sàng.
- **Đóng gói lên Google Play / App Store bằng Capacitor**:
  1. Cài Capacitor vào dự án:
     ```bash
     npm install @capacitor/core @capacitor/cli
     npx cap init "LinguaLens" "com.zeroo.lingualens" --web-dir dist
     ```
  2. Thêm nền tảng Android / iOS:
     ```bash
     npm install @capacitor/android @capacitor/ios
     npx cap add android
     npx cap add ios
     ```
  3. Build và đồng bộ giao diện:
     ```bash
     npm run build && npx cap sync
     ```
  4. **Lưu ý quan trọng**: Trong bản app native (`capacitor://localhost`), các lệnh gọi `fetch('/api/...')` sẽ không tự trỏ về server máy tính. Trước khi xuất bản Store, hãy cấu hình base URL API (ví dụ `VITE_API_BASE_URL=https://your-backend-domain.com`) hoặc đặt `server.url` trong `capacitor.config.ts` trỏ về bản web HTTPS đã deploy.

---

## 6. Checklist bảo mật trước khi công khai

- [ ] Không commit `.env` hoặc hardcode `GEMINI_API_KEY` vào mã nguồn frontend (`src/`).
- [ ] Đặt `EXTENSION_SIGNING_SECRET` mạnh trên server production.
- [ ] Giới hạn domain được phép gọi trong Firebase Authentication & API quota/billing alert trên Google Cloud Console.
- [ ] Giữ nguyên `firestore.rules` đã phân quyền theo `request.auth.uid`.
