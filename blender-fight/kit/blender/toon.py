"""Vật liệu toon cho EEVEE: khuếch tán -> Shader to RGB -> bậc màu cứng -> phát sáng."""
import bpy


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1.0,)


class Net:
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.t = self.mat.node_tree
        self.t.nodes.clear()
        self.out = self.n('ShaderNodeOutputMaterial')

    def n(self, kind, inputs=None, **props):
        nd = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(nd, k, v)
        for k, v in (inputs or {}).items():
            self.set(nd.inputs[k], v)
        return nd

    def set(self, sock, v):
        if hasattr(v, 'is_output') or isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        else:
            sock.default_value = v

    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        return self.n('ShaderNodeMath', {0: a, 1: b, 2: c}, operation=op, use_clamp=clamp).outputs[0]

    def step(self, x, edge, soft=.004):
        """0 dưới edge, 1 trên edge, mép mềm để khử răng cưa."""
        nd = self.n('ShaderNodeMapRange', {'Value': x, 'From Min': edge - soft, 'From Max': edge + soft})
        nd.clamp = True
        return nd.outputs[0]

    def mix(self, f, a, b):
        nd = self.t.nodes.new('ShaderNodeMix')
        nd.data_type = 'RGBA'
        col = [s for s in nd.inputs if s.type == 'RGBA']
        self.set(nd.inputs[0], f); self.set(col[0], a); self.set(col[1], b)
        return [s for s in nd.outputs if s.type == 'RGBA'][0]

    def lum(self, shader):
        s = self.n('ShaderNodeShaderToRGB', {0: shader}).outputs[0]
        return self.n('ShaderNodeRGBToBW', {0: s}).outputs[0]

    def light(self):
        """Độ sáng nắng (1 = vuông góc với nắng), đã gồm bóng đổ."""
        return self.lum(self.n('ShaderNodeBsdfDiffuse', {'Color': (1, 1, 1, 1)}).outputs[0])

    def attr(self, name, kind='GEOMETRY'):
        return self.n('ShaderNodeAttribute', attribute_name=name, attribute_type=kind)

    def emit(self, col):
        self.t.links.new(self.n('ShaderNodeEmission', {'Color': col}).outputs[0], self.out.inputs[0])
        return self.mat


def skin_tone(k, s, light=None):
    L = light or k.light()
    c = k.mix(k.step(L, .10, .02), lin(s['shade']), lin(s['edge']))
    return k.mix(k.step(L, .24, .05), c, lin(s['lit']))


CLOTH_LIT, CLOTH_MID, CLOTH_SHADE = '#f7f7f8', '#e6e8ee', '#33425f'


def cloth_tone(k, L=None):
    L = L or k.light()
    c = k.mix(k.step(L, .13, .018), lin(CLOTH_SHADE), lin(CLOTH_MID))
    c = k.mix(k.step(L, .42, .10), c, lin(CLOTH_LIT))
    back = k.n('ShaderNodeNewGeometry').outputs['Backfacing']
    return k.mix(back, c, lin('#27324a'))


def materials(name, spec, faces):
    M = {}
    k = Net(name + '_skin'); M['skin'] = k.emit(skin_tone(k, spec['skin']))
    k = Net(name + '_cloth'); M['cloth'] = k.emit(cloth_tone(k))

    # áo: cổ V đen + nẹp chéo + da ở trong cổ V, vẽ theo toạ độ nghỉ
    k = Net(name + '_jacket')
    L = k.light()
    p = k.n('ShaderNodeSeparateXYZ', {0: k.attr('rest').outputs['Vector']})
    x, y, z = p.outputs
    rig = bpy.data.objects[name + '_rig'].data.bones
    zn, zb = rig['neck_01'].head_local[2], rig['spine_01'].head_local[2] + .03
    zv = zn - .175                                                   # đáy chữ V
    ax = k.math('ABSOLUTE', x)
    front = k.step(k.math('MULTIPLY', y, -1), -(rig['neck_01'].head_local[1] + .012), .002)
    half = k.math('MULTIPLY', k.math('SUBTRACT', z, zv), .40)        # nửa rộng của V theo cao độ
    d = k.math('SUBTRACT', half, ax)
    inside = k.math('MULTIPLY', k.step(d, .0, .0012), front)
    band = k.math('MULTIPLY', k.step(d, -.024, .0012), front)
    backband = k.math('MULTIPLY', k.step(z, zn + .004, .0015), k.math('SUBTRACT', 1, front))
    band = k.math('MAXIMUM', band, backband)
    over = k.math('ADD', x, k.math('MULTIPLY', k.math('SUBTRACT', z, zv), .20))
    lap = k.math('COMPARE', over, 0.0, .0016)                        # nẹp chéo dưới chữ V
    lap = k.math('MULTIPLY', k.math('MULTIPLY', lap, front), k.math('LESS_THAN', z, zv - .02))
    c = k.mix(k.math('MULTIPLY', lap, .55), cloth_tone(k, L), lin(CLOTH_SHADE))
    c = k.mix(band, c, k.mix(k.step(L, .2, .02), lin('#0c0c10'), lin('#1c1c22')))
    c = k.mix(inside, c, skin_tone(k, spec['skin'], L))
    M['jacket'] = k.emit(c)

    k = Net(name + '_belt')
    b = lin(spec['belt'])
    sh = tuple(v * .35 for v in b[:3]) + (1,)
    M['belt'] = k.emit(k.mix(k.step(k.light(), .16, .02), sh, b))

    # tóc: hai bậc + vệt bóng ngang
    k = Net(name + '_hair')
    h = spec['hair']
    L = k.light()
    c = k.mix(k.step(L, .20, .03), lin(h['dark']), lin(h['lit']))
    g = k.lum(k.n('ShaderNodeBsdfAnisotropic', {'Color': (1, 1, 1, 1), 'Roughness': .34, 'Anisotropy': .55}).outputs[0])
    c = k.mix(k.math('MULTIPLY', k.step(g, .55, .16), k.math('MULTIPLY', k.step(L, .2, .03), .8)), c, lin(h['shine']))
    c = k.mix(k.attr('tie').outputs['Fac'], c, lin('#f2f2f4'))
    M['hair'] = k.emit(c)

    # mặt: da + ba tấm biểu cảm, chọn bằng thuộc tính "face" của khung xương (0 focus, 1 hit, 2 smile)
    k = Net(name + '_face')
    c = skin_tone(k, spec['skin'])
    uv = k.n('ShaderNodeCombineXYZ', {0: k.attr('fu').outputs['Fac'], 1: k.attr('fv').outputs['Fac']}).outputs[0]
    sel = k.attr('face_id', 'OBJECT').outputs['Fac']
    ff = k.attr('ff').outputs['Fac']
    for i, mood in enumerate(('focus', 'hit', 'smile')):
        t = k.n('ShaderNodeTexImage', {'Vector': uv}, extension='CLIP')
        t.image = bpy.data.images.load(str(faces / f'{name}_{mood}.png')); t.image.pack()
        on = k.math('COMPARE', sel, float(i), .3)
        a = k.math('MULTIPLY', k.math('MULTIPLY', t.outputs['Alpha'], on), k.step(ff, .5, .1))
        c = k.mix(a, c, t.outputs['Color'])
    M['face'] = k.emit(c)
    for m in M.values():
        m.use_backface_culling = False
    return M


# ---------- sân đấu ----------
def floor_mat(cfg):
    """Thảm xanh: nắng -> xanh, bóng -> gần đen, vệt đèn bóng lớn ở phía gần ống kính, ghép tấm 1 m mờ."""
    k = Net('mat_floor')
    L = k.light()
    p = k.n('ShaderNodeSeparateXYZ', {0: k.n('ShaderNodeNewGeometry').outputs['Position']})
    base = k.mix(k.n('ShaderNodeMapRange', {'Value': p.outputs[1], 'From Min': -2.6, 'From Max': 2.6}).outputs[0],
                 lin(cfg['floor_near']), lin(cfg['floor_far']))
    seam = 0.0
    for ax in (0, 1):
        f = k.math('PINGPONG', k.math('ADD', p.outputs[ax], .5), .5)
        s = k.math('SUBTRACT', 1, k.step(f, .006, .003))
        seam = s if ax == 0 else k.math('MAXIMUM', seam, s)
    base = k.mix(k.math('MULTIPLY', seam, .30), base, lin(cfg['floor_shadow']))
    c = k.mix(k.step(L, .22, .03), lin(cfg['floor_shadow']), base)
    g = k.lum(k.n('ShaderNodeBsdfAnisotropic', {'Color': (1, 1, 1, 1), 'Roughness': .42}).outputs[0])
    g = k.math('MULTIPLY', g, cfg.get('gloss', .5), clamp=True)
    c = k.mix(k.math('MULTIPLY', g, k.step(L, .22, .03)), c, lin(cfg['floor_shine']))
    return k.emit(c)


def wall_mat(cfg):
    k = Net('mat_wall')
    z = k.n('ShaderNodeSeparateXYZ', {0: k.n('ShaderNodeNewGeometry').outputs['Position']}).outputs[2]
    f = k.n('ShaderNodeMapRange', {'Value': z, 'From Min': -.6, 'From Max': 2.4, 'To Min': 0, 'To Max': 1},
            interpolation_type='SMOOTHSTEP').outputs[0]
    return k.emit(k.mix(f, lin(cfg['wall_low']), lin(cfg['wall'])))


def flat_mat(name, lit, shade, edge=.2):
    k = Net(name)
    return k.emit(k.mix(k.step(k.light(), edge, .03), lin(shade), lin(lit)))


def flash_mat():
    k = Net('mat_flash')
    k.mat.surface_render_method = 'BLENDED'
    a = k.attr('flash', 'OBJECT').outputs['Fac']
    tr = k.n('ShaderNodeBsdfTransparent').outputs[0]
    em = k.n('ShaderNodeEmission', {'Color': (1, 1, 1, 1)}).outputs[0]
    k.t.links.new(k.n('ShaderNodeMixShader', {0: a, 1: tr, 2: em}).outputs[0], k.out.inputs[0])
    return k.mat
