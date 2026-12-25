# Cảm giác điều khiển

- Mọi hằng số nằm trong một object `K` ở đầu `main.js`. Chỉnh cảm giác là chỉnh `K`, không phải viết lại vật lý.
- Phím không tác động thẳng: `st = damp(st, phím, nhanh, dt)`. Lúc **bấm** thì chậm (6), lúc **nhả** thì nhanh (14): người chơi lấy mức nghiêng vừa phải bằng cách nhấp phím.
- `damp()` cho mọi làm mượt. `lerp(a, b, 0.1)` mỗi khung sẽ khác nhau ở máy 60 và 144 Hz.
- Trợ lái ngầm: Đổ Đèo tự ôm 55% độ cong (`assist`) và tự thẳng lại khi buông phím (`align`). Bỏ tay vẫn văng ra ngoài, nhưng người mới chơi được ngay.
- Giới hạn bám = gia tốc ngang tối đa. Vào cua quá nhanh thì trôi ra ngoài, tự người chơi hiểu cần hãm.
- Ngã phải nhanh: 2,2 giây, dậy là được đạp lấy đà ngay và 2,2 giây miễn va chạm. Một lần lỡ tay chỉ mất vài giây, không mất cả cuộc đua.
- Thưởng cho liều lĩnh: lướt sát xe được điểm, hệ số nhân tới x5, ngã là mất.
- Đếm ngược 2,4 giây rồi thả với tốc độ có sẵn, không bắt đẩy từ 0.

## Mốc số của Đổ Đèo

| Đại lượng | Giá trị |
|---|---|
| Tốc độ khi cúi | 85–98 km/h |
| Một ván | khoảng 85 giây |
| Xe | mỗi 52–92 m |
| Bot thắng Bảo | 2–4 giây, không ngã |
| Người chơi giả lập | thắng 5/8 đường đua, sát nút 0,3–2,3 giây, ngã 0–2 lần |

## Chỉnh độ khó bằng số, không bằng cảm tính

Bot thắng chưa nói lên gì với người. `advance(giây, 'human')` lấy ý định của bot nhưng đưa qua tay người: chỉ bấm và nhả, trễ 0,2 giây, mỗi 0,1 giây mới đổi ý. `'vung'` là người mới, chỉ biết giữ hẳn hoặc buông hẳn.
Quét vài bộ `K` trên 8 `seed`, đọc ba số: có về đích không, ngã mấy lần, hơn kém mấy giây. Mục tiêu: bot thắng hết, `human` thắng khoảng một nửa.

`'human'` chỉ thử **đôi tay**, quyết định vẫn mượn của bot. Game nào thắng thua nhờ quyết định thì phải thử thêm vài kiểu chơi. Chạy Biển, 3 đường khác nhau (`node games/chay-bien/pace-test.mjs`):

| Cách dùng sức | Kết quả |
|---|---|
| Bứt ngắn, nghỉ ngắn | thắng, dư khoảng 2 giây |
| Giữ bứt tốc suốt | hết giờ khi còn 0–2 m |
| Bứt tới cạn, nghỉ tới đầy | hết giờ khi còn 6–12 m |
| Không bao giờ bứt | hết giờ khi còn khoảng 70 m |

Thua sát nút như dòng hai là tốt: người chơi muốn thử lại ngay.

Đối thủ có tên (Bảo) mạnh lên khi bị bỏ xa và thả lỏng khi dẫn xa, 300 m cuối thì hết nhường. Nhờ vậy ván nào cũng sát nút.
