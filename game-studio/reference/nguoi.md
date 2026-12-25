# Vẽ người và chuyển động

Đọc trang này trước khi sửa `body.js`, `bodypaint.js`, `rig.js`, `gait.js`.

## Dùng ngay

```js
import { buildHuman } from '#engine/rig.js';       // người + xương, tự tạo dáng
import { Runner } from '#engine/gait.js';          // người biết đi, chạy, thở, chớp mắt
const r = new Runner({ skin: '#c0906f', shirt: '#e8e4da', shorts: true, bib: ['26', 'CHẠY BIỂN'] });
scene.add(r.root); r.update(dt, tocDo, { turn, tired, cheer, rest });
```

Tuỳ chọn hay dùng: `shorts`, `sleeves` (0..1), `helmet`, `gloves`, `print`, `bib`, `accent`, `hand` (`'fist'` khi chạy, `'open'` khi cần xoè tay), `hairSeed`, `detail` (giảm khi có nhiều người).
Người thứ hai cùng kiểu đồ dùng chung lưới và chung shader, chỉ khác màu, nên gần như miễn phí lúc tải.

## Thứ tự làm, đừng nhảy cóc

1. **Bảng số đo giải phẫu** (đầu `body.js`): cao 1,77 m = 7,8 đầu; mắt ở đúng giữa đầu; chân tóc, mày, chân mũi, cằm cách đều nhau. Dáng sai thì sửa số, không sửa thuật toán.
2. **Khối lớn trước**: hộp sọ, lồng ngực, chậu, bắp chân. Nhìn bóng đen đã ra người chưa rồi mới làm mũi miệng.
3. **Chi tiết nhỏ hơn 4 mm thì vẽ bằng shader**, không nặn: mí mắt, tròng đen, viền môi, lông mày, đường chỉ áo. Vẽ theo toạ độ dáng nghỉ nên không trôi khi người cử động.
4. **Soi trong phòng chụp**, không soi trong game: `node tools/sheet.mjs than mat`. Nắng ngược làm mặt nào cũng đẹp giả. Ảnh mẫu: [mặt](../docs/preview/nguoi-mat.jpg), [thân](../docs/preview/nguoi-than.jpg), [chạy](../docs/preview/nguoi-chay.jpg).
5. Khớp xương → chu kỳ chạy → **chuỗi khung hình** `node game.mjs film`.

## Bẫy khi vẽ mặt

| Trông như | Vì sao | Sửa |
|---|---|---|
| Búp bê, mắt trợn | thấy đủ vòng tròng đen, lòng trắng trắng tinh | mí trên phải che bớt tròng đen; lòng trắng thật chỉ sáng cỡ 60%, tối dần về hai khoé |
| Soi gần thì đẹp, vào game lại trợn mắt, mất lông mày | ở 4 mm mỗi pixel, lòng trắng và đốm sáng chiếm cả con mắt, còn lông mày loãng vào da | xa thì tối lòng trắng, tắt dần đốm sáng, giữ mi trên và lông mày đủ dày. Soi bằng `node tools/sheet.mjs xa` |
| Mắt đục | đốm sáng trong mắt to và mờ | đốm nhỏ, sắc, cùng một phía ở hai mắt |
| Cáu kỉnh | lông mày sát mắt, đầu trong thấp | nâng 2–3 mm, tán nhạt hai đầu |
| Lông mày như dán | mép sắc đều, có đốm bóng | mép tan mềm theo sợi, đuôi mảnh dần, vùng mày không bóng |
| Tóc như sáp, như đội mũ | tóc là một khối trơn, lọn chỉ mọc ở đỉnh | hàng nghìn lọn nhỏ mọc cả hai bên và gáy, cả cụm nghiêng cùng hướng; chân tóc gáy phải tù |
| Da như cháy nắng ở mép tối | ánh đỏ lan quá xa so với xanh | giảm độ lệch giữa ba kênh màu của phần tán xạ |
| Há miệng mà không ra cười | miệng vẫn hẹp, khoé đứng yên, mắt không đổi | cười là miệng rộng thêm 1/4, khoé nhấc lên, mi dưới nâng, rãnh má hiện: `human.tone.y` |
| Miệng rách khi há | kéo lưới môi trên và môi dưới xa nhau | hàm chỉ xoay nhẹ, khoang miệng vẽ bằng shader |
| Vệt đen từ mũi xuống cằm | mặt nạ lỗ mũi không giới hạn chiều sâu | chặn theo cả ba trục |

## Điều khiển nét mặt

`human.face.set(nhắmMắt, háMiệng, nhìnNgang, nhìnDọc)`, `human.tone.x` là gắng sức (đỏ mặt, mồ hôi), `human.tone.y` là nụ cười. Tất cả từ 0 đến 1, riêng hướng nhìn từ −1 đến 1.
`Runner` tự lo chớp mắt, thở và cười khi `cheer`. Xem đủ sáu nét mặt: `node tools/sheet.mjs bieucam` ([ảnh mẫu](../docs/preview/nguoi-net-mat.jpg)).

## Khớp không bị móp

Khuỷu, gối, vai, hông có thêm một **xương nửa góc** (xoay đúng một nửa khớp chính). Thiếu nó, gập 90° là ống tay xẹp như ống hút.
Giơ tay cao thì xương đòn phải nhấc theo (`rig.js` tự làm), nếu không vai lõm xuống.

## Chạy không trượt chân

Trong pha trụ, bàn chân lùi **đúng bằng tốc độ chạy**: `quãng lùi = v × T × phần trụ`. Mọi thứ khác (gối, hông, tay) suy ra từ đó.
Đi bộ: hông cao nhất giữa pha trụ. Chạy: hông thấp nhất giữa pha trụ. Lẫn hai thứ này thì dáng chạy trông như đi nhanh.

`node tools/gait-test.mjs` đo 7 mức tốc độ: chân trượt dưới 3 cm, không lún, gối không gập ngược, không giật.

## Ngã, lộn, nằm

Xem `games/do-deo/fall.js`. Ba ý dùng lại được cho mọi động tác nằm lăn:

- **Không ghi chiều cao vào khung khoá.** Mỗi khung hình tìm điểm thấp nhất của cơ thể rồi đặt nó chạm đất. Hết lún, hết lơ lửng.
- **Ba đoạn khác luật**: bay theo đạn đạo → lăn (điểm thấp nhất chạm đất) → đứng dậy (bàn chân dính một chỗ, hông đi lên trên chúng).
- **Góc lộn phải nội suy liền mạch** qua các khung khoá. Làm mượt từng đoạn thì cứ mỗi khung khoá người lại khựng một nhịp.

Chuyển sang dáng khác thì chụp dáng cũ (`snap`) rồi trộn trong 0,3 giây (`mix`), đừng nhảy thẳng.
`node games/do-deo/fall-test.mjs` kiểm tra: tay đỡ trước đầu, không lún, không lơ lửng, không nhảy khung.

## Shader da, vải: giữ cho nhẹ

- Nhiễu 3D lấy từ **texture 32³** bằng `textureLod`. Viết hàm băm ngay trong GLSL làm Windows mất thêm 2–3 giây biên dịch.
- Màu là **uniform**, không phải hằng số trong mã: mười người mười màu vẫn chung một chương trình.
- Hàm GLSL chỉ có **một điểm ra**. Nhiều `return` sớm sinh cảnh báo X4000 trên Windows, làm hỏng cổng G1 và G7.
