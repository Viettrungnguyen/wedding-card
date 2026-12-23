# Thu Lợi & Việt Trung · Thiệp cưới 3D

Vite + TypeScript + Three.js và GSAP. Khách chạm vào nội dung hoặc mũi tên để xem bảy cảnh và bảy ảnh trong phòng trưng bày. Nút quay lại mở điểm trước. Lịch lễ và RSVP có vùng cuộn riêng để đọc nội dung và nhập liệu trên điện thoại.

Thông tin lễ, ảnh và QR Vietcombank được lấy từ dự án `wedding`. Ba đoạn kể chuyện là lời dẫn sáng tác.

## Chạy local

```bash
npm install
npm run dev
```

Mở **http://localhost:5173**. Lệnh dev tự build nếu chưa có `dist`, chạy Vite và proxy `/api` sang Worker tại cổng 8787. Khi thử trên điện thoại, dùng địa chỉ Network của Vite và cùng mạng Wi-Fi.

Chỉ giao diện: `npm run dev:ui`. Chỉ Worker + bản đã build: `npm run dev:worker`.

## Thay nội dung

Sửa `src/config.ts` để cập nhật nội dung và thay ảnh trong `src/assets/images/`. Hai tài khoản hiển thị cuối thiệp, có nút sao chép. Khung QR hiển thị phần mã từ hai ảnh JPG gốc bằng CSS. Font Cormorant Garamond và Be Vietnam Pro có bộ ký tự tiếng Việt và được lưu local.

Nhạc nền dùng bản AAC mono 40 kbps trong `src/assets/audio/music.m4a` và bắt đầu tải khi khách chạm **Mở thiệp**. Các chế độ hiển thị gồm Tự động, Nhẹ, Cao và 2D. Thiệp chuyển sang 2D khi khách bật giảm chuyển động hoặc trình duyệt gặp lỗi WebGL. Render và âm thanh dừng khi ẩn tab.

## Kiểm tra

```bash
npm test
npm run build
```

Build kiểm tra TypeScript và giới hạn tổng tài nguyên dưới 3 MB. Mục tiêu 60fps và tải dưới 3 giây cần đo trên điện thoại/mạng thực; chưa coi là kết quả benchmark đã xác nhận. Bản build kiểm soát dưới 3 MB chưa nén, gồm nhạc, tất cả font/ảnh và chunk lazy.

## RSVP dùng chung Google Sheets

Form gửi tên, số điện thoại bắt buộc, bên khách mời, lựa chọn tham dự và số khách tới `POST /api/rsvp`. API ghi vào cùng tab `RSVP` của `wedding` qua Apps Script. Form để trống cột **Sự kiện**. Khi khách báo vắng, số khách là 0. Với nhóm từ 4 người trở lên, cột **Số khách** ghi `4+` và cột **Lời chúc** ghi thêm số khách chính xác.

Form chỉ báo thành công khi Apps Script xác nhận đã ghi. Gửi lại cùng mã dùng chung một dòng. API giới hạn số lần gửi theo IP.

Trong `.env` local, dùng cùng hai biến `GOOGLE_SHEETS_WEBHOOK_URL` và `GOOGLE_SHEETS_WEBHOOK_SECRET` như `wedding`. API đọc chúng ở phía server.

## Triển khai Vercel

Import repository `Viettrungnguyen/wedding-card` từ GitHub vào Vercel. Chọn thư mục gốc của repository và nhánh `main`. `vercel.json` đặt preset **Vite**, lệnh build `npm run build` và thư mục đầu ra `dist`. Dùng Node.js 24 trở lên.

Trong **Environment Variables**, thêm `GOOGLE_SHEETS_WEBHOOK_URL` và `GOOGLE_SHEETS_WEBHOOK_SECRET` cho môi trường **Production**, với cùng giá trị đang dùng ở dự án `wedding`. Hai biến này được đọc ở API phía server. Nếu thêm biến sau khi deploy, tạo lại deployment để áp dụng.

Mở địa chỉ `.vercel.app` mà Vercel cấp và gửi một xác nhận thử. API trên Vercel xác nhận đã lưu qua Apps Script, sau đó dữ liệu xuất hiện trong tab `RSVP` dùng chung. Apps Script dùng mã phản hồi để xử lý lần gửi lại. Giới hạn gửi trên Vercel áp dụng riêng cho từng tiến trình chạy hàm.

## Triển khai Cloudflare

Cấu hình Worker nằm trong `wrangler.jsonc`. Khi triển khai lên Cloudflare, dùng hai lệnh sau để thiết lập bí mật cho Worker. Điền URL và khóa trong lời nhắc tương ứng.

```bash
npx wrangler secret put GOOGLE_SHEETS_WEBHOOK_URL
npx wrangler secret put GOOGLE_SHEETS_WEBHOOK_SECRET
npm run deploy
```

`npm run deploy:check` kiểm tra gói triển khai tại máy. Sau khi triển khai, gửi một RSVP thử rồi xem tab `RSVP`.

## Kiểm tra mobile

`npm run test:mobile` kiểm tra trình duyệt trên dev server tại http://localhost:5173. Cài Chromium bằng `npx playwright install chromium`, hoặc đặt `WEDDING_CHROME_PATH` trỏ tới Chrome có sẵn. Đặt `WEDDING_TEST_URL` nếu cần kiểm tra địa chỉ khác. Bài thử kiểm tra bảy ảnh, điều hướng bằng chạm, WebGL, nhập liệu, form RSVP giả lập và nút sao chép tài khoản.

Mobile dùng một vòng cập nhật GSAP cho chuyển cảnh và render; các quầng sáng procedural thay thế chuỗi bloom nhiều bước trên điện thoại, giữ độ phân giải và khử răng cưa ở chất lượng Cao. Đèn lồng chuyển động bằng shader thay vì cập nhật ma trận từng hạt trên CPU. Chiều cao hành trình được giữ ổn định khi bàn phím mở, ô nhập dùng chữ 16px để tránh Safari tự zoom và luôn được giữ trong vùng nhìn.

Chính lễ của Thu Lợi và Việt Trung diễn ra lúc 09:00 Chủ nhật, 17.01.2027, tức 10 tháng Chạp năm Bính Ngọ, tại tư gia nhà trai ở Xóm Chùa, Hòa Ngãi, Liêm Hà, Ninh Bình. Tư gia nhà gái ở Thôn Triệu Xá, TDP 8 Liêm Tuyền, Ninh Bình. Giờ đón khách nhà gái sẽ được cập nhật.

Màn đầu chờ khách chạm nút hoặc phong bì; chính cử chỉ đó bật nhạc và bắt đầu hành trình. Ảnh, font, QR và nhạc được Vite đặt tên theo hash nội dung trong `dist/assets`, cache CDN/trình duyệt một năm với `immutable`. HTML dùng `no-cache` để nhận bản mới; API RSVP luôn `no-store`. Không dùng service worker để tránh giữ nhầm phiên bản cũ.

Bản 2D và chế độ giảm chuyển động cũng dùng điều hướng bằng chạm. Khách vẫn cuộn tự nhiên trong lịch lễ, form RSVP và hộp tài khoản; thao tác này không làm đổi cảnh. Các phím mũi tên trái/phải hỗ trợ điều hướng khi không đang nhập liệu hoặc xem ảnh phóng to.

Mỗi lần chạm chuyển cảnh sẽ cuộn khung thiệp xuống cảnh kế tiếp cùng chuyển động camera. Cảnh cuối không tự lặp về đầu; nút Back đi về cảnh/ảnh trước, và nút “Về đầu thiệp” ở cuối là thao tác riêng do khách chủ động bấm.
