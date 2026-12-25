# Học gì từ video "Claude Opus 5.6 – 18 More Crazy Things People Are Building"

Nguồn: <https://www.youtube.com/watch?v=aa6wJacGy48> (Code With Sahand, 24/12/2026, 8:35). Video là bản tổng hợp demo,
**không phải hướng dẫn**: không có prompt hay mã nguồn. Bảng dưới tách rõ điều video nói và điều skill này tự suy ra.
Tên tác giả lấy theo thứ tự link trong mô tả video.

| Lúc | Demo | Video nói | Skill này rút ra (suy luận) |
|---|---|---|---|
| 0:00 | Trượt ván đổ dốc, @Adidotdev | chơi trên trình duyệt, đua với một người, né xe | camera thấp bám lưng, nắng ngược, HUD 4 góc, đối thủ có tên → `games/do-deo` |
| 0:19 | Bóng chày nhìn từ quả bóng, @boxobuilds | dừng lại xem một khoảnh khắc từ mọi góc | `step()` tất định thì tua lại được từ mọi camera |
| 0:37 | Thị trấn sách gấp, @PixiJS | khoảng 1 giờ là chạy | một ý tưởng hình ảnh mạnh đáng giá hơn nhiều tính năng |
| 0:55 | Game kiểu thế giới mở, @Leo_Elory | 1 prompt, tự chạy 5 giờ, chạy trên trình duyệt | tự chạy lâu được **chỉ khi có vòng tự kiểm tra** → `check` |
| 1:59 | Cao 2,5 cm, @j_h_h_3 | cỏ làm chậm game; chỉ nạp cỏ khi đến gần | `grass.js`: cỏ cuộn quanh camera, một lệnh vẽ |
| 2:29 | Sóng thần, @oddjolt | 2 ngày; thấy to khi so với nhà và xe | luôn đặt vật quen thuộc cạnh thứ muốn khoe là to |
| 3:01 | Thế giới tí hon, @That1AiGuy | dựng khối → màu → chi tiết; làm mờ rìa để trông nhỏ | thứ tự làm việc; mờ rìa là hậu kỳ rẻ tiền |
| 3:32 | Rượt đuổi, @mattworkman | xe mang camera bám xe kia (Unreal) | camera là một "nhân vật" có quán tính riêng |
| 4:01 | Giọt nước, @nemorexyz | code tính ánh sáng bẻ cong | nước và kính đáng viết shader riêng |
| 4:19 | Cua leo núi, @0xdgw | lỗi dáng đi thành nhân vật chính; thêm 4 giờ; 3 đường lên; cạn sức | lỗi thú vị thì giữ; một nguồn lực cạn dần tạo lựa chọn |
| 6:10 | Đạp xe địa hình, @Ananth7e | gần 300.000 vật dọc đường, ngón tay bóp phanh (Unreal) | mật độ ven đường + chi tiết nhỏ ở nhân vật tạo cảm giác thật |
| 7:07 | Thảm bay, @premwomp | 2 prompt, 1,5 giờ; bay tới được thứ nhìn thấy ở xa | thứ ở chân trời phải tới được → `games/_starter` |

## Năm điểm chung của các game trong video

1. Hiểu trong 3 giây: nhìn một khung là biết mình đang làm gì.
2. Camera sát nhân vật, chân trời xa, luôn có vật lướt qua gần.
3. Một thế giới dày đặc thay vì nhiều màn chơi mỏng.
4. HUD gần như trống: tốc độ, thời gian, điểm.
5. Phần lớn chạy trên trình duyệt, gửi link là chơi.
