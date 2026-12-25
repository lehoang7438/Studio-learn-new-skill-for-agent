# Kiểm tra bằng bot

`tools/check.mjs` mở Chrome headless qua DevTools Protocol (không cần Playwright) và lái game qua `window.__game`.

| Lệnh trong trang | Việc |
|---|---|
| `__game.advance(giây, ai)` | tua mô phỏng. `ai`: `'bot'`, `'idle'`, `'mash'`, `'human'` (ý bot, tay người), `'vung'` (người mới), `'keys'` (phím thật), `'right+slide'` (giữ các phím đó) hoặc `{steer: 1}` |
| `__game.draw()` | vẽ 2 khung liên tiếp để ảnh có nhòe chuyển động |
| `__game.bench(n)` | đo n khung có chờ GPU xong |
| `__game.state()` `mem()` `fps()` | số liệu |

Tham số URL: `?test` dừng vòng lặp thật, `?bot` để bot chơi, `?q=high|mid|low`, `?seed=2`.

## Soi từng phần

| Lệnh | Cho xem gì |
|---|---|
| `node game.mjs film <game> "bot 20, right+slide 1.5*"` | chuỗi khung hình của đoạn có dấu `*`. Ảnh tĩnh không thấy được chuyển động giật |
| `node tools/sheet.mjs than mat can bieucam chay tay toc chan giay co mung` | nhân vật chụp nhiều góc trong phòng chụp trung tính → `out/nhan-vat/` |
| `node tools/sheet.mjs xa` | khuôn mặt ở **đúng cỡ pixel lúc chơi**, phóng to từng ô vuông |
| `node tools/pose.mjs chay-bien 90 1.5,4.6,7.8` | một chu kỳ chạy ở vài tốc độ |
| `node tools/gait-test.mjs` | đo bước chạy bằng số, không cần trình duyệt |
| `node games/do-deo/fall-test.mjs` | đo cú ngã bằng số |
| `node games/chay-bien/pace-test.mjs` | thử bốn cách dùng sức: cách khéo phải thắng, ba cách vụng phải thua |

## Đọc số cho đúng

- **G5 đo trước khi mở trang khác**, sau khi GPU đã nóng máy khoảng 2 giây. Đo lúc nguội cho số gấp đôi.
- **`CHUA RO`**: GPU đang bận trên 20% vì chương trình khác. Không phải game chậm, cũng chưa phải game mượt. Đo lại khi máy rảnh.
- Trung vị tốt mà p95 xấu nghĩa là **khựng**, thường do shader hoặc hình được nạp lần đầu lúc đang chơi → `stage.warm()`.
- Các phần độc lập chạy song song ở `q=low`. Luật chơi không phụ thuộc đồ hoạ nên kết quả vẫn đúng.
- **G8 đo đồng hồ thật nên chạy một mình, sau cùng**: cần 150 khung trong 5 giây. Chạy chung với năm trang khác thì game tốt vẫn trượt.
- **G9** chỉ FAIL khi tay người giả lập không về đích hoặc ngã quá `maxFalls` lần (mặc định 4, sửa trong `game.json`). Thua đối thủ vẫn PASS: thua được mới là game.

## Cổng tự động không thấy được

Dáng tay kỳ quặc, chữ đè nhân vật, vật chắn camera, màu chói. Vì vậy **luôn mở contact-sheet.jpg**.
Âm thanh cũng chưa có cổng nào: phải tự nghe.

## Thêm cổng mới

Sau khi thêm, hãy cố ý làm hỏng một bản sao của game để chắc cổng đó FAIL. Cổng chưa từng báo lỗi thì chưa đáng tin.
