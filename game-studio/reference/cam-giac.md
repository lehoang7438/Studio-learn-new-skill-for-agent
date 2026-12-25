# Cảm giác điều khiển

- Mọi hằng số nằm trong một object `K` ở đầu `main.js`. Chỉnh cảm giác là chỉnh `K`, không phải viết lại vật lý.
- Phím không tác động thẳng: `st = damp(st, phím, 9, dt)`. 6 thì ì, 9 vừa, 15 giật.
- `damp()` cho mọi làm mượt. `lerp(a, b, 0.1)` mỗi khung sẽ khác nhau ở máy 60 và 144 Hz.
- Trợ lái ngầm: Đổ Đèo tự ôm 34% độ cong (`assist`). Bỏ tay vẫn văng ra ngoài, nhưng người mới chơi được ngay.
- Giới hạn bám = gia tốc ngang tối đa. Vào cua quá nhanh thì trôi ra ngoài, tự người chơi hiểu cần hãm.
- Ngã phải nhanh: 1,9 giây, dậy với tốc độ sẵn có và 2,2 giây miễn va chạm.
- Thưởng cho liều lĩnh: lướt sát xe được điểm, hệ số nhân tới x5, ngã là mất.
- Đếm ngược 2,4 giây rồi thả với tốc độ có sẵn, không bắt đẩy từ 0.

## Mốc số của Đổ Đèo

| Đại lượng | Giá trị |
|---|---|
| Tốc độ khi cúi | 85–98 km/h |
| Một ván | khoảng 85 giây |
| Xe | mỗi 52–92 m |
| Bot thắng Bảo | 0,4 giây |
