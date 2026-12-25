---
name: blender-fight-short
description: Làm video ngắn dọc (Shorts/TikTok/Reels, 1080x1920, 8-15 giây) cảnh đối kháng võ thuật 3D kiểu anime toon bằng Blender - hai võ sĩ mặc võ phục, sàn đài, một cú máy liền, đòn đá nhanh, slow-motion ở khoảnh khắc trúng đòn, camera rung và chớp sáng, tiếng gió và tiếng đòn tự tổng hợp. Dùng khi người dùng muốn "video đánh võ như Storm【Blender】của AsaToshi", "taekwondo animation", "video đối kháng 3D", "fight animation short", hoặc muốn thêm tập mới cho loạt này.
---

# Blender Fight Short: kịch bản đòn thế -> video đối kháng 3D

Mọi thứ sinh từ code: nhân vật, động tác, camera, âm thanh. Không cần mocap, không cần vẽ keyframe tay,
không dùng file tải về. Một tập = 2 file JSON trong `episodes/<slug>/`:

- `fight.json`: ai ra đòn gì, lúc nào, slow-motion ở đâu, camera đi thế nào.
- `cast.json`: dáng người, tóc, mắt, da, màu đai.

![Bốn khoảnh khắc trong tập mẫu Phản Đòn](docs/preview/phan-don.jpg)

Hai tập mẫu để chép: `phan-don` (người bên phải phản đòn rồi thắng, 10.3 s) và `don-ket` (người bên trái thắng, 8.8 s).
Trên RTX 3060 Laptop 6 GB: xem thử 15 giây, render bản đầy đủ khoảng 2 phút.

## Khi nào KHÔNG dùng
- Video kể chuyện có lời thoại: dùng `video-pipeline/`.
- Hoạt hình 2D trong thế giới 3D: dùng skill `cartoon-3d-short`.

## Cần có
Blender >= 5.0, add-on **MPFB 2** (trong Blender: Preferences > Get Extensions > tìm MPFB), ffmpeg trong PATH,
Python có `numpy pillow`. Kiểm tra bằng `python fight.py doctor`. Blender nằm chỗ lạ thì đặt biến `BLENDER`.

## Quy trình (đi đúng thứ tự, mỗi cổng phải đạt mới qua bước sau)

| # | Lệnh | Cổng |
|---|---|---|
| 1 | `python fight.py new <slug>` | có thư mục tập |
| 2 | sửa `fight.json` theo **công thức nhịp** bên dưới | đọc lên thấy có câu chuyện: dò - ép - phản - kết |
| 3 | `python fight.py check <slug>` (vài giây) | không còn `CẢNH BÁO`, `lệch đích` < 5 cm |
| 4 | `python fight.py stills <slug> --every 0.33` rồi **MỞ `out/<slug>/sheet.jpg` ra xem** | mọi ô đọc được hành động, không ai bị cắt đầu, không xuyên người |
| 5 | `python fight.py stills <slug> --at <các lúc trúng đòn> --scale 0.6 --cols 3 --width 640`, xem kỹ | chân chạm đúng mặt da/áo, thấy mặt ít nhất một người |
| 6 | `python fight.py all <slug>` (render + tiếng + ghép + soi) | dòng cuối `REVIEW PASS` |
| 7 | xem `out/<slug>/review.jpg` và nghe MP4 | tiếng đòn rơi đúng khung trúng |

Chưa xem ảnh thì chưa được nói là xong: `check` chỉ bắt lỗi hình học, không biết bố cục đẹp hay xấu.

## Công thức nhịp (đo từ video mẫu, xem `reference/style.md`)
Tổng 9-11 giây, một cú máy liền, không cắt cảnh, không chữ.

1. **0-1 s** đã đang đánh ngay: một đòn dò hụt. Không mở bằng cảnh đứng nhìn nhau.
2. **1-3 s** bên tấn công ép tới, hai đòn hụt, đối thủ ngả người / hụp.
3. **~3 s PHẢN ĐÒN** vào bụng -> chớp sáng, rung máy, slow-motion 1.4-1.8 s, camera áp sát và lượn quanh.
4. **~5 s** về tốc độ thật, bên trúng đòn lảo đảo lùi.
5. **6-7 s** đòn nhảy xoay, bị đỡ hoặc trúng nhẹ, slow-motion rất ngắn (0.3-0.4 s).
6. **7-8 s ĐÒN KẾT** vào đầu -> slow-motion 1-1.2 s.
7. **8.5 s-hết** đổ xuống sàn, người thắng giơ tay, chân người thua còn trong khung.

Quy tắc: tối đa 3 slow-motion; mỗi cái phải bắt đầu ĐÚNG `at` của đòn trúng; giữa hai cái có ít nhất 1 s tốc độ thật.

## fight.json
Hai trục thời gian, đừng lẫn:
- `moves[].at`, `slowmo[].at`, `end` tính bằng **giây hành động** (chưa kéo giãn).
- `camera[].t`, `slowmo[].len` tính bằng **giây video**. `check` in cả hai để đối chiếu.

`moves[].at` là **khoảnh khắc chạm**, đà lấy trước đó 0.3-0.64 s. Đòn và phản ứng của nạn nhân đặt cùng `at`,
đòn viết trước. Danh sách đòn, tham số, cự ly: `reference/moves.md`.

```json
{"at": 3.44, "who": "B", "move": "back_kick", "height": "mid", "hit": true, "power": 1.0},
{"at": 3.44, "who": "A", "move": "gut_hit", "push": 0.95}
```

Camera là quỹ đạo quanh hai người: `az` -90 là nhìn ngang chuẩn, đi về -120 là vòng ra sau lưng A, về -60 là vòng
ra sau lưng B; `height`, `dist`, `fov`, `roll`, `follow` (0 = bám A, 1 = bám B), `lift` (cao độ điểm nhìn),
`fit` (1 = tự lùi máy cho đủ hai người, 0 = để người ra khỏi khung). Khoá chưa ghi thì giữ giá trị trước.

## Luật cứng
- Giữ `az` trong khoảng -125..-58. Ngoài khoảng đó hai người che nhau, hoặc máy quay đâm vào dây đài.
- Đòn trúng phải **mở ngực về máy quay**. Bảng chọn chân trước ở `reference/moves.md`.
- Không chép nguyên bài đòn, nhân vật, tên, hay tiếng của video tham chiếu. Chỉ học nhịp, ánh sáng, cách quay.
- Ảnh chụp từ video người khác chỉ để xem, không commit.
- Bạo lực ở mức thể thao: không máu, không đánh người đã nằm.

## Thêm năng lực
- Đòn mới: thêm hàm `@move` trong `kit/moves.py`, chép khung của đòn gần giống nhất. Nếu là đòn tấn công thì thêm tên
  vào `ATTACK` và thời gian lấy đà vào `pre` trong `kit/director.py`.
- Kiểu tóc mới: nhánh `style` trong `hair_mesh` (`kit/blender/build_cast.py`), rồi chạy lại `fight.py cast`.
- Đổi sàn, đèn, dây: chép `kit/stage.json` vào `episodes/<slug>/stage.json` rồi sửa.
- Lỗi đã gặp và cách chữa: `reference/qa.md`. Gặp lỗi mới thì ghi thêm vào đó.
