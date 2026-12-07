// 西文字体始终排在第一位，切换笔迹只影响汉字和中文标点。
const faces = [
  ["Caveat", "Caveat.ttf", "Caveat-OFL.txt"],
  ["Nubbi Pen", "NubbiPen.ttf", "ARPHICPL.TXT"],
  ["Zhi Mang Xing", "ZhiMangXing.ttf", "Zhi-Mang-Xing-OFL.txt"],
  ["Long Cang", "LongCang.ttf", "Long-Cang-OFL.txt"],
];
const profiles = {
  pen: { label: "细笔手写", chinese: ["Nubbi Pen", "Long Cang", "Zhi Mang Xing"] },
  long: { label: "龙藏手写", chinese: ["Long Cang", "Zhi Mang Xing"] },
  running: { label: "志莽行书", chinese: ["Zhi Mang Xing", "Long Cang"] },
};

/**
 * 预览、编辑测量和静态导出共同解析源图的中文笔迹。旧图继续使用原来的行书。
 * @param id 源图记录的笔迹标识。
 * @returns 选中的标识、按查字顺序排列的字库和 CSS 字体栈。
 */
function resolveHand(id) {
  const selected = Object.hasOwn(profiles, id) ? id : "running";
  const families = ["Caveat", ...profiles[selected].chinese];
  return {
    id: selected,
    faces: families.map((family) => faces.find(([name]) => name === family)),
    stack: families.map((name) => `"${name}"`).concat("cursive").join(", "),
  };
}

module.exports = { faces, profiles, resolveHand };
