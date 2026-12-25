# QA: lỗi đã gặp và cách chữa

## `check` (hình học, không cần Blender)
| Cảnh báo | Nguyên nhân | Cách chữa |
|---|---|---|
| cự ly ngoài 0.95-2.0 | hai người quá sát hoặc quá xa lúc ra đòn | thêm `step`, sửa `dist`, sửa `x` ban đầu |
| hai thân chồng nhau / đi xuyên qua nhau | dồn nhiều đòn tiến | xen `step` lùi, dùng `land:"back"` |
| chân lết | đòn nối quá sát, chân chưa kịp nhấc | giãn `at` thêm 0.1-0.2 s |
| chân trụ hụt | hông đi xa hơn chân | giảm cự ly |
| nhanh bất thường | hai đòn của cùng một người chồng thời gian | cách nhau ít nhất đà + 0.35 s |
| lún sàn | tư thế quá thấp | sửa hàm trong `moves.py` |

## Mắt nhìn (contact sheet)
- Lưng che mất đòn: sai `lead`, xem bảng cuối `moves.md`.
- Một người mất đầu ở mép khung: để `fit` = 1 hoặc tăng `dist`.
- Hai người chồng lên nhau trong khung: `az` đi quá -125 hoặc quá -58.
- Bàn chân chìm trong áo: tăng bán kính trong `target_point` (`director.py`).

## Kỹ thuật
- Lần render đầu trên máy mới mất thêm khoảng một phút để biên dịch shader. `stills` chạy một tiến trình cho lý do đó.
- `render` chia khung xen kẽ cho 3 tiến trình. GPU dưới 6 GB thì dùng `--workers 2`. Đứt giữa chừng: `--resume`
  (chỉ khi chưa sửa gì).
- Sửa `cast.json`, `build_cast.py`, `toon.py` hay `faces.py` thì phải chạy lại `fight.py cast <slug>`.
- Blender 5 bỏ `action.fcurves`: dùng `action.fcurve_ensure_for_datablock`.
- Không tính tư thế bằng IK của Blender: `motion.py` giải sẵn rồi nướng thành keyframe, nên chạy lại luôn ra y hệt.
- Kênh góc yaw phải liên tục qua nhiều vòng xoay (`Fighter.turn`), nếu không người sẽ xoay ngược trở lại sau đòn xoay.
