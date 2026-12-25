# Bài học (lỗi đã gặp thật khi train skill này)

Ghi theo mẫu: hiện tượng → nguyên nhân → cách sửa. Thêm vào cuối mỗi khi gặp lỗi mới.

| # | Hiện tượng | Nguyên nhân | Đã sửa ở |
|---|---|---|---|
| 1 | Gấu áo răng cưa | áo và quần chung một lưới, ranh màu gãy theo ô lưới | `sdf.js`: mỗi lớp một vỏ riêng |
| 2 | Khựng 25 ms dù trung vị 6 ms | shader và hình nạp lên GPU ngay lúc hiện ra | `stage.warm()` vẽ mọi thứ một lần lúc tải |
| 3 | Số đo nhảy 5 ↔ 14 ms giữa các lần | Blender đang dùng 98% GPU ở nền. Đã đoán sai 2 lần (GPU nguội, chụp ảnh) trước khi đo | `check` tự đo tải GPU nền |
| 4 | 638 lệnh vẽ | cây chia cụm quá nhỏ (130 m) | cụm 260 m, còn 383 |
| 5 | Mở game mất 6,4 giây | tính khoảng cách tới đường cho từng ô; nặn lại người thứ hai; biên dịch shader lần lượt | `softGrid`, `recolor`, bỏ qua khối rỗng, `compileAsync`: còn khoảng 2,6–3,6 giây |
| 6 | Đối thủ nhòe như ma | nhòe chuyển động coi mọi vật là đứng yên | `noMotionBlur()` |
| 7 | Đối thủ chắn hết camera | lọt vào giữa camera và nhân vật | `ditherFade()` theo khoảng cách |
| 8 | Ván như lơ lửng | nắng thấp nên bóng rơi xa bánh xe | bóng tiếp xúc dưới ván |
| 9 | Hai tay giơ ngược lên trời | đích tay quá gần vai, khuỷu gập | dời đích tay, đổi hướng khuỷu theo dáng |
| 10 | Chữ tiêu đề mờ trong ảnh chụp | chụp giữa lúc CSS chuyển cảnh | chế độ `?test` tắt transition |
| 11 | Đảo đá có vách cắt thẳng đứng ở đỉnh | độ cao tính theo góc, không theo vị trí sau khi co | `karst()` |
| 12 | Cảnh báo X3595 | `texture2D` trong vòng lặp có rẽ nhánh | dùng `textureLod` |
| 13 | Bot thắng nhưng phím có thể hỏng | bot đi tắt qua `Input` | G6 bấm phím và chạm thật |
| 14 | Chế độ test tốt, chế độ thật chưa ai thử | test bỏ qua vòng lặp thời gian thật | G8 |
| 15 | Bot thắng 8/8 nhưng người giả lập thua 8/8, ngã tới 25 lần | bot lái cần analog, phản xạ tức thì; người chỉ có bấm và nhả | G9, `advance(…, 'human')` |
| 16 | Vừa đứng dậy đã ngã lại ngay | được dựng dậy đúng làn chiếc xe vừa đâm | chọn làn trống 45 m, mỗi xe chỉ làm ngã mỗi người một lần |
| 17 | Chơi lại ra kết quả khác | chướng ngại dùng chung bộ số ngẫu nhiên với cây cỏ, mà số cây đổi theo mức đồ hoạ | chướng ngại có `rng` riêng |
| 18 | Mở game chậm gấp đôi sau khi vẽ lại người | hàm nhiễu viết trong GLSL làm trình biên dịch Windows chạy lâu | texture nhiễu 3D, màu thành uniform: từ 6,4 còn 3,8 giây |
| 19 | Cảnh báo X4000 | hàm GLSL có nhiều `return` sớm | một điểm ra duy nhất |
| 20 | Dây giày biến mất | vòng lặp dò mặt giày chạm rồi vẫn chìm tiếp | chạm là dừng |
| 21 | Gấu áo, cổ áo lởm chởm | đỉnh lưới nằm lệch mặt thật vài mm | kéo mỗi đỉnh về mặt bằng một bước Newton |
| 22 | Ngã: cắm đầu, chân lơ lửng, ngón tay xuyên đường | khung khoá ghi sẵn chiều cao, cổ tay không gập | `fall.js`: điểm thấp nhất tự chạm đất, thêm khớp cổ tay |
| 23 | Trượt ngang rồi ngã vẫn được cộng điểm | cộng điểm khi hết trượt mà không hỏi vì sao hết | ngã thì xoá quãng trượt |
| 24 | G8 lúc đạt lúc trượt dù game không đổi | đo thời gian thật trong khi năm trang khác giành GPU | cho G8 chạy một mình rồi siết ngưỡng từ 40 lên 150 khung, không hạ ngưỡng cho qua |
| 25 | Mặt soi gần thì đẹp, vào game lại trợn mắt | chỉ soi ở cự ly chụp chân dung, không soi ở cỡ pixel lúc chơi | `sheet.mjs xa`; shader đổi theo cỡ pixel |
| 26 | Dòng chữ kết quả đè lên băng rôn đích | bảng chữ và khung cảnh cuối được làm riêng, không ai xem chung | mở ảnh `over` trong contact-sheet, dời bảng sang chỗ trống |
