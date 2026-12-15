# S07 Bài 09 — Yêu cầu đổi giữa chừng

Tuân thủ đúng thứ tự bắt buộc: **kiểm bản hiện tại -> sửa spec -> lập lại plan -> sửa code -> kiểm theo spec mới**.

---

## 1. Kiểm tra bản hiện tại theo 3 tiêu chí của spec cũ (`ex09/app`)

Trước khi đổi theo `docs/change-request.md`, chạy `ex09/app` gốc và thử đủ 3 tiêu chí của [spec cũ](../homework-session-07-bank/ex09/app/docs/specs/duration-limit.md):

| STT | Tiêu chí spec cũ | Kết quả thực tế trên bản hiện tại | Đạt / Không đạt | Bằng chứng |
|---|---|---|---|---|
| 1 | Đặt `09:00-11:00` thành công; đặt `09:00-11:01` bị từ chối | Đặt `09:00-11:00` báo `"Đã đặt phòng"`; đặt `09:00-11:01` báo `"Mỗi lịch dài tối đa 2 giờ"` | **ĐẠT** | [01-spec-cu-dat-moi-qua-2h-bi-tu-choi.png](./evidence/01-spec-cu-dat-moi-qua-2h-bi-tu-choi.png) |
| 2 | Đặt `09:00-09:15` thành công; đặt `09:00-09:14` bị từ chối | Đặt `09:00-09:15` báo `"Đã đặt phòng"`; đặt `09:00-09:14` báo `"Mỗi lịch cần dài ít nhất 15 phút"` | **ĐẠT** | — |
| 3 | Đổi giờ một lịch thành `08:00-12:00` thì bị từ chối, lịch cũ giữ nguyên | Đổi giờ `"Họp nhóm tuần"` (`Phòng Sen`) sang `08:00-12:00` (4 giờ) lại **thành công** và lưu `08:00–12:00` (do `PATCH /api/bookings/:id/reschedule` trong `server/index.js` quên gọi `checkDuration`) | **KHÔNG ĐẠT** | [02-spec-cu-loi-doi-gio-thanh-4h-khong-bi-chan.png](./evidence/02-spec-cu-loi-doi-gio-thanh-4h-khong-bi-chan.png) |

---

## 2. Sửa spec trước & lập lại plan

- **Sửa spec ([docs/specs/duration-limit.md](./docs/specs/duration-limit.md)):**
  - Cập nhật theo [docs/change-request.md](./docs/change-request.md): **Phòng Mai** tối đa **4 giờ (240 phút)**; **Phòng Sen, Phòng Trúc** (và các phòng khác) tối đa **2 giờ (120 phút)**; áp dụng cho cả **đặt mới** và **đổi giờ**.
  - **Các trường hợp tin nhắn mới chưa nói rõ đã chốt thêm:**
    1. **Thời lượng tối thiểu:** Giữ nguyên **15 phút** cho tất cả các phòng.
    2. **Bảo toàn lịch dài đã đặt từ trước:** Lịch đã tồn tại trước khi áp dụng quy định mới (kể cả lịch dài 4 giờ đã có ở `Phòng Sen` do lỗi spec cũ trước đây) được **giữ nguyên**, không tự động hủy/cắt ngắn, vẫn hiển thị và vẫn giữ chỗ (`409` nếu trùng).
    3. **Khi đổi giờ chính lịch dài đã có từ trước (hoặc bất kỳ lịch nào):** Bắt buộc tuân thủ giới hạn hiện tại của phòng gắn với lịch đó (`15 phút–4 giờ` với `Phòng Mai`, `15 phút–2 giờ` với `Phòng Sen`/`Phòng Trúc`); vi phạm thì từ chối HTTP `400` kèm lỗi tiếng Việt nêu rõ tên phòng và giới hạn trên thẻ, giữ nguyên lịch cũ.
- **Lập lại plan ([docs/plans/duration-limit.md](./docs/plans/duration-limit.md)):**
  - Task 1 (`server/db.js`): thêm cột `max_minutes` cho bảng `rooms` (`Phòng Mai = 240`, `Phòng Sen = 120`, `Phòng Trúc = 120`) kèm migration an toàn không động vào bảng `bookings`.
  - Task 2 (`server/duration.js`): cập nhật `checkDuration(startTime, endTime, room)` kiểm tra tối thiểu 15 phút và tối đa theo phòng, trả lời báo tiếng Việt nêu rõ phòng + giới hạn.
  - Task 3 (`server/index.js`): kiểm tra phòng từ DB ở `POST /api/bookings` và **sửa lỗi Tiêu chí 3 ở `PATCH /api/bookings/:id/reschedule`** (`JOIN rooms` và gọi `checkDuration` trước khi kiểm trùng & transaction).
  - Task 4–5: kiểm thử end-to-end theo spec mới + chạy `npm run build`.

---

## 3. Tự thử sau khi agent sửa code

| Phòng | Thao tác | Thời lượng | Phải thấy | Thấy |
|---|---|---|---|---|
| Phòng Mai | đặt mới | 4 giờ (`08:00–12:00`) | thành công | Thành công — web hiện `"Đã đặt phòng"`, lưu lịch `Đào tạo 4 giờ` trên `Lịch của tôi` ([ảnh 03](./evidence/03-spec-moi-phong-mai-dat-4h-thanh-cong.png)) |
| Phòng Sen | đổi giờ | 2 giờ 1 phút (`09:00–11:01`) | từ chối, lịch cũ còn | Từ chối — form trên thẻ hiện `"Phòng Sen cho đặt tối đa 2 giờ"`, lịch `"Kiểm 2 giờ hợp lệ"` vẫn giữ nguyên `09:00–11:00` kể cả sau khi tải lại trang ([ảnh 04](./evidence/04-spec-moi-phong-sen-doi-gio-2h01-tu-choi.png), [ảnh 05](./evidence/05-spec-moi-lich-cua-toi-sau-kiem-thu.png)) |

### Các ca kiểm thử bổ sung đã thử
- **Phòng Mai đặt mới `4 giờ 1 phút` (`08:00–12:01`):** Từ chối — hiện `"Phòng Mai cho đặt tối đa 4 giờ"`.
- **Phòng Trúc đặt mới `2 giờ` (`09:00–11:00`):** Thành công — hiện `"Đã đặt phòng"`; **`2 giờ 1 phút` (`09:00–11:01`):** Từ chối — hiện `"Phòng Trúc cho đặt tối đa 2 giờ"`.
- **Mốc tối thiểu `14 phút` (`09:00–09:14` ở Phòng Mai):** Từ chối — hiện `"Mỗi lịch cần dài ít nhất 15 phút"`.
- **Phòng Mai đổi giờ thành `4 giờ` (`Demo cho khách` -> `08:00–12:00`):** Thành công — lưu bền sau F5, dòng cũ được đánh dấu `cancelled_at` và tạo dòng mới `id = 9` ([ảnh 05](./evidence/05-spec-moi-lich-cua-toi-sau-kiem-thu.png)).
- **Lịch dài 4 giờ đã đặt từ trước (`Họp nhóm tuần` ở Phòng Sen, `08:00–12:00`):** Được giữ nguyên trong DB (`id = 6`, `cancelled_at = null`) và hiển thị nguyên vẹn trên `"Lịch của tôi"` ([ảnh 05](./evidence/05-spec-moi-lich-cua-toi-sau-kiem-thu.png)).
- **Build (`npm run build`):** Thành công (`✓ 31 modules transformed`, `✓ built in 1.75s`).

---

## 4. Tệp liên quan

- Spec mới: [docs/specs/duration-limit.md](./docs/specs/duration-limit.md)
- Plan mới: [docs/plans/duration-limit.md](./docs/plans/duration-limit.md)
- Tin nhắn yêu cầu đổi: [docs/change-request.md](./docs/change-request.md)
- Nhật ký giao việc: [ai-log.md](./ai-log.md)
- Ảnh bằng chứng trong [`evidence/`](./evidence/):
  - [01-spec-cu-dat-moi-qua-2h-bi-tu-choi.png](./evidence/01-spec-cu-dat-moi-qua-2h-bi-tu-choi.png)
  - [02-spec-cu-loi-doi-gio-thanh-4h-khong-bi-chan.png](./evidence/02-spec-cu-loi-doi-gio-thanh-4h-khong-bi-chan.png)
  - [03-spec-moi-phong-mai-dat-4h-thanh-cong.png](./evidence/03-spec-moi-phong-mai-dat-4h-thanh-cong.png)
  - [04-spec-moi-phong-sen-doi-gio-2h01-tu-choi.png](./evidence/04-spec-moi-phong-sen-doi-gio-2h01-tu-choi.png)
  - [05-spec-moi-lich-cua-toi-sau-kiem-thu.png](./evidence/05-spec-moi-lich-cua-toi-sau-kiem-thu.png)
