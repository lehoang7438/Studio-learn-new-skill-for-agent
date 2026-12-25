# Kiểm tra bằng bot

`tools/check.mjs` mở Chrome headless qua DevTools Protocol (không cần Playwright) và lái game qua `window.__game`.

| Lệnh trong trang | Việc |
|---|---|
| `__game.advance(giây, ai)` | tua mô phỏng. `ai`: `'bot'`, `'idle'`, `'mash'`, `'keys'` (phím thật) hoặc `{steer: 1}` |
| `__game.draw()` | vẽ 2 khung liên tiếp để ảnh có nhòe chuyển động |
| `__game.bench(n)` | đo n khung có chờ GPU xong |
| `__game.state()` `mem()` `fps()` | số liệu |

Tham số URL: `?test` dừng vòng lặp thật, `?bot` để bot chơi, `?q=high|mid|low`, `?seed=2`.

## Đọc số cho đúng

- **G5 đo trước khi mở trang khác**, sau khi GPU đã nóng máy khoảng 2 giây. Đo lúc nguội cho số gấp đôi.
- **`CHUA RO`**: GPU đang bận trên 20% vì chương trình khác. Không phải game chậm, cũng chưa phải game mượt. Đo lại khi máy rảnh.
- Trung vị tốt mà p95 xấu nghĩa là **khựng**, thường do shader hoặc hình được nạp lần đầu lúc đang chơi → `stage.warm()`.
- Các phần độc lập chạy song song ở `q=low`. Luật chơi không phụ thuộc đồ hoạ nên kết quả vẫn đúng.

## Cổng tự động không thấy được

Dáng tay kỳ quặc, chữ đè nhân vật, vật chắn camera, màu chói. Vì vậy **luôn mở contact-sheet.jpg**.
Âm thanh cũng chưa có cổng nào: phải tự nghe.

## Thêm cổng mới

Sau khi thêm, hãy cố ý làm hỏng một bản sao của game để chắc cổng đó FAIL. Cổng chưa từng báo lỗi thì chưa đáng tin.
