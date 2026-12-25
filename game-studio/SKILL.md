---
name: browser-game-3d
description: Làm game 3D chạy thẳng trên trình duyệt từ một câu mô tả (đua, trượt ván, lái xe, bay lượn, khám phá đảo...), có nhân vật người biết chạy, ngã, trượt ván, mọi hình ảnh và âm thanh sinh bằng code, đóng gói thành một file HTML nhấp đúp là chơi, kèm bot tự chơi trong Chrome headless để kiểm tra trước khi giao. Dùng khi người dùng muốn "làm game", "game 3D", "game trên web", "game giống video Claude Opus 5.6", "make a browser game", "three.js game", "skateboard / running / driving / flying game", "vẽ người 3D bằng code", "dáng chạy", muốn sửa hay nâng cấp một game trong thư mục games/, hoặc cần kiểm tra xem một game three.js có chạy mượt và thắng được không.
---

# Game 3D trên trình duyệt

Từ một ý tưởng thành game chơi được, đẹp, và **đã được chơi thử từ đầu đến cuối** trước khi giao.
Engine three.js nhỏ + CLI + bot. Không ảnh, không model, không file âm thanh tải ngoài.

## Bắt đầu nhanh

```powershell
npm install                                   # lần đầu (three + esbuild)
node game.mjs new ten-game --title "Tên Game" # tạo từ games/_starter, chạy được ngay
node game.mjs dev ten-game                    # http://localhost:5173, sửa file rồi F5
node game.mjs shot ten-game 3,12,40           # bot chơi rồi chụp ở các giây đó -> out/ten-game/
node game.mjs film ten-game "bot 20, right 1.5*"  # chuỗi khung hình của đoạn có dấu *, để soi chuyển động
node game.mjs check ten-game                  # 9 cổng kiểm tra + ảnh tổng hợp
node game.mjs build ten-game                  # play/ten-game.html, 1 file, nhấp đúp là chơi
```

Cần Node 22 trở lên và Chrome hoặc Edge đã cài sẵn (`CHROME=<đường dẫn>` nếu ở chỗ lạ).

## Quy trình

1. **Chốt một câu**: người chơi làm gì, thua vì sao, thắng khi nào. Ví dụ Đổ Đèo: "Đổ dốc nhanh hơn Bảo mà không đâm xe".
   Chưa trả lời được cả ba thì chưa viết code.
2. **Chọn khung** theo thể loại: xem [reference/the-loai.md](reference/the-loai.md).
   Chạy theo đường thì chép `games/do-deo`. Người chạy bộ thì chép `games/chay-bien`. Đi tự do thì `new` từ `_starter`.
3. **Luật chơi + bot trước, đẹp sau.** Viết `step()` và `bot()` với hình thô, chạy `check` tới khi G3 PASS.
4. **Dựng thế giới**: `setAtmosphere()` đầu tiên, rồi địa hình, nước, cỏ, cây, đồ vật.
   Công thức hình ảnh ở [reference/hinh-anh.md](reference/hinh-anh.md). Có nhân vật người thì đọc [reference/nguoi.md](reference/nguoi.md) trước.
5. **Cảm giác lái**: gom mọi hằng số vào một object `K` ở đầu file, chỉnh theo [reference/cam-giac.md](reference/cam-giac.md).
6. **Vòng lặp soi ảnh**: `shot` → mở ảnh ra xem → ghi 3 lỗi xấu nhất → sửa → `shot` lại. Tối thiểu 3 vòng. Cái gì chuyển động thì soi bằng `film`, ảnh tĩnh không thấy giật.
7. **Chỉnh độ khó bằng người chơi giả lập** (`'human'`), không bằng bot: xem [reference/cam-giac.md](reference/cam-giac.md).
8. **`check` phải PASS hết**, rồi mở `contact-sheet.jpg` xem bằng mắt. Cổng tự động không biết đẹp xấu.
9. **Ghi bài học** vào [reference/bai-hoc.md](reference/bai-hoc.md) nếu gặp lỗi mới. Skill khôn lên nhờ bước này.

## Hợp đồng của một game

`main.js` gọi `boot({ actions, axes, stage, create })`. `create()` trả về:

| Hàm | Việc | Luật |
|---|---|---|
| `step(dt, inp)` | luật chơi, vật lý | tất định: cấm `Math.random`, `Date`, đọc DOM. Dùng `rng(seed)` |
| `frame(dt, inp)` | camera, tạo dáng, HUD, âm thanh | không đổi luật chơi |
| `bot()` | trả về đúng dạng phím bấm của người | chỉ nhìn thứ người chơi nhìn thấy, không dịch chuyển |
| `state()` | `{ phase: 'title'\|'play'\|'over', won, ...số liệu }` | số liệu phải hữu hạn |
| `start()` `reset()` | bắt đầu, về màn hình đầu | reset đủ mọi biến, không tạo thêm mesh |

Trong `index.html`: phần tử HUD nào cũng có `data-hud="ten"` để G6 đo được. Nút bắt đầu có class `go`.

## 9 cổng kiểm tra

| Cổng | Bắt lỗi gì |
|---|---|
| G1 BOOT | không khởi động, lỗi shader |
| G2 ẢNH | màn hình đen, cháy trắng, phẳng lì |
| G3 CHƠI | bot không thắng nổi, để yên cũng thắng, bấm loạn ra NaN |
| G4 LẶP | chơi lại ra kết quả khác, rò bộ nhớ sau mỗi ván |
| G5 MƯỢT | p95 thời gian khung, số lệnh vẽ. `CHUA RO` = GPU đang bận vì chương trình khác, đo lại sau |
| G6 HUD | chữ tràn, đè nhau, quá nhỏ ở máy tính / điện thoại ngang / dọc; phím và cảm ứng thật không ăn |
| G7 SẠCH | lỗi hoặc cảnh báo console |
| G8 THẬT | vòng lặp thời gian thật (không phải chế độ test) không chạy |
| G9 NGƯỜI | bot thắng nhưng tay người (chỉ bấm và nhả, trễ 0,2 giây) thì không về nổi đích hoặc ngã liên tục |

Ngân sách của từng game nằm trong `game.json` (`budget`, `shots`, `maxSeconds`, `maxFalls`, `keys`). Không nới ngân sách để cho PASS.
Chi tiết và cách thêm cổng: [reference/kiem-tra.md](reference/kiem-tra.md).

## Bản đồ engine

| File | Có gì |
|---|---|
| `atmosphere.js` | một hàm màu trời dùng chung cho vòm trời, sương, phản chiếu nước; nắng + bóng đổ; ánh sáng môi trường |
| `heightfield.js` | địa hình từ hàm `(x,z) -> [cao, mật độ cỏ]`; vật liệu đất/đá/cát tự trộn theo độ dốc |
| `ocean.js` `grass.js` | biển có bọt mép bờ; cỏ một lệnh vẽ, chỉ sống quanh camera |
| `flora.js` | cây tán, bụi, dừa, đá tảng, đảo đá vôi, `scatter()` rải theo cụm |
| `sdf.js` | nặn hình hữu cơ bằng code: khối trơn → lưới, mỗi lớp quần áo một vỏ |
| `body.js` `bodypaint.js` `rig.js` | người: bảng số đo giải phẫu; da, mắt, vải vẽ bằng shader; xương + IK, tạo dáng bằng số |
| `gait.js` | `Runner`: đi bộ, chạy, nước rút không trượt chân, biết thở, chớp mắt, đổ mồ hôi |
| `track.js` | đường chạy theo đoạn `[dài, góc rẽ, dốc]`, toạ độ `(s dọc, x ngang)` |
| `props.js` | ô tô, xe tải, xe khách, xe máy, trâu, khối ghép có màu |
| `stage.js` | HDR, nhòe chuyển động, bloom, tone map, tự hạ độ phân giải khi máy yếu |
| `game.js` `input.js` `audio.js` | vòng lặp + móc kiểm tra; phím/cảm ứng/tay cầm; âm thanh tổng hợp |

## Luật cứng

- Gọi `setAtmosphere()` **trước** khi tạo bất kỳ vật liệu nào (nó vá shader sương của three).
- Vật chạy cùng camera thì gọi `noMotionBlur(mat)`, không thì nó nhòe như bóng ma.
- Bối cảnh, nhân vật, tên gọi là của mình. Học **kỹ thuật** từ video, không chép game, nhân vật hay thương hiệu của người khác.
- Chữ trong game: tiếng Việt có dấu, ngắn, nói thẳng việc cần làm.
- Báo trung thực: cổng nào chưa PASS hoặc phần nào chưa thử (ví dụ nghe âm thanh, chơi trên điện thoại thật) thì nói ra.
