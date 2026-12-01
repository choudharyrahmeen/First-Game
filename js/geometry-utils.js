export function scaleBoxUVs(geometry, width, height, depth, tileSize = 3) {
    const uv = geometry.attributes.uv;
    if (!uv) return geometry;
    const faceScales = [
        [depth, height],
        [depth, height],
        [width, depth],
        [width, depth],
        [width, height],
        [width, height]
    ];
    for (let face = 0; face < faceScales.length; face += 1) {
        const [scaleU, scaleV] = faceScales[face];
        for (let corner = 0; corner < 4; corner += 1) {
            const index = face * 4 + corner;
            uv.setXY(index, uv.getX(index) * scaleU / tileSize, uv.getY(index) * scaleV / tileSize);
        }
    }
    uv.needsUpdate = true;
    return geometry;
}
