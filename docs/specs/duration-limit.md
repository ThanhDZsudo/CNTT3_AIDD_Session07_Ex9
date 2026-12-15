# Spec: Giới hạn thời lượng một lịch

## Vấn đề
- Trước đây, hệ thống giới hạn tất cả các phòng tối đa 2 giờ để tránh tình trạng giữ phòng cả ngày nhưng chỉ dùng một tiếng.
- Theo yêu cầu thay đổi mới (`docs/change-request.md`), **Phòng Mai** thường dùng cho đào tạo nên cần cho phép đặt tối đa **4 giờ**; các phòng còn lại (**Phòng Sen**, **Phòng Trúc**) vẫn tối đa **2 giờ**. Các lịch đã đặt từ trước không bị sửa hoặc hủy.
- Đồng thời, luồng **Đổi giờ** (`PATCH /api/bookings/:id/reschedule`) cũng phải kiểm tra đúng giới hạn thời lượng theo từng phòng như luồng **Đặt mới**.

## Phạm vi
- **Làm**:
  - Áp dụng kiểm tra thời lượng cho cả hai thao tác: **đặt mới** (`POST /api/bookings`) và **đổi giờ** (`PATCH /api/bookings/:id/reschedule`).
  - **Thời lượng tối thiểu**: **15 phút** cho tất cả các phòng.
  - **Thời lượng tối đa theo phòng**:
    - **Phòng Mai**: tối đa **4 giờ (240 phút)** (khoảng hợp lệ: **15 phút – 4 giờ**).
    - **Phòng Sen**, **Phòng Trúc** (và các phòng khác ngoài Phòng Mai): tối đa **2 giờ (120 phút)** (khoảng hợp lệ: **15 phút – 2 giờ**).
  - **Đổi giờ trên bất kỳ lịch nào** (kể cả lịch dài đã đặt từ trước): khung giờ mới phải tuân thủ đúng giới hạn thời lượng của phòng gắn với lịch đó (`15 phút – 4 giờ` với Phòng Mai; `15 phút – 2 giờ` với Phòng Sen, Phòng Trúc). Nếu vi phạm thì từ chối, giữ nguyên lịch cũ và hiện thông báo lỗi tiếng Việt ngay trên thẻ lịch đang chỉnh sửa.
- **Không làm**:
  - Không giới hạn tổng thời lượng theo từng người đặt.
  - Không tự động hủy, cắt ngắn, ẩn hay chỉnh sửa các **lịch đã đặt từ trước** (kể cả các lịch có thời lượng vượt quá giới hạn hiện tại, ví dụ lịch 4 giờ đã tồn tại ở Phòng Sen từ trước). Các lịch này vẫn được giữ nguyên trong cơ sở dữ liệu, vẫn hiển thị bình thường ở mục **Lịch của tôi** và vẫn tiếp tục giữ chỗ để chống đặt trùng giờ.

## Hành vi
1. **Kiểm tra thời lượng khi đặt mới và đổi giờ**:
   - Tính thời lượng dựa trên `startTime` và `endTime` (`endTime > startTime`), đối chiếu với giới hạn tối thiểu (**15 phút**) và giới hạn tối đa theo phòng của lịch (**240 phút** đối với **Phòng Mai**, **120 phút** đối với **Phòng Sen** và **Phòng Trúc**).
   - Khi đổi giờ thành công: giữ nguyên quy ước không xóa dòng lịch cũ — gán `cancelled_at` cho dòng cũ và tạo dòng mới với khung giờ mới trong cùng một giao dịch.
2. **Xử lý khi vi phạm giới hạn**:
   - Nếu thời lượng **quá ngắn** (`< 15 phút`) hoặc **quá dài** (`> 240 phút` với Phòng Mai; `> 120 phút` với Phòng Sen, Phòng Trúc):
     - **Không lưu** lịch mới (khi đặt mới) và **không hủy/tạo mới** để làm thay đổi lịch cũ (khi đổi giờ).
     - API trả về mã HTTP **`400`** kèm JSON `{"error": "..."}` viết bằng tiếng Việt, nói rõ giới hạn tương ứng của phòng:
       - Quá ngắn: nêu rõ tối thiểu **`15 phút`** (ví dụ: `"Mỗi lịch cần dài ít nhất 15 phút"`).
       - Quá dài ở **Phòng Mai**: nêu rõ tối đa **`4 giờ`** (ví dụ: `"Phòng Mai cho đặt tối đa 4 giờ"`).
       - Quá dài ở **Phòng Sen** hoặc **Phòng Trúc**: nêu rõ tối đa **`2 giờ`** (ví dụ: `"Phòng Sen chỉ cho đặt tối đa 2 giờ"` / `"Mỗi lịch chỉ dài tối đa 2 giờ"`).
   - Trên giao diện:
     - Ở form **Đặt phòng**: hiển thị nguyên văn thông báo lỗi tiếng Việt do API trả về.
     - Ở thẻ lịch trong **Lịch của tôi**: khi đổi giờ bị từ chối, form chỉnh giờ trên thẻ vẫn mở, hiển thị thông báo lỗi tiếng Việt ngay trên thẻ đó và giữ nguyên thông tin lịch cũ.
3. **Bảo toàn lịch dài đã đặt từ trước**:
   - Lịch đã có trong cơ sở dữ liệu trước thời điểm áp dụng quy định mới không bị tác động tự động; vẫn hiển thị ở **Lịch của tôi** và vẫn tham gia kiểm tra trùng giờ (trả HTTP `409` nếu có lịch khác đặt mới hoặc đổi giờ chồng lên khung giờ của lịch này).

## Tiêu chí nghiệm thu
1. **Đặt mới ở Phòng Mai (tối đa 4 giờ)**:
   - Đặt mới ở **Phòng Mai** khung giờ `08:00-12:00` (4 giờ = 240 phút) thì thành công (HTTP `201`, lưu lịch).
   - Đặt mới ở **Phòng Mai** khung giờ `08:00-12:01` (4 giờ 1 phút = 241 phút) thì bị từ chối (HTTP `400`), không lưu lịch, hiện thông báo lỗi tiếng Việt nêu rõ tối đa `4 giờ`.
2. **Đặt mới ở các phòng còn lại — Phòng Sen, Phòng Trúc (tối đa 2 giờ)**:
   - Đặt mới ở **Phòng Sen** và **Phòng Trúc** khung giờ `09:00-11:00` (2 giờ = 120 phút) thì thành công (HTTP `201`, lưu lịch).
   - Đặt mới ở **Phòng Sen** và **Phòng Trúc** khung giờ `09:00-11:01` (2 giờ 1 phút = 121 phút) thì bị từ chối (HTTP `400`), không lưu lịch, hiện thông báo lỗi tiếng Việt nêu rõ tối đa `2 giờ`.
3. **Mốc tối thiểu 15 phút (cả đặt mới và đổi giờ ở mọi phòng)**:
   - Đặt mới khung giờ `09:00-09:15` (15 phút) ở bất kỳ phòng nào thì thành công (HTTP `201`).
   - Đặt mới khung giờ `09:00-09:14` (14 phút) ở bất kỳ phòng nào thì bị từ chối (HTTP `400`), không lưu lịch, hiện thông báo lỗi tiếng Việt nêu rõ tối thiểu `15 phút`.
   - Đổi giờ một lịch bất kỳ thành `09:00-09:15` (15 phút) thì thành công (HTTP `200`).
   - Đổi giờ một lịch bất kỳ thành `09:00-09:14` (14 phút) thì bị từ chối (HTTP `400`), giữ nguyên lịch cũ, hiện thông báo lỗi tiếng Việt ngay trên thẻ nêu rõ tối thiểu `15 phút`.
4. **Đổi giờ ở Phòng Mai (tối đa 4 giờ)**:
   - Đổi giờ một lịch ở **Phòng Mai** thành `08:00-12:00` (4 giờ = 240 phút) thì thành công (HTTP `200`, lịch cũ được đánh dấu hủy, lịch mới lưu `08:00-12:00`).
   - Đổi giờ một lịch ở **Phòng Mai** thành `08:00-12:01` (4 giờ 1 phút = 241 phút) thì bị từ chối (HTTP `400`), lịch cũ giữ nguyên, hiện thông báo lỗi tiếng Việt ngay trên thẻ nêu rõ tối đa `4 giờ`.
5. **Đổi giờ ở Phòng Sen và Phòng Trúc (tối đa 2 giờ)**:
   - Đổi giờ một lịch ở **Phòng Sen** (hoặc **Phòng Trúc**) thành `09:00-11:00` (2 giờ = 120 phút) thì thành công (HTTP `200`, lịch cũ được đánh dấu hủy, lịch mới lưu `09:00-11:00`).
   - Đổi giờ một lịch ở **Phòng Sen** (hoặc **Phòng Trúc**) thành `08:00-12:00` (4 giờ) hoặc `09:00-11:01` (2 giờ 1 phút = 121 phút) thì bị từ chối (HTTP `400`), lịch cũ giữ nguyên, hiện thông báo lỗi tiếng Việt ngay trên thẻ nêu rõ tối đa `2 giờ`.
6. **Giữ nguyên lịch dài đã có từ trước và hành vi khi đổi giờ lịch đó**:
   - Với một lịch dài vượt giới hạn đã tồn tại từ trước (ví dụ lịch `08:00-12:00` dài 4 giờ ở **Phòng Sen**):
     - Lịch vẫn còn nguyên vẹn (không bị xóa, hủy hay cắt ngắn), vẫn hiển thị trên **Lịch của tôi** với khung giờ `08:00–12:00`.
     - Đặt mới hoặc đổi giờ lịch khác ở **Phòng Sen** cùng ngày vào khung giờ giao với `08:00-12:00` vẫn bị từ chối trùng giờ (HTTP `409`).
     - Khi bấm **Đổi giờ** trên chính lịch 4 giờ đó của **Phòng Sen**: đổi thành `09:00-11:00` (2 giờ) thì thành công (HTTP `200`); đổi thành `08:00-11:00` (3 giờ) hoặc `09:00-11:01` (2 giờ 1 phút) thì bị từ chối (HTTP `400`), hiện thông báo lỗi tiếng Việt ngay trên thẻ và giữ nguyên lịch `08:00-12:00` cũ.
