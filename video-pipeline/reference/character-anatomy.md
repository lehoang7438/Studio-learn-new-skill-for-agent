# GIẢI PHẪU VẼ BẰNG CODE — tay, vai, cổ, tóc

Ghi lại từ phiên tinh chỉnh T06 (`chuyen-xe`, frame 1900 / 1780; frame 1500 làm đối chứng
không-T06). Đây là **bài học đã trả giá bằng nhiều vòng render**, không phải gợi ý chung.
Mỗi mục có: triệu chứng → nguyên nhân trong code → công thức đúng → số đo đã duyệt.

Đọc xong doc này thì **không cần dạy lại từng dòng**: sửa theo đúng công thức, rồi chạy cổng QA
ở cuối. Nguồn sự thật về số đo vẫn là code; doc này là bản đồ để tìm và không đi lại đường cũ.

---

## 0. Năm luật vàng

1. **Một bộ phận = một khối liền.** Không chồng 2 path fill cho cùng một cánh tay / cổ / tóc.
   Mọi đường cắt ngang khớp (khuỷu, vai) là do 2 path chồng nhau tạo ra.
2. **Fill và viền là một đường.** Nếu dùng `shCurve` / `skinPath` cho `fill`, phải dùng **chính biến đó**
   cho `stroke`. Không viết lại path ở nét viền (dễ lệch endpoint → chấm đen rời).
3. **Không clip tóc vào `headPath`.** Clip biến khối tóc thành "mũ bơi" sát sọ và tạo viền tối lơ lửng.
4. **Đỏ là hàng bị cô lập.** `bloodRed` chỉ được phép ở vết cắt trán + vết rách tay trái khung (tay phải
   của Hùng). Mọi màu đỏ khác là lỗi, kể cả vệt 2px.
5. **Không-T06 phải y hệt.** Mọi thay đổi nằm sau cờ `faceDread` / `cleanCollar` / `quietNeck`.
   Frame 1500 phải **0 pixel đổi** so với bản trước.

---

## 1. Cánh tay — `src/engine/taxi.tsx` → `armSilhouette()`

### Bệnh đã gặp
| Triệu chứng | Nguyên nhân |
|---|---|
| Khuỷu teo nhọn thành góc `<` | Đường bao lấy `b ± nb*rb` với `nb` đã chuẩn hoá độ dài 1. Khi tay gập ~35–40°, `dot(n1, nb) ≈ 0.17–0.25` → độ dày chỉ còn 20–30% `rb`. Phải bù hệ số miter `1/dot`. |
| Đường đen cắt ngang khuỷu | Vẽ 2 path (bắp tay + cẳng tay) chồng nhau, mỗi path có stroke riêng. |
| Cẳng tay tóp thẳng | Dùng tuyến tính `wristR` thay vì `rMid` phình nhẹ ở giữa khuỷu→cổ tay. |
| Bắp tay gầy | `upperR` quá nhỏ so với thân áo 266px + nắm tay ~56px. |

### Công thức đúng
- `u1=unitP(a,b), u2=unitP(b,c)`, `n1=perpP(u1), n2=perpP(u2)`, `turn = u1×u2`.
- Nhánh `straight` khi `|u1-u2| < 0.05`: hai `Q` + hai cung `A` ở đầu, không cần miter.
- `miterRaw = u1 - u2` → `miterDir` chuẩn hoá; `outerSign = turn <= 0 ? 1 : -1`.
- `dot = max(0.42, (n1·outerSign)·miterDir)`; `innerDist = min(rb/dot, d1*0.42, d2*0.42)`;
  `pIn = b - miterDir*innerDist` — chặn không cho mép trong lẹm sâu vào cẳng tay.
- Mặt ngoài khuỷu: cung `A rb rb 0 0 0` đi từ `b+n1*rb` tới `b+n2*rb` (đổi dấu cho nhánh còn lại).
  Cổ tay cũng bo bằng `A rc rc 0 0 0`.
- `bulge` (mặc định 1) nhân vào **chỉ** `r12*1.02` ở mặt bắp tay — đi qua param, không sửa hard-code
  ở bản gọi khác.

### Số đo T06 (đã duyệt)
```
upperR = 8.2*scale   elbowR = 7.4*scale   foreR = 6.8*scale   wristR = 5.4*scale
armInk = max(1.5, q(scale*1.6))            bulge = 1.42
armStart = lerp(shoulder, elbow, 0.25)     // da bắt đầu TRONG ống tay áo
skinPath = armSilhouette(armStart, elbow, grip, upperR, elbowR, wristR, foreR, bulge)
wristW = 10.8*scale                        // KHỚP với fistFill ±10 ở hand3d
```
`armStart` ở 25% là mấu chốt: nếu đẩy về 0 là lòi tam giác da lên đỉnh vai; nếu kéo quá muộn là hở
khe hở giữa tay áo và da.

---

## 2. Vai — `taxi.tsx` → `DriverArm(cleanCollar)`

### Bệnh đã gặp
- `outfitInner` (body.tsx) nhô cao hơn đường cong `shCtrl → shOuter` của tay áo → lòi mấu góc thân áo
  + nét viền kép cắt ngang vai.
- Tay áo cũ nối bằng `Q` đơn điệu → vai phẳng, không có cơ.

### Công thức đúng
```
outerSign = neck && shoulder.x < neck.x ? 1 : -1
shJoin    = { x: shoulder.x + (shoulder.x < neck.x ? -1.4 : 1.4)*scale,
              y: shoulder.y - 1.2*scale }                  // khít mép vai body.tsx (b.sh)
uArm      = unitP(shoulder, elbow);  nArm = perpP(uArm)
hemCenter = lerp(shoulder, elbow, 0.46)
shArmStart= lerp(shoulder, elbow, 0.16) + nArm*outerSign*upperR*1.08
topInner  = neck ? lerp(shoulder, neck, 0.42) : shoulder

delt  = outerSign*upperR*0.17        // cơ delta: ~4.7px ở scale 3.4
shC1  = shJoin + outDir*upperR*0.50 + nArm*delt
shC2  = shArmStart - uArm*upperR*0.36 + nArm*delt*1.15
shCurve = `C ${shC1} ${shC2} ${shArmStart}`
```
- **Hai đầu cố định** (`shJoin`, `shArmStart`) nên đổi `delt` không bao giờ hở mấu.
- Dùng `shCurve` cho **cả** `sleeveFill` lẫn nét viền; viền bắt đầu tại `shJoin`, **không** vẽ đoạn
  `topInner → shJoin` (đó chính là nét cắt ngang vai).
- `outDir = neck ? unitP(neck, shJoin) : {x: outerSign, y: 0.3}`.

---

## 3. Vô lăng & khớp khuỷu — `taxi.tsx` → `DriverAtWheel`

```
wheelCy = waist.y + (faceDread ? shoulderHalf*0.18 : 10)   // hạ tâm để tay đủ dài
elbowOf(faceDread) = { x: s.x + side*shoulderHalf*0.56,
                       y: gp.y + shoulderHalf*0.24 }        // nới góc gập, bớt gắt
gripAngle = clamp(prop, 12, 30)
```
`gl` (x âm, **bên trái khung**) là tay phải của Hùng → giữ vết rách đỏ. `gr` không có đỏ.
`quietBackLeft` chỉ áp cho `gr`.

---

## 4. Nắm tay — `src/engine/hand3d.tsx` → `wheelWrapHandBody()`

- Một **cục nắm tay liền**, không ngón/tay rời:
  `M -7.5 9 C … -10 -11 … 0 -19 … 10 -11 … 7.5 9 Z`.
- Viền đen phải chạy **đúng đường bao xuống `y = 9`**, khớp mép cổ tay. Dừng ở `y = 4` để lại
  hai chấm/vệt đen rời ở cổ tay.
- Bóng mờ bên trong (`opacity 0.34`) là được, miễn không cắt ngang khối.
- `k = wristW/15`; đổi `wristW` ở 2 nơi (arm + grip) phải cùng giá trị, nếu không cổ tay lệch.

---

## 5. Cổ — `src/engine/body.tsx`

```
neckLen    = headH * (isChild ? 0.22 : 0.27)   // cũ 0.24 / 0.38 = gần 40% đầu → cổ dài
neckBaseY  = chinY + neckLen*0.45
shoulderY  = chinY + neckLen                    // không đổi totalH / chinY / GROUND_Y
neckDrop   = round 9 | tank 20 | open 24 | default 10
```
`quietNeck`: hai vạch viền dừng tại **`neckBaseY + 3`** (mép cổ áo), không kéo tới `shoulderY + 5`
(đâm vào xương quai xây bên trong áo). Nút cổ áo ôm chân cổ hơn nhờ giảm `neckDrop`.

---

## 6. Tóc nam & chế độ `dread` — `src/engine/face.tsx`

Hai helper module-level dùng chung cho mọi kiểu tóc nam: `maleVolumeMass()` và `maleVolumeRim()`.

```
peak = -ry*1.22        // +22% nửa chiều cao đầu
sx   = max(sideW*1.08, rx*1.14)   // thái dương nở ~+14%
sy   = ry*0.05         // tóc mai xuống ngang giữa tai
dip  = ry*0.04
```
- **Một path đặc** gồm 2–3 lọn chải lệch ở đỉnh (`C` nối tiếp), tóc mai ôm hai bên,
  mái lệch bất đối xứng: bên trái cao `~-ry*0.58` để **lộ vết cắt đỏ** tại
  `cutX = -eyeCX*0.52, cutY = eyeY - 42`.
- `maleVolumeRim` là **highlight duy nhất**, sát mép ngoài cùng; `opacity 0.28` (dread,
  `rimCyan #A9D8F5`) hoặc `0.30` (`short`/`messy`, `hairLite`). **Không vẽ vòng cung bên trong**
  (cái "băng mũ bơi" màu sáng/gray).
- Chế độ `dread && !female && view !== 'profile'`:
  - **bỏ** `hairBackSVG` (nếu không, lớp sọ cũ lòi lệch ở góc trên-phải);
  - **bỏ** `hairFrontSVG` (nếu không, mái `short` chồng lên khối dread);
  - vẽ riêng khối `maleVolumeMass` + `maleVolumeRim`, **không clip** vào `headPath`;
  - `offX = threequarter ? rx*0.10 : 0`.
- `short`/`messy` dùng `menCrown()` với cùng 2 helper; không tạo sợi tóc rời.

---

## 7. Máu — cô lập màu đỏ

`bloodRed = '#B3261E'` là **một màu duy nhất** cho toàn phim (`face.tsx`). Chỉ 2 vùng được phép:
vết cắt trán của Hùng + vết rách ở `gl`. Frame 1900 đạt: `trán 208px`, `tay 442px`.
Mọi pixel đỏ khác → fail cổng QA (xem §8).

---

## 8. Cổng QA bằng pixel — `scripts/qa-pixels.py`

Luôn render 3 still trước khi báo "xong":

```powershell
node scripts/frame.mjs chuyen-xe 1900 --out=out/chuyen-xe/qa/T06-vNext.png
node scripts/frame.mjs chuyen-xe 1780 --out=out/chuyen-xe/qa/T06-vNext-a.png
node scripts/frame.mjs chuyen-xe 1500 --out=out/chuyen-xe/qa/other-vNext-check.png
python scripts/qa-pixels.py gate out/chuyen-xe/qa/T06-vPrev.png out/chuyen-xe/qa/T06-vNext.png `
  --other out/chuyen-xe/qa/other-vPrev-check.png out/chuyen-xe/qa/other-vNext-check.png
```

Cổng `gate` kiểm tra 4 thứ, in `PASS`/`FAIL`, exit code 1 nếu fail:
1. **diff** vùng thay đổi (thông tin — phải nằm đúng chỗ đang sửa);
2. **red**: chỉ 2 bucket `(300,900)` + `(500,200)`, tối đa 10px lạc (`--stray`);
3. **skin** trong dải vai `--skin-box 200,540,900,660`: **0 px** (`--max-skin 0`);
4. **isolation**: 2 ảnh frame 1500 phải **0/2073600 px đổi**.

Lệnh lẻ: `diff A B [--box x0,y0,x1,y1]`, `red A... [--expect x,y ...]`,
`skin A... --box x0,y0,x1,y1`. `npm run qa:pixels -- --help` cũng được.

Một lệnh cho toàn bộ (typecheck + 3 render + gate):
```powershell
powershell -ExecutionPolicy Bypass -File scripts/qa-t06.ps1 -Prev v15 -Next v16
```

> Luôn chạy `npm run typecheck` **trước** render. Nó hay văng lỗi ngoài (`only-you-can-see-ghosts/shots.tsx`
> mất `basePose` import hoặc `GHOST_LOOK.shoe`) do file ngoài phạm vi bị sửa trong lúc làm việc —
> khôi phục đúng field/import đó, không "sửa" engine để né lỗi.

---

## 9. Checklist áp dụng cho một shot kiểu T06 khác

- [ ] Truyền cờ `faceDread / faceAge="adult" / tornTone / quietBackLeft / wheelFromBody / gripAngle={30}
      / thumbsInward / handS={CABIN_HAND_SCALE}` ở call site.
- [ ] Da tay bắt đầu trong ống tay áo; không có tam giác da ở đỉnh vai (0 px ở dải vai).
- [ ] Khuỷu bo tròn, không có nét cắt ngang; cổ tay không chấm đen rời.
- [ ] Vai có độ phồng nhẹ (`delt ~0.17*upperR`) nhưng vẫn khít thân áo.
- [ ] Cổ ngắn giải phẫu; viền cổ dừng ở mép cổ áo.
- [ ] Tóc một khối đặc, không vòng cung bên trong, không mũ bơi; vết cắt trán lộ rõ.
- [ ] Chạy `qa-pixels.py gate` với đối chứng không-target; `GATE PASS` mới báo xong.

---

## 10. Bẫy hay gặp (đã gặp thật)

| Bẫy | Cách xử |
|---|---|
| Render song song có warning webpack `ENOENT .pack_ -> .pack` | Vô hại, bỏ qua. |
| `screenshotTask` fail ngay sau khi sửa file | Chạy lại lần hai. |
| Đổi `menCrown` ảnh hưởng mọi nhân vật `hairStyle='short'` | Chạy đối chứng frame không-T06; phải 0 px đổi. |
| Sửa `neckLen` làm trôi `totalH` | Không: chỉ đổi `neckLen`, giữ công thức `shoulderY/chinY/GROUND_Y`. |
| Highlight "cho đẹp" thêm vòng cung trong tóc | Đó chính là lỗi "mũ bơi"; cấm. |
