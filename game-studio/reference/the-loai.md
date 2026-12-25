# Chọn khung theo thể loại

| Muốn làm | Chép từ | Sửa chỗ nào | Cần tự viết thêm |
|---|---|---|---|
| Trượt ván, xe đạp, mô tô, xe trượt tuyết | `games/do-deo` | `SEGS`, `K`, `POSE` trong `rider.js` | vật cưỡi mới |
| Chạy bộ, nhảy rào, chạy trốn | `games/chay-bien` | `K`, `LIMIT` (giờ tối đa), thuyền thúng trong `beach.js` | dáng nhảy, bò; kẻ đuổi theo |
| Lái xe tự do | `games/_starter` + `props.js` | thay diều bằng xe, `P.y = field.h(x,z)` | bám đường 4 bánh, va chạm nhà |
| Bay lượn, chim, thảm, tàu lượn | `games/_starter` | `K`, đèn trời thành mục tiêu khác | |
| Thuyền | `games/_starter` | khoá `P.y` theo mặt nước | sóng nhấp nhô, vệt nước |
| Leo trèo, đi bộ | `games/_starter` + `rig.js` | camera quay quanh người | leo vách, thanh sức |
| Tí hon trong vườn | `games/_starter` | cỏ `height` 6–10, vật nhà khổng lồ | đồ vật trong nhà |

## Ba câu phải trả lời trước khi viết

- **Làm gì mỗi giây?** Đổ Đèo: giữ nghiêng đủ qua cua.
- **Đánh đổi gì?** Cúi thì nhanh nhưng khó cua. Trượt ngang thì cua gắt nhưng mất tốc.
- **Vì sao chơi lại?** Kỷ lục, đối thủ có tên, hệ số nhân điểm mất khi ngã.

## Đối thủ và bot dùng chung một hàm

`drive()` trong Đổ Đèo vừa lái Bảo vừa lái bot kiểm tra, chỉ khác tham số `grip` và `tuckTurn`.
Đối thủ mạnh lên khi bị bỏ xa, thả lỏng khi dẫn xa, và hết nhường ở 300 m cuối, để cuộc đua luôn sát nút. Nó cũng phải biết tránh người đang nằm trên đường.

## Giao thông kịch bản hoá

Xe không sinh ngẫu nhiên lúc chạy. Tạo sẵn danh sách `{trig, type, x, v0}` từ `rng(seed)` lúc nạp, bật khi người chơi tới gần.
Nhờ vậy cùng seed là cùng ván: dò lỗi được, bot so sánh được, không rò bộ nhớ.
