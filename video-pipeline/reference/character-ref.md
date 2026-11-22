# NHÂN VẬT — khoá theo ảnh tham chiếu

Ảnh tham chiếu không phải "cảm hứng". Nó là **hợp đồng**: bảng màu, tỉ lệ, và 2–3 hình khối làm nên
khuôn mặt. Nếu một cảnh khiến nhân vật trông khác ảnh, cảnh đó sai — không phải ảnh sai.

Trong pipeline, hợp đồng đó được viết **một lần** bằng `CharSpec`/Body Lock (`character.tsx`, xem thêm
`reference/continuity.md`), rồi mọi cảnh chỉ `import` lại. **Nhưng** hai rig không cùng số đo và không
nghe cùng một tập field `Look` (§5), nên hợp đồng phải khoá `renderer` ngay từ bước 2. Đổi rig giữa chừng
không phải "đổi một dòng" mà là đổi hình học của nhân vật.

---

## 1. Quy trình 5 bước

```
1 ĐỌC ẢNH        lấy 5–7 màu + tỉ lệ + 3 chi tiết nhận dạng
2 VIẾT SPEC      src/engine/character.tsx → CHARACTERS.<id> + khoá renderer: 'rig' | 'flat'
3 VẼ 4 GÓC NHÌN  <CharacterSheet spec={...} refImage={...} />
4 SO VỚI ẢNH     mắt · tóc · áo · quần · tỉ lệ  → khớp mới đi tiếp
5 DỰNG SHOT      mọi shot dùng ĐÚNG renderer đã khoá; tay/đạo cụ từ handAnchors
```

Bước 4 là cổng chặn: **chưa khớp ảnh thì chưa dựng cảnh.** So ở 4 góc nhìn, vì mặt trước có thể
giống mà mặt nghiêng lại sai (mắt dẹt, tóc không có khối sau, cổ quá dài).

---

## 2. Đọc ảnh — bảng màu và tỉ lệ

Ví dụ đọc từ hai frame tham chiếu (hành lang + cabin tàu đêm):

| Vùng | Hex | Ghi chú |
|---|---|---|
| da | `#DFAE83` | sáng, ấm; bóng `#C68F63` |
| tóc | `#3A2520` | nâu gần đen, không đen tuyền |
| áo thun | `#C8702B` | cam cháy; shade `#A8581F` |
| quần bò | `#33414F` | xanh xám, tối hơn áo |
| giày | `#DDD2B8` | kem, gần như trắng |
| tường hành lang | `#204043` | teal tối; cửa `#2A4A4C` |
| cabin đêm | `#0B1226` | xanh navy; HUD `#C9CDD6` |

Tỉ lệ (đo trên ảnh, không đoán):

- đầu ≈ **1/3** chiều cao toàn thân (nhân vật hoạt hình dọc);
- mắt = **1/4** bề rộng mặt, tròng đen lớn, luôn có 1 điểm sáng;
- vai rộng ≈ **1,3** bề rộng đầu; tay dài tới ngang hông;
- tóc phủ trán tới **sát lông mày**, không cao hơn.

Ba chi tiết nhận dạng (chọn đúng 3, đừng chọn 10): **mắt tròn + tóc rối + áo cam**.
Mất một trong ba là mất nhân vật.

---

## 3. Viết spec

```ts
// src/engine/character.tsx
export const CHARACTERS = {
  nam: {
    id: 'nam',
    name: 'NAM',
    renderer: 'rig',       // bắt buộc — khoá cho toàn phim, không đổi giữa cảnh
    note: '17 tuổi · tóc rối · mắt tròn · áo thun cam · quần bò',
    look: {
      skin: '#DFAE83', skinShade: '#C68F63', hand: '#DFAE83', arm: '#DFAE83',
      jacket: '#C8702B', jacketShade: '#A8581F', accent: '#A8581F',
      limb: '#33414F', leg: '#33414F',
      line: '#2A1C1A', shoe: '#DDD2B8', face: '#2B1D1B', hair: '#3A2520',
      extra: 'messy',        // kiểu tóc
      armLen: 1.15,          // chỉ còn đối chiếu tay cầm vô lăng (hand3d)
      // face/hair/extra do face.tsx đọc; eyes/sleeve/brow là field lịch sử
    },
    palette: [
      { hex: '#DFAE83', use: 'da' },
      { hex: '#3A2520', use: 'tóc' },
      { hex: '#C8702B', use: 'áo thun' },
      { hex: '#33414F', use: 'quần bò' },
      { hex: '#DDD2B8', use: 'giày' },
    ],
    ref: 'ref-nhan-vat/ref/ref-01.png',
  },
} satisfies Record<string, CharSpec>;
```

`Look` là hợp đồng màu + hình. Bảng dưới là nơi cần tin (nguồn sự thật: `src/engine/look.ts` → `LOOK_SUPPORT` / `unsupportedLookFields(look, renderer)`).

| Khoá | Giá trị | Tác dụng |
|---|---|---|
| `skin`, `skinShade`, `hair`, `line` | hex | da/tóc/viền — `body.tsx` + `face.tsx` |
| `jacket`, `jacketShade` | hex | áo — `body.tsx` |
| `hand` | hex | màu tay — `handSpecFor(look)` |
| `extra` | `'messy' \| 'slick' \| …` | kiểu tóc (26 kiểu trong `face.tsx`) |
| `glassesStyle` | `'shade' \| 'clear'` | gọng kính |
| `armLen`, `armW`, `headR`, `longFace`, `browStraight`, `eyes`, `sleeve`, `brow`, `noHandR` | — | field lịch sử, renderer v2 bỏ qua |

Gõ field không được hỗ trợ → field bị bỏ qua mà không báo lỗi ảnh; chạy `python video.py contract <slug>`
trước `review` để bắt sớm.

---

## 4. Bảng nhân vật — frame để duyệt

```tsx
// S1 của episode
<CharacterSheet spec={CHARACTERS.nam} t={t} refImage={CHARACTERS.nam.ref} />
```

Sheet vẽ 4 góc nhìn (mặt trước · 3/4 · nghiêng · cận mặt), in bảng màu kèm hex, tỉ lệ đo từ rig,
và **ảnh tham chiếu ngay cạnh** kèm 4 dòng đối chiếu. Đây là frame duyệt: nếu nhìn sheet mà phải
hỏi "nhân vật này là ai?", spec chưa xong.

Ảnh gốc để trong `public/<slug>/ref/`. `refCrop` cắt đúng vùng nhân vật:

```tsx
<CharacterSheet spec={NAM} refImage={NAM.ref} refCrop={[50, 20, 360, 470]} />
```

---

## 5. Một renderer, một `Pose`

`BodyHero` là renderer duy nhất: thân v2 (`body.tsx`), mặt v2 (`face.tsx`) và tay v2 (`hand3d.tsx`).
Mọi nhân vật nhận cùng một `Pose`; khác nhau ở `look` (palette) + `shape/age/expr/hairStyle` của mặt.
`renderer` vẫn là field bắt buộc trong spec và phải khoá cho **toàn bộ phim** — một nhân vật không được đổi renderer giữa các cảnh.

Số đo nằm ở **một nguồn**: `src/engine/metrics.ts` (`BODY_METRICS`, `jointsFor`, `handAnchors`, `toWorld`, `handL`/`handR`, `HEAD`, `turnWidth`, `limbSpread`, `FLAT_*` để đối chiếu). `rig.tsx` và `body.tsx` import lại, không tự định nghĩa hằng số nữa. Field được hỗ trợ nằm ở `src/engine/look.ts`. Chạy `python video.py contract <slug>` trước review để bắt metrics định nghĩa lại / field không được hỗ trợ / tay gõ hex cứng.
Chi tiết hợp đồng cơ thể: `reference/continuity.md`.

---

## 5B. Bàn tay, bàn chân và đạo cụ

```ts
// KHUYẾN NGHỊ / CONTRACT — chưa export sẵn
type HandSpec = {
  style: 'mitten' | 'five' | 'stump' | 'glove';   // một kiểu cho toàn phim
  color: 'look.hand' | 'look.skinShade' | 'look.jacket';  // token, KHÔNG hex
  grip?: 'wheel' | 'cup' | 'phone' | 'handle';
};

type PropAnchor = {
  prop: 'wheel' | 'cup' | 'phone' | 'handle';
  hand: 'L' | 'R' | 'both';
  at: 'handL' | 'handR';        // từ handAnchors(pose, metrics, armLen)
  offset?: { x: number; y: number; rotate?: number; scale?: number };
};
```

- Màu tay lấy từ `look.hand` / `look.skinShade` / `look.jacket`. **Cấm gõ hex** trong `WheelHand`,
  `GripHand`, `PovArm` và trong `shots.tsx`.
- Vô lăng, ly, điện thoại, tay nắm cửa đặt **từ `handAnchors`**, không viết `x=760 y=1308 s=1.6`
  trong shot — đổi pose là đạo cụ bay chỗ. Mẫu đúng: `DriverAtWheel` (`engine/taxi.tsx`).
- Bàn chân/bóng đổ lấy `FLAT_LEG_LEN` hoặc `BODY_METRICS`, không gõ `y` riêng cho từng cảnh.
- Bài toán hay gặp: tay ngoài xe khác tay trong xe. Muốn khác thì đổi **có chủ đích** ở `HandSpec`
  trong một cảnh được ghi rõ (ví dụ nhân vật cởi găng), không phải để rig tự đổi ngầm.

---

## 6. Checklist "phải trông như ảnh"

- [ ] Mắt: cùng kiểu (tròn/chấm), cùng tỉ lệ, cùng màu tròng, có điểm sáng.
- [ ] Tóc: cùng khối, cùng đường chân tóc, cùng độ dài 2 bên mai.
- [ ] Áo: đúng màu, đúng cổ, đúng tay áo (ngắn/dài), đúng độ dài thân.
- [ ] Quần/giày: đúng màu, đúng dáng.
- [ ] Tỉ lệ: đầu ≈ 1/3, vai/tay đúng, không cao lên hay lùn đi giữa cảnh.
- [ ] Phụ kiện: kính, thẻ tên, đồng hồ — có thì có ở mọi cảnh, không thì không cảnh nào.
- [ ] Cùng một `spec` **và cùng `renderer`** cho mọi shot (grep `look={LOOK}`), không có màu/tọa độ viết tay trong shot.
- [ ] Tay và đạo cụ qua các cảnh giống nhau (xem §5B và `reference/continuity.md` G3).

---

## 6B. Ánh sáng

`BodyHero` giữ prop `light` để shot cũ không phải sửa, nhưng prop này là **no-op**: renderer v2 tự vẽ mặt/tóc bằng gradient riêng. Ánh sáng của cảnh do `SceneLock` và set (overlay, LightPool, rim filter) quyết định — không gõ gradient thủ công vào shot.

| Cảnh | Cách làm |
|---|---|
| Hành lang / cabin / boong | set vẽ light pool + overlay; nhân vật dùng `rimId` nếu cần viền |
| Bảng nhân vật | nền studio trung tính, không rim |

Nguyên tắc: **một hướng cho cả cảnh**, rim mỏng hơn bóng, terminator mềm, tóc bắt sáng mảnh hơn da, không nhân đôi bóng, bóng đổ dưới chân vẫn là ellipse mờ ở đáy.

## 7. Prompt ảnh tham chiếu (image-to-image)

Khi cần tạo ảnh mới (plate, storyboard) từ ảnh nhân vật, đưa ảnh vào làm **reference**, không tả lại
bằng lời:

```
Use the attached image as the character reference. Keep the exact same character:
same face shape, same eye size and spacing, same hairstyle, same orange tee, same denim jeans,
same cream shoes, same body proportions. Change only the pose and the background.
Scene: <bối cảnh>. Camera: <cỡ cảnh>. Light: <nguồn sáng>.
Flat vector illustration, soft cel shading, no outlines, vertical 9:16.
NEGATIVE: redesign, different hairstyle, different clothes, 3D render, photorealistic,
extra fingers, text, watermark, logo, different eye colour.
Seed: 4711 (giữ nguyên cho cả bộ)
```

Luật: **mỗi lần đổi seed là một lần đổi mặt.** Ghi seed vào `note` của spec.

---

## 8. Lỗi thường gặp

| Triệu chứng | Nguyên nhân | Sửa |
|---|---|---|
| Mỗi cảnh một sắc áo | màu viết tay trong shot | đưa hết vào `look` |
| Mắt to nhỏ khác nhau | đổi `scale` nhưng giữ `headR` | `headR` là của spec, không sửa theo cảnh |
| Tóc dài ra ở cảnh nghiêng | chỉ vẽ tóc ở mặt trước | kiểm tra góc nghiêng trên sheet |
| Nhân vật "AI" hoá 3D | render ảnh thật thay vì vẽ | dùng `BodyHero`, ảnh chỉ để tham chiếu |
| Cổ dài/ngắn khác nhau | sửa `HEAD` trong rig | chỉnh `body`/`stature` trong spec |
| Tay mitten ngoài xe / tay 5 ngón trong xe | mỗi shot vẽ tay riêng, không có `HandSpec` | một `HandSpec` trong Body Lock; cấm hex; so G3 continuity strip |
| Shot lẫn renderer cũ | copy shot từ episode khác | chỉ dùng `BodyHero`; `contract` + so G0/G4 |

---

## 9. Bản quyền

Ảnh tham chiếu của kênh khác dùng để **học ngôn ngữ thị giác** (tỉ lệ, cách tô, cách đặt caption),
không sao chép nhân vật. Đặt tên, lai lịch và bộ màu riêng; giữ lại cách vẽ, không giữ lại identity.
Ảnh tham chiếu để trong `public/<slug>/ref/` chỉ phục vụ đối chiếu nội bộ — xoá trước khi phát hành
nếu không có quyền.
