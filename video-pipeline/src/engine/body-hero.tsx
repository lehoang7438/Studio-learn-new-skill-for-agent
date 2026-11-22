import React from 'react';
import { LOOKS, Look, Pose } from './rig';
import { bodyFromLook, bodyGeometry, figureInner, GROUND_Y, BodyOptions } from './body';
import { faceFromLook, faceGeometry, faceInner, faceViewBox, FaceOptions } from './face';

// -------------------------------------------------------------------------------------------------
// BODY HERO — nhân vật dùng khung xương giải phẫu v2 (design/ai_studio_code.html)
// + mặt v2 (design/ai_studio_code_face.html: 15 shape × 8 tuổi × 12 expr × 5 góc × 26 tóc 2 lớp).
//
// Dùng chung API `Pose`: shot đổi tên component là xong. Khác với rig cũ (hips ở 0,0),
// khung v2 đặt chân trên GROUND_Y; component dịch để HIP trúng pose.x/pose.y rồi áp tilt/spin/yaw/squash.
// body.tsx vẽ thân + cổ (headless), face.tsx vẽ đầu/mặt/tóc chồng lên đúng headCy. Mọi màu lấy từ Look.
// -------------------------------------------------------------------------------------------------

/** Giữ tên cũ để các call site không phải đổi kiểu; BodyHero hiện không dùng directional light. */
export type FlatLight = { x?: number; y?: number; rim?: number; shade?: number; warm?: string };

export type BodyHeroProps = {
  pose: Pose;
  look?: Look;
  shadow?: number;
  rimId?: string | null;
  /** no-op để giữ tương thích với shot cũ. */
  light?: FlatLight;
  hands?: boolean;
  /** false = bỏ tay buông mặc định; scene sẽ tự vẽ tay nối từ vai tới prop. */
  arms?: boolean;
  /** Tuỳ chọn khung xương/trang phục; mặc định lấy từ Look + average/clean. */
  body?: BodyOptions['body'];
  stature?: BodyOptions['stature'];
  outfit?: BodyOptions['outfit'];
  wear?: BodyOptions['wear'];
  sex?: BodyOptions['sex'];
  cloth?: number;
  /** Tuỳ chọn khuôn mặt; mặc định suy từ body/sex/pose.expr. */
  faceShape?: FaceOptions['shape'];
  age?: FaceOptions['age'];
  expr?: FaceOptions['expr'];
  view?: FaceOptions['view'];
  hairStyle?: FaceOptions['hairStyle'];
  glasses?: boolean;
  beard?: boolean;
  /** Tắt mặt v2 (dùng mặt đơn giản của body.tsx) nếu cần so sánh. */
  face?: boolean;
  /** Chế độ mặt kinh dị L1 cho T06 — chỉ shot đó bật, các shot khác giữ nguyên. */
  dread?: boolean;
  /** T06: bỏ vòng viền đen dày ở gốc cổ, chỉ giữ bóng tối mềm dưới cằm. */
  quietNeck?: boolean;
  id?: string;
};

export const BodyHero: React.FC<BodyHeroProps> = ({
  pose,
  look = LOOKS.pipHood,
  shadow = 1,
  rimId,
  light: _light,
  hands: _hands,
  arms = true,
  body = 'average',
  stature,
  outfit = 'tee',
  wear = 'clean',
  sex = 'M',
  cloth = 1,
  faceShape,
  age,
  expr,
  view,
  hairStyle,
  glasses = false,
  beard = false,
  face: useFace = true,
  dread = false,
  quietNeck = false,
  id,
}) => {
  const uid = id ?? `bh${React.useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const opts: BodyOptions = bodyFromLook(look, { id: uid, body, stature, outfit, wear, sex, cloth, headless: useFace, arms, quietNeck });
  const g = bodyGeometry(opts);
  // Local: feet ở GROUND_Y, háng ở crotchY. Đưa háng về gốc để pose.y trúng quy ước pose.
  const footFromHip = GROUND_Y - g.crotchY;
  const feetY = pose.y + footFromHip * pose.scale;
  // Nhịp tay/chân của Pose vẫn được nghe: nghiêng người theo trung bình góc tay để cú đi/đứng có đà.
  const swing = ((pose.armL.a + pose.armR.a) / 2 - 10) * 0.12 + pose.tilt * 0.1;
  const yawSquash = 1 - 0.22 * Math.abs(pose.yaw);

  // Mặt: tuổi/tóc suy từ dáng thân; biểu cảm lấy từ Pose; cổ do body vẽ nên dùng face neck:false.
  const fSex = sex;
  const fAge = age ?? (body === 'elderly' ? 'old' : g.isChild ? (body === 'child' ? 'child' : 'teen') : 'young');
  const fExpr = expr ?? pose.expr;
  const fView = view ?? (Math.abs(pose.yaw) > 0.55 ? 'threequarter' : 'front');
  const fOpts: FaceOptions = faceFromLook(look, {
    id: `${uid}f`,
    sex: fSex,
    age: fAge,
    expr: fExpr,
    view: fView,
    shape: faceShape ?? (fSex === 'F' ? 'oval' : 'ideal'),
    hairStyle: hairStyle ?? (fSex === 'F' ? 'long' : 'short'),
    glasses,
    beard,
    neck: false,
    dread,
  });
  const fg = faceGeometry(fOpts);
  const faceScale = g.headRy / fg.ry;
  const [vbX, vbY, vbW, vbH] = faceViewBox(fOpts).split(' ').map(Number);

  return (
    <g>
      {shadow > 0 ? (
        <ellipse
          cx={pose.x}
          cy={feetY + 12 * pose.scale}
          rx={g.b.sh * 1.9 * pose.scale}
          ry={13 * pose.scale}
          fill="#000"
          opacity={0.26 * shadow}
        />
      ) : null}
      <g
        transform={`translate(${pose.x} ${pose.y}) scale(${pose.scale * pose.facing} ${pose.scale}) rotate(${pose.spin}) translate(${pose.yaw * 6} 0) scale(${yawSquash} 1) rotate(${swing}) rotate(${pose.tilt})`}
        filter={rimId ? `url(#${rimId})` : undefined}
      >
        <g transform={`translate(0 ${-g.crotchY})`}>
          <g transform={`translate(0 ${footFromHip}) scale(${1 + 0.6 * pose.squash} ${1 - pose.squash}) translate(0 ${-footFromHip})`}>
            <g dangerouslySetInnerHTML={{ __html: figureInner(opts, uid) }} />
            {useFace ? (
              <svg
                x={vbX * faceScale}
                y={g.headCy + vbY * faceScale}
                width={vbW * faceScale}
                height={vbH * faceScale}
                viewBox={faceViewBox(fOpts)}
                overflow="visible"
              >
                <g dangerouslySetInnerHTML={{ __html: faceInner(fOpts) }} />
              </svg>
            ) : null}
          </g>
        </g>
      </g>
    </g>
  );
};
