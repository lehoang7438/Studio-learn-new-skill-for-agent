# Phong cách: số đo từ video mẫu

Mẫu: "Storm【Blender】", kênh AsaToshi_2nd, 10.0 s, dọc 9:16, 30 khung/s. Đo bằng cách xem trên YouTube và đọc màu,
độ vang ngay trong trình duyệt. Không lưu video hay ảnh của họ vào repo.

## Nhịp
| Thời điểm | Chuyện gì | Tốc độ |
|---|---|---|
| 0.3 / 1.6 s | hai đòn dò | thật |
| 2.2-2.7 s | đá liên tiếp, đối thủ né | thật |
| 2.85 s | phản đòn vào bụng, tiếng to nhất cả video (-4 dB) | -> slow ~1.9 s |
| 4.8-6.4 s | tách ra, áp lại, xoay người | thật |
| 6.55 s | đòn xoay trúng | -> slow ~1.0 s, tiếng trầm 100-190 Hz |
| 7.6 s | đòn kết vào đầu, khung hình loá sáng 1-2 khung, máy giật vào gần | slow ~0.6 s |
| 8.5-9 s | ngã ngửa | thật |
| 9-10 s | người thắng giơ tay, thấy chân người thua | thật |

Slow-motion gần như đứng hình (khoảng 5 % tốc độ), nhưng **camera vẫn lượn** nên không thấy đơ.

## Hình
| Thứ | Mẫu | Trong skill |
|---|---|---|
| Tường | xám phẳng `#5c5c5c`, tối dần xuống `#4a4a4a` | `wall`, `wall_low` |
| Vải trắng | `#f6f6f6`, bóng xanh đen, mép cứng | `CLOTH_*` trong `toon.py` |
| Thảm | xanh `#373aa6` (xa) tới `#5154dc` (gần), vệt loá nhẹ | `floor_*` |
| Bóng đổ | gần đen `#0a0909`, mép cứng | `floor_shadow`, `sun_soft` |
| Da | sáng `#fce7cb`, bóng cam nâu | `cast.json > skin` |
| Viền mực | không có | không có |

- Một nguồn nắng duy nhất, chếch trước-trái. Hai bậc màu, không chuyển mềm.
- Nhoè chuyển động thật ở tay chân nhanh; tự hết khi vào slow-motion.
- Máy thấp ngang hông (0.5-0.9 m), nghiêng tới 8 độ, nhân vật chiếm 1/3 khung lúc rộng và 3/4 khung lúc trúng đòn.
- Bốn dây đài phía sau là thước đo chuyển động của camera, đừng bỏ.

## Tiếng
Không nhạc, không lời. Nền -36 dB; tiếng gió trước mỗi đòn (kể cả đòn hụt); tiếng đòn = trầm + đập + nổ cao rất ngắn;
slow-motion có tiếng trầm và nhịp tim; bước chân nhỏ; tiếng ngã nặng.
