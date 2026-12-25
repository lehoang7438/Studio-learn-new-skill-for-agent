# Thư viện đòn

`who` ở +x hay -x không quan trọng: mọi đòn viết trong hệ của võ sĩ, đối thủ luôn ở phía trước.

## Tấn công
| move | tham số | đà (s) | cự ly đẹp | sau đòn |
|---|---|---|---|---|
| `roundhouse` `leg:"front"` | `height`, `hit` | 0.32 | 1.1-1.9 m | nhún về, giữ thế |
| `roundhouse` `leg:"back"` | `height`, `hit`, `land:"front"/"back"` | 0.40 | 1.1-1.8 m | front: bước qua, đổi chân trước; back: rút về |
| `back_kick` | `height`, `hit` | 0.42 | 1.0-1.5 m | đổi chân trước |
| `spin_hook` | `height`, `hit` | 0.50 | 1.0-1.7 m | xoay đủ vòng, giữ thế |
| `tornado` | `height`, `hit`, `land:"front"/"back"` | 0.64 | 1.2-1.8 m | back: đổi chân trước |

`height`: `low` 0.62, `mid` 1.08, `chest` 1.22, `head` 1.50, hoặc số mét. Đòn `hit:true` được **tự ngắm** vào thân thật
của đối thủ ở đúng lúc `at` nên không cần canh tay; `check` in sai số còn lại.
`power` 0-1: độ mạnh của rung, chớp sáng, tiếng.

## Phòng thủ, phản ứng
| move | dùng với | ghi chú |
|---|---|---|
| `lean_back` | đòn đầu hụt | đặt sớm hơn đòn 0.02 s |
| `duck` | `spin_hook` đầu hụt | đặt sớm hơn 0.04-0.06 s |
| `block` | `tornado`, `roundhouse` đầu | `push` = mét bị đẩy lùi |
| `gut_hit` | `back_kick`, đòn `mid` | `push` 0.6-1.0, rảnh lại sau 1.2 s |
| `head_hit_fall` | đòn kết | nằm luôn; `sweep` -1/1 = hướng đầu bật theo trục y |

## Khác
`step` (`dist` dương là tới, âm là lùi, `dur`), `guard`, `victory` (`turn` độ xoay thêm; 80 là quay mặt về máy quay khi
`facing` 180 và chân trái trước; `arm` "f"/"b").

## Ai hở ngực về máy quay?
Máy quay ở phía -y. `facing` 0 = nhìn sang phải khung hình.

| facing | thế thủ thấy ngực khi | back_kick, spin_hook thấy ngực khi | tornado, đá chân trước thấy ngực khi |
|---|---|---|---|
| 0 | lead L | lead R | lead L |
| 180 | lead R | lead L | lead R |

Chân trước đổi sau `back_kick`, `roundhouse leg:back land:front`, `tornado land:back`. Chuỗi đẹp cho người bên phải:
bắt đầu lead L -> `back_kick` (thấy ngực, đổi R) -> `tornado land:back` (thấy ngực, đổi L) -> `spin_hook` (thấy ngực).
