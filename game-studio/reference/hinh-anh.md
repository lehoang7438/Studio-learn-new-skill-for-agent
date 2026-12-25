# Công thức hình ảnh

Thứ tự hiệu quả trên công sức: **ánh sáng → sương → mật độ → chuyển động → chi tiết**. Đừng làm ngược.

1. **Nắng thấp, ngược, lệch một bên.** `elevation` 12–18°, `azimuth` lệch 30–40° so với hướng chạy. Mặt đường loé sáng, cỏ rực rìa, bóng dài về phía camera.
2. **Một hàm màu trời cho tất cả.** `atmoHaze(dir)` cấp cho vòm trời, sương và phản chiếu nước, nên chân trời không lộ vết nối.
3. **Ba lớp chiều sâu**: gần (cọc, cỏ, xe lướt qua), giữa (sườn đồi, cây), xa (đảo, núi mờ trong sương). Thiếu một lớp là phẳng.
4. **Cỏ hai lớp**: lớp gần nhỏ và dày (`span` ~46 m), lớp xa to và thưa (`span` ~170 m).
5. **Đường nhựa**: vết nứt, vệt bánh nhẵn hơn, vạch sơn mòn. Mặt đường chiếm nửa khung hình, đáng đầu tư nhất.
6. **Nhòe chuyển động theo camera**, trừ nhân vật và vật chạy cùng. Đây là thứ tạo cảm giác tốc độ mạnh nhất.
7. **Bóng tiếp xúc**: một vệt tối mềm ngay dưới chân/bánh. Thiếu nó mọi thứ như đang lơ lửng.
8. **FOV nở theo tốc độ** (60 → 80), camera thấp dần khi cúi, nghiêng nhẹ theo cua.

## Nặn nhân vật

Có trang riêng: [nguoi.md](nguoi.md). Tóm tắt:

- Mỗi thứ mặc lên người là một **lớp** riêng: da, áo, quần, giày, găng, mũ. Ranh giới do GPU cắt nên sắc nét.
- Hình in trên áo vẽ bằng shader theo toạ độ dáng nghỉ, không dùng màu đỉnh.
- Dáng trên ván là 15 con số: hông, xoay hông, xoay ngực, hai bàn tay. Chân do IK tự lo. Trộn các dáng theo trọng số.
- Tay với quá 0,59 m sẽ duỗi thẳng; quá gần vai thì khuỷu gập ngược. Kiểm tra khoảng cách vai–tay trước khi đổ lỗi cho IK.

## Bối cảnh cho sẵn

Đèo ven biển Việt Nam: cọc tiêu trắng đỏ, cột km đầu đỏ, cột điện bê tông, xe máy hai bên lề, trâu gặm cỏ, đảo đá vôi. Đi bên phải.
