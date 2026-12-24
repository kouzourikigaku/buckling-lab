// 二軸対称・等曲げ・両端フォーク支持、反り自由。長さ mm、応力 N/mm²。
export function elasticMoment(length: number, eIy: number, gJ: number, eIw: number) {
  const k = Math.PI / length;
  return k * Math.sqrt(eIy * (gJ + k * k * eIw));
}

// 横たわみとねじれの一次モード。r は左端からの距離 / 区間長。
export function modeAt(r: number, length: number, a: number, c: number) {
  const angle = Math.PI * r;
  return { u: a * Math.sin(angle), slope: a * Math.PI / length * Math.cos(angle), theta: c * Math.sin(angle) };
}
