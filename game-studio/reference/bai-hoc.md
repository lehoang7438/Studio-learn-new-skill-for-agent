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
