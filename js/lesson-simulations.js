import { SIMULATION_CALCULATORS } from './learning-calculations.js';

const COLORS = { demand: '#2563eb', supply: '#ea580c', eq: '#15803d', cost: '#7c3aed', red: '#b91c1c', teal: '#0f766e', gold: '#a16207', grey: '#64748b', pink: '#be185d' };

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const round = (value, digits = 1) => {
  if (!Number.isFinite(value)) return '—';
  const factor = 10 ** digits;
  return String(Math.round(value * factor) / factor);
};
const numberLabel = (value, digits = 1) => Number.isFinite(value) ? new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits }).format(value) : '—';

function lineChart({ xLabel, yLabel, xMax, yMax, xMin = 0, yMin = 0, series = [], markers = [], vlines = [], hlines = [], xTickDigits = 0, yTickDigits = 0 }) {
  const W = 480, H = 274, L = 54, R = 462, T = 16, B = 224;
  const safeXMax = xMax > xMin ? xMax : xMin + 1;
  const safeYMax = yMax > yMin ? yMax : yMin + 1;
  const sx = x => L + ((x - xMin) / (safeXMax - xMin)) * (R - L);
  const sy = y => B - ((y - yMin) / (safeYMax - yMin)) * (B - T);
  const grid = Array.from({ length: 5 }, (_, index) => {
    const y = T + index * (B - T) / 4;
    const value = safeYMax - index * (safeYMax - yMin) / 4;
    const x = L + index * (R - L) / 4;
    const xValue = xMin + index * (safeXMax - xMin) / 4;
    return `<line x1="${L}" y1="${y}" x2="${R}" y2="${y}" class="gridline"/><text x="${L - 8}" y="${y + 4}" text-anchor="end" class="chart-tick">${round(value, yTickDigits)}</text><line x1="${x}" y1="${T}" x2="${x}" y2="${B}" class="gridline"/><text x="${x}" y="${B + 18}" text-anchor="middle" class="chart-tick">${round(xValue, xTickDigits)}</text>`;
  }).join('');
  const lines = series.map(item => {
    const points = item.points.filter(point => point.every(Number.isFinite)).map(([x, y]) => `${sx(x)} ${sy(y)}`);
    if (!points.length) return '';
    return `<path d="M${points.join('L')}" fill="none" stroke="${item.color}" stroke-width="${item.width || 2.5}" ${item.dash ? `stroke-dasharray="${item.dash}"` : ''}/>`;
  }).join('');
  const guides = [
    ...(vlines || []).map(line => `<line x1="${sx(line.x)}" y1="${T}" x2="${sx(line.x)}" y2="${B}" stroke="${line.color || COLORS.grey}" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${sx(line.x) + 5}" y="${T + 12}" class="chart-tick" fill="${line.color || COLORS.grey}">${escape(line.label || '')}</text>`),
    ...(hlines || []).map(line => `<line x1="${L}" y1="${sy(line.y)}" x2="${R}" y2="${sy(line.y)}" stroke="${line.color || COLORS.grey}" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${R - 4}" y="${sy(line.y) - 5}" text-anchor="end" class="chart-tick" fill="${line.color || COLORS.grey}">${escape(line.label || '')}</text>`)
  ].join('');
  const dots = markers.map(marker => `<circle cx="${sx(marker.x)}" cy="${sy(marker.y)}" r="${marker.r || 5}" fill="${marker.color || COLORS.eq}" stroke="#fff" stroke-width="1.5"/><text x="${sx(marker.x) + 7}" y="${sy(marker.y) - 7}" class="chart-label" fill="${marker.color || COLORS.eq}">${escape(marker.label || '')}</text>`).join('');
  const legend = series.length ? `<p class="market-legend sim-legend">${series.map(item => `<span style="color:${item.color}">● ${escape(item.name)}</span>`).join('')}</p>` : '';
  return `<svg class="market-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escape(xLabel)} và ${escape(yLabel)}"><path d="M${L} ${T}V${B}H${R}" fill="none" stroke="currentColor" stroke-width="2"/>${grid}${guides}${lines}${dots}<text x="${L - 34}" y="${T - 2}" class="chart-tick">${escape(yLabel)}</text><text x="${R}" y="${B + 34}" text-anchor="end" class="chart-tick">${escape(xLabel)}</text></svg>${legend}`;
}

function barChart({ bars = [], yLabel = '' }) {
  const W = 480, H = 250, L = 50, R = 462, T = 20, B = 196;
  const values = bars.map(item => item.value);
  const maxValue = Math.max(1, ...values.filter(value => value > 0));
  const minValue = Math.min(0, ...values.filter(value => value < 0));
  const span = maxValue - minValue || 1;
  const sy = value => B - ((value - minValue) / span) * (B - T);
  const zeroY = sy(0);
  const slot = (R - L) / Math.max(1, bars.length);
  const width = Math.min(52, slot * 0.58);
  const marks = Array.from({ length: 5 }, (_, index) => {
    const y = T + index * (B - T) / 4;
    const value = maxValue - index * span / 4;
    return `<line x1="${L}" y1="${y}" x2="${R}" y2="${y}" class="gridline"/><text x="${L - 8}" y="${y + 4}" text-anchor="end" class="chart-tick">${round(value, 0)}</text>`;
  }).join('');
  const rects = bars.map((item, index) => {
    const x = L + slot * index + (slot - width) / 2;
    const y = Math.min(sy(item.value), zeroY);
    const height = Math.max(1, Math.abs(sy(item.value) - zeroY));
    const labelY = item.value >= 0 ? y - 6 : y + height + 12;
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="4" fill="${item.color || COLORS.demand}"/><text x="${x + width / 2}" y="${labelY}" text-anchor="middle" class="chart-label">${round(item.value, 1)}</text><text x="${x + width / 2}" y="${B + 18}" text-anchor="middle" class="chart-tick">${escape(item.label)}</text>`;
  }).join('');
  return `<svg class="market-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ cột ${escape(yLabel)}"><path d="M${L} ${T}V${B}H${R}" fill="none" stroke="currentColor" stroke-width="2"/>${marks}<line x1="${L}" y1="${zeroY}" x2="${R}" y2="${zeroY}" stroke="currentColor" stroke-width="1.5"/>${rects}<text x="${L - 36}" y="${T - 4}" class="chart-tick">${escape(yLabel)}</text></svg>`;
}

function controlsMarkup(params, values, prefix) {
  return params.map(param => {
    const inputId = `${prefix}-${param.id}`;
    if (param.type === 'select') {
      return `<label for="${escape(inputId)}">${escape(param.label)}</label><select class="select-field" id="${escape(inputId)}" data-sim-input="${param.id}">${param.options.map(option => `<option value="${escape(option.value)}" ${String(option.value) === String(values[param.id]) ? 'selected' : ''}>${escape(option.label)}</option>`).join('')}</select>`;
    }
    return `<label for="${escape(inputId)}">${escape(param.label)}: <strong data-sim-output="${param.id}">${round(values[param.id], param.step < 1 ? 2 : 0)}${escape(param.unit || '')}</strong></label><input id="${escape(inputId)}" type="range" data-sim-input="${param.id}" min="${param.min}" max="${param.max}" step="${param.step}" value="${values[param.id]}">`;
  }).join('');
}

export const SIM_META = {
  'demand-curve': {
    title: 'Quan sát đường cầu', params: [{ id: 'price', label: 'Giá P (nghìn đồng)', unit: '', min: 0, max: 50, step: 1, default: 20 }],
    build(values, r) {
      const chart = lineChart({ xLabel: 'Q (ly/ngày)', yLabel: 'P (nghìn đồng)', xMax: 120, yMax: 55, series: [{ name: 'Cầu Qd = 100 − 2P', color: COLORS.demand, points: [[100, 0], [0, 50]] }], markers: [{ x: r.quantityDemanded, y: r.price, label: `Qd = ${round(r.quantityDemanded, 0)}` }] });
      return { chart, outputs: [{ label: 'Giá P', value: `${round(r.price, 0)} nghìn đồng` }, { label: 'Lượng cầu Qd', value: `${round(r.quantityDemanded, 0)} ly` }], explanation: `Ở mức giá ${round(r.price, 0)} nghìn đồng, người mua sẵn sàng mua ${round(r.quantityDemanded, 0)} ly mỗi ngày. Khi giá tăng, điểm trên đường cầu trượt lên trái: lượng cầu giảm.` };
    }
  },
  'supply-curve': {
    title: 'Quan sát đường cung', params: [{ id: 'price', label: 'Giá P (nghìn đồng)', unit: '', min: 0, max: 50, step: 1, default: 20 }],
    build(values, r) {
      const chart = lineChart({ xLabel: 'Q (suất/ngày)', yLabel: 'P (nghìn đồng)', xMax: 130, yMax: 55, series: [{ name: 'Cung Qs = 20 + 2P', color: COLORS.supply, points: [[20, 0], [120, 50]] }], markers: [{ x: r.quantitySupplied, y: r.price, label: `Qs = ${round(r.quantitySupplied, 0)}`, color: COLORS.supply }] });
      return { chart, outputs: [{ label: 'Giá P', value: `${round(r.price, 0)} nghìn đồng` }, { label: 'Lượng cung Qs', value: `${round(r.quantitySupplied, 0)} suất` }], explanation: `Ở mức giá ${round(r.price, 0)} nghìn đồng, người bán muốn cung ứng ${round(r.quantitySupplied, 0)} suất. Giá tăng làm điểm di chuyển lên phải trên đường cung: lượng cung tăng.` };
    }
  },
  'shift-curves': marketShiftMeta('Thử dịch chuyển đường cung và cầu'),
  'equilibrium-shift': marketShiftMeta('Tìm cân bằng mới khi đường dịch chuyển'),
  'price-controls': {
    title: 'Thử nghiệm giá trần và giá sàn',
    params: [
      { id: 'policy', type: 'select', label: 'Loại chính sách', options: [{ value: 'ceiling', label: 'Giá trần (không được bán cao hơn)' }, { value: 'floor', label: 'Giá sàn (không được bán thấp hơn)' }], default: 'ceiling' },
      { id: 'level', label: 'Mức giá quy định (nghìn đồng)', unit: '', min: 0, max: 40, step: 1, default: 15 }
    ],
    build(values, r) {
      const chart = lineChart({ xLabel: 'Q (sản phẩm)', yLabel: 'P (nghìn đồng)', xMax: 120, yMax: 55, series: [{ name: 'Cầu', color: COLORS.demand, points: [[100, 0], [0, 50]] }, { name: 'Cung', color: COLORS.supply, points: [[20, 0], [120, 50]] }], hlines: [{ y: r.effectivePrice, label: `P = ${round(r.effectivePrice, 0)}`, color: COLORS.red }], markers: [{ x: r.equilibrium.quantity, y: r.equilibrium.price, label: `Cân bằng (${round(r.equilibrium.quantity, 0)}; ${round(r.equilibrium.price, 0)})` }, { x: r.quantityDemanded, y: r.effectivePrice, label: `Qd ${round(r.quantityDemanded, 0)}`, color: COLORS.demand }, { x: r.quantitySupplied, y: r.effectivePrice, label: `Qs ${round(r.quantitySupplied, 0)}`, color: COLORS.supply }] });
      const state = !r.binding ? 'Mức giá này không ràng buộc vì nằm phía trên (giá trần) hoặc phía dưới (giá sàn) giá cân bằng 20. Thị trường vẫn ở cân bằng.' : r.state === 'shortage' ? `Chính sách có hiệu lực: ở giá ${round(r.effectivePrice, 0)}, lượng cầu ${round(r.quantityDemanded, 0)} vượt lượng cung ${round(r.quantitySupplied, 0)}, tạo thiếu hụt ${round(r.shortage, 0)} đơn vị. Lượng giao dịch thực tế chỉ là ${round(r.quantityTraded, 0)}.` : `Chính sách có hiệu lực: ở giá ${round(r.effectivePrice, 0)}, lượng cung ${round(r.quantitySupplied, 0)} vượt lượng cầu ${round(r.quantityDemanded, 0)}, tạo dư thừa ${round(r.surplus, 0)} đơn vị. Lượng giao dịch thực tế chỉ là ${round(r.quantityTraded, 0)}.`;
      return { chart, outputs: [{ label: 'Giá cân bằng tự do', value: `${round(r.equilibrium.price, 0)} nghìn` }, { label: 'Giá thực tế', value: `${round(r.effectivePrice, 0)} nghìn` }, { label: 'Qd', value: round(r.quantityDemanded, 0) }, { label: 'Qs', value: round(r.quantitySupplied, 0) }, { label: 'Lượng giao dịch', value: round(r.quantityTraded, 0) }, { label: 'Trạng thái', value: !r.binding ? 'Không ràng buộc' : r.state === 'shortage' ? `Thiếu hụt ${round(r.shortage, 0)}` : `Dư thừa ${round(r.surplus, 0)}` }], explanation: state };
    }
  },
  'tax-subsidy': {
    title: 'Thử nghiệm thuế và trợ cấp',
    params: [
      { id: 'instrument', type: 'select', label: 'Công cụ', options: [{ value: 'tax', label: 'Thuế mỗi đơn vị' }, { value: 'subsidy', label: 'Trợ cấp mỗi đơn vị' }], default: 'tax' },
      { id: 'amount', label: 'Mức thuế / trợ cấp (nghìn đồng)', unit: '', min: 0, max: 20, step: 1, default: 5 }
    ],
    build(values, r) {
      const series = [{ name: 'Cầu', color: COLORS.demand, points: [[100, 0], [0, 50]] }, { name: 'Cung', color: COLORS.supply, points: [[20, 0], [120, 50]] }];
      const chart = lineChart({ xLabel: 'Q (sản phẩm)', yLabel: 'P (nghìn đồng)', xMax: 125, yMax: 45, series, hlines: [{ y: r.buyerPrice, label: `Người mua trả ${round(r.buyerPrice, 1)}`, color: COLORS.demand }, { y: r.sellerPrice, label: `Người bán nhận ${round(r.sellerPrice, 1)}`, color: COLORS.supply }], markers: [{ x: r.equilibrium.quantity, y: r.equilibrium.price, label: 'Cân bằng ban đầu' }, { x: r.quantity, y: r.buyerPrice, label: `Q = ${round(r.quantity, 1)}`, color: COLORS.red }] });
      const isTax = r.instrument === 'tax';
      const outputs = [{ label: isTax ? 'Thuế mỗi đơn vị' : 'Trợ cấp mỗi đơn vị', value: `${round(r.amount, 0)} nghìn` }, { label: 'Giá người mua trả', value: `${round(r.buyerPrice, 2)} nghìn` }, { label: 'Giá người bán nhận', value: `${round(r.sellerPrice, 2)} nghìn` }, { label: 'Lượng giao dịch', value: round(r.quantity, 2) }];
      if (isTax) outputs.push({ label: 'Người mua gánh / đơn vị', value: round(r.burdenBuyer, 2) }, { label: 'Người bán gánh / đơn vị', value: round(r.burdenSeller, 2) }, { label: 'Thu NSNN', value: round(r.governmentRevenue, 2) }, { label: 'Tổn thất vô ích', value: round(r.dwl, 2) });
      else outputs.push({ label: 'Chi ngân sách cho trợ cấp', value: round(r.governmentCost, 2) }, { label: 'Tổn thất vô ích', value: round(r.dwl, 2) });
      const explanation = r.amount === 0 ? 'Chưa có thuế hay trợ cấp: thị trường ở cân bằng tự do P = 20, Q = 60.' : isTax ? `Thuế ${round(r.amount, 0)} nghìn tạo khoảng chênh giữa giá người mua trả (${round(r.buyerPrice, 2)}) và giá người bán nhận (${round(r.sellerPrice, 2)}). Lượng giao dịch giảm còn ${round(r.quantity, 1)}. Trong mô hình này độ dốc cung bằng độ dốc cầu nên gánh nặng chia đôi: mỗi bên ${round(r.burdenBuyer, 2)} nghìn/đơn vị.` : `Trợ cấp ${round(r.amount, 0)} nghìn làm người mua trả thấp hơn (${round(r.buyerPrice, 2)}) và người bán nhận cao hơn (${round(r.sellerPrice, 2)}). Lượng giao dịch tăng lên ${round(r.quantity, 1)}; phần mở rộng vượt mức tối ưu tạo tổn thất vô ích ${round(r.dwl, 2)}.`;
      return { chart, outputs, explanation };
    }
  },
  'surplus': {
    title: 'Thặng dư tiêu dùng và thặng dư sản xuất',
    params: [{ id: 'price', label: 'Giá P (nghìn đồng)', unit: '', min: 8, max: 34, step: 1, default: 15 }],
    build(values, r) {
      const chart = lineChart({ xLabel: 'Q (sản phẩm)', yLabel: 'P (nghìn đồng)', xMax: 115, yMax: 52, series: [{ name: 'Cầu', color: COLORS.demand, points: [[100, 0], [0, 50]] }, { name: 'Cung', color: COLORS.supply, points: [[20, 0], [120, 50]] }], hlines: [{ y: r.price, label: `P = ${round(r.price, 0)}`, color: COLORS.red }], markers: [{ x: r.equilibrium.quantity, y: r.equilibrium.price, label: 'Cân bằng' }, { x: r.quantity, y: r.price, label: `Q = ${round(r.quantity, 0)}`, color: COLORS.red }] });
      const explanation = r.state === 'equilibrium' ? 'Ở giá cân bằng 20, tổng thặng dư đạt mức tối đa: cân bằng cầu–cung tối đa hóa tổng lợi ích ròng.' : r.state === 'shortage' ? `Giá ${round(r.price, 0)} thấp hơn cân bằng: lượng cung chỉ ${round(r.quantity, 0)} nên lượng giao dịch bị giới hạn. Thặng dư tổng giảm và tổn thất vô ích xuất hiện vì những đơn vị từ ${round(r.quantity, 0)} đến 60 đáng lẽ có lợi cho cả hai bên.` : `Giá ${round(r.price, 0)} cao hơn cân bằng: lượng cầu chỉ ${round(r.quantity, 0)} nên người bán không bán hết. Thặng dư tổng giảm; tổn thất vô ích xuất hiện vì những đơn vị từ ${round(r.quantity, 0)} đến 60 không được giao dịch.`;
      return { chart, outputs: [{ label: 'Thặng dư tiêu dùng CS', value: round(r.consumerSurplus, 1) }, { label: 'Thặng dư sản xuất PS', value: round(r.producerSurplus, 1) }, { label: 'Tổng thặng dư', value: round(r.totalSurplus, 1) }, { label: 'Tổn thất vô ích', value: round(r.deadweightLoss, 1) }, { label: 'Lượng giao dịch', value: round(r.quantity, 0) }], explanation };
    }
  },
  'elasticity': {
    title: 'Độ co giãn theo phương pháp trung điểm',
    params: [{ id: 'price', label: 'Giá mới P₂ (nghìn đồng)', unit: '', min: 5, max: 45, step: 1, default: 15 }],
    build(values, r) {
      const e = r.elasticity;
      const chart = lineChart({ xLabel: 'Q (ly/ngày)', yLabel: 'P (nghìn đồng)', xMax: 110, yMax: 55, series: [{ name: 'Cầu Qd = 100 − 2P', color: COLORS.demand, points: [[100, 0], [0, 50]] }], markers: [{ x: r.quantity1, y: r.price1, label: `A (${round(r.quantity1, 0)}; ${round(r.price1, 0)})`, color: COLORS.eq }, { x: r.quantity2, y: r.price2, label: `B (${round(r.quantity2, 0)}; ${round(r.price2, 0)})`, color: COLORS.red }] });
      const typeText = e.type === 'co-gian' ? 'cầu co giãn (|Ed| > 1)' : e.type === 'khong-co-gian' ? 'cầu không co giãn (|Ed| < 1)' : 'cầu co giãn đơn vị (|Ed| = 1)';
      const deltaRevenue = r.revenue2 - r.revenue1;
      return { chart, outputs: [{ label: 'Điểm A', value: `P₁ = ${round(r.price1, 0)}, Q₁ = ${round(r.quantity1, 0)}` }, { label: 'Điểm B', value: `P₂ = ${round(r.price2, 0)}, Q₂ = ${round(r.quantity2, 0)}` }, { label: '%ΔQ (trung điểm)', value: `${round(e.percentChangeQuantity, 2)}%` }, { label: '%ΔP (trung điểm)', value: `${round(e.percentChangePrice, 2)}%` }, { label: 'Độ co giãn Ed', value: round(e.value, 3) }, { label: 'Doanh thu A → B', value: `${round(r.revenue1, 0)} → ${round(r.revenue2, 0)} (${deltaRevenue >= 0 ? '+' : ''}${round(deltaRevenue, 0)})` }], explanation: `Ed = (%ΔQ)/(%ΔP) = ${round(e.percentChangeQuantity, 2)}% / (${round(e.percentChangePrice, 2)}%) = ${round(e.value, 3)}. Vì |Ed| ${e.absolute > 1 ? '>' : e.absolute < 1 ? '<' : '='} 1 nên ${typeText}. Giá ${r.price2 < r.price1 ? 'giảm' : r.price2 > r.price1 ? 'tăng' : 'không đổi'} làm doanh thu ${deltaRevenue > 0 ? 'tăng' : deltaRevenue < 0 ? 'giảm' : 'không đổi'} (${round(r.revenue1, 0)} → ${round(r.revenue2, 0)}).` };
    }
  },
  'budget-line': {
    title: 'Đường ngân sách của sinh viên',
    params: [
      { id: 'income', label: 'Ngân sách mỗi ngày (nghìn đồng)', unit: '', min: 150, max: 600, step: 10, default: 300 },
      { id: 'priceX', label: 'Giá suất cơm Px (nghìn đồng)', unit: '', min: 15, max: 60, step: 5, default: 30 },
      { id: 'priceY', label: 'Giá ly trà sữa Py (nghìn đồng)', unit: '', min: 10, max: 40, step: 5, default: 15 },
      { id: 'quantityX', label: 'Số suất cơm muốn mua', unit: '', min: 0, max: 15, step: 1, default: 4 }
    ],
    build(values, r) {
      const chart = lineChart({ xLabel: 'Cơm (suất)', yLabel: 'Trà sữa (ly)', xMax: Math.ceil(r.maxX * 1.15), yMax: Math.ceil(r.maxY * 1.15), series: [{ name: 'Đường ngân sách', color: COLORS.demand, points: [[0, r.maxY], [r.maxX, 0]] }], markers: [{ x: r.quantityX, y: r.maxYWithX, label: `${round(r.quantityX, 0)} cơm + ${round(r.maxYWithX, 1)} trà sữa` }] });
      return { chart, outputs: [{ label: 'Nếu mua toàn cơm', value: `${round(r.maxX, 1)} suất` }, { label: 'Nếu mua toàn trà sữa', value: `${round(r.maxY, 1)} ly` }, { label: 'Chi cho cơm', value: `${round(r.quantityX * r.priceX, 0)} nghìn` }, { label: 'Ngân sách còn lại', value: `${round(r.remaining, 0)} nghìn` }, { label: 'Trà sữa tối đa còn mua được', value: `${round(r.maxYWithX, 1)} ly` }], explanation: `Phương trình ngân sách: ${round(r.priceX, 0)}X + ${round(r.priceY, 0)}Y = ${round(r.income, 0)}. Nếu dành tiền mua ${round(r.quantityX, 0)} suất cơm (${round(r.quantityX * r.priceX, 0)} nghìn), bạn còn ${round(r.remaining, 0)} nghìn, mua tối đa ${round(r.maxYWithX, 1)} ly trà sữa. Thu nhập tăng làm đường dịch ra ngoài; giá cơm tăng làm đường xoay vào trong quanh trục trà sữa.` };
    }
  },
  'consumer-choice': {
    title: 'Lựa chọn tiêu dùng tối ưu',
    params: [
      { id: 'income', label: 'Ngân sách mỗi ngày (nghìn đồng)', unit: '', min: 200, max: 600, step: 10, default: 300 },
      { id: 'priceX', label: 'Giá cơm Px (nghìn đồng)', unit: '', min: 20, max: 60, step: 5, default: 30 },
      { id: 'priceY', label: 'Giá trà sữa Py (nghìn đồng)', unit: '', min: 10, max: 40, step: 5, default: 15 },
      { id: 'alpha', label: 'Mức ưa thích hàng X (α)', unit: '', min: 0.2, max: 0.8, step: 0.1, default: 0.5 }
    ],
    build(values, r) {
      const chart = lineChart({ xLabel: 'Cơm (suất)', yLabel: 'Trà sữa (ly)', xMax: Math.ceil(r.maxX * 1.15), yMax: Math.ceil(r.maxY * 1.15), series: [{ name: 'Đường ngân sách', color: COLORS.demand, points: [[0, r.maxY], [r.maxX, 0]] }], markers: [{ x: r.quantityX, y: r.quantityY, label: `Tối ưu (${round(r.quantityX, 1)}; ${round(r.quantityY, 1)})` }] });
      return { chart, outputs: [{ label: 'Cơm X*', value: `${round(r.quantityX, 2)} suất` }, { label: 'Trà sữa Y*', value: `${round(r.quantityY, 2)} ly` }, { label: 'Chi cho cơm', value: `${round(r.spendingX, 0)} nghìn (${round(r.spendingX / r.income * 100, 0)}%)` }, { label: 'Chi cho trà sữa', value: `${round(r.spendingY, 0)} nghìn (${round(r.spendingY / r.income * 100, 0)}%)` }, { label: 'Lợi ích U', value: round(r.utility, 2) }], explanation: `Với hàm lợi ích Cobb–Douglas U = X^${round(r.alpha, 1)}Y^${round(1 - r.alpha, 1)}, điểm tối ưu chia ngân sách theo tỷ lệ α: chi ${round(r.alpha * 100, 0)}% cho cơm và ${round((1 - r.alpha) * 100, 0)}% cho trà sữa. Tại đây đường ngân sách tiếp xúc đường bàng quan, tức MRS = Px/Py = ${round(r.priceX / r.priceY, 2)}. Khi giá cơm tăng, X* giảm và Y* tăng: đó là tác động thay thế; thu nhập thực tế giảm thêm tác động thu nhập.` };
    }
  },
  'ppf': {
    title: 'Đường giới hạn khả năng sản xuất',
    params: [
      { id: 'coffeeAllocation', label: 'Nguồn lực dành cho cà phê', unit: '%', min: 0, max: 100, step: 5, default: 50 },
      { id: 'efficiency', label: 'Hiệu suất sử dụng nguồn lực', unit: '%', min: 50, max: 100, step: 5, default: 100 }
    ],
    build(values, r) {
      const chart = lineChart({ xLabel: 'Cà phê (tạ)', yLabel: 'Lúa gạo (tạ)', xMax: 110, yMax: 210, series: [{ name: 'PPF (hiệu quả)', color: COLORS.demand, points: [[0, r.maxRice], [r.maxCoffee, 0]] }, { name: 'Điểm sản xuất hiện tại', color: COLORS.red, points: [[r.coffee, r.rice]] }], markers: [{ x: r.coffee, y: r.rice, label: `(${round(r.coffee, 1)}; ${round(r.rice, 1)})`, color: COLORS.red }] });
      return { chart, outputs: [{ label: 'Cà phê', value: `${round(r.coffee, 1)} tạ` }, { label: 'Lúa gạo', value: `${round(r.rice, 1)} tạ` }, { label: 'Chi phí cơ hội của 1 tạ cà phê', value: `${round(r.opportunityCost, 1)} tạ lúa` }, { label: 'Trạng thái', value: r.onFrontier ? 'Hiệu quả (trên PPF)' : 'Chưa hiệu quả (trong PPF)' }], explanation: r.onFrontier ? `Với 100 đơn vị nguồn lực, sản xuất ${round(r.coffee, 1)} tạ cà phê và ${round(r.rice, 1)} tạ lúa nằm đúng trên đường PPF: không thể tăng một loại mà không giảm loại kia. Muốn thêm 1 tạ cà phê phải từ bỏ ${round(r.opportunityCost, 1)} tạ lúa.` : `Điểm sản xuất nằm bên trong đường PPF vì mới dùng ${round(r.efficiency, 0)}% hiệu suất. Có thể tăng cả cà phê lẫn lúa mà không cần đánh đổi thêm bằng cách sử dụng nguồn lực hiệu quả hơn.` };
    }
  },
  'production': {
    title: 'Năng suất cận biên giảm dần',
    params: [{ id: 'labor', label: 'Số lao động L (người)', unit: '', min: 0, max: 12, step: 1, default: 4 }],
    build(values, r) {
      const points = (fn) => Array.from({ length: 25 }, (_, i) => i / 2).filter(l => l <= 12).map(l => [l, fn(l)]);
      const mp = l => l === 0 ? 0 : 12 * l - 1.5 * l * l;
      const ap = l => l === 0 ? 0 : 6 * l - 0.5 * l * l;
      const chart = lineChart({ xLabel: 'Lao động L (người)', yLabel: 'Sản phẩm (đơn vị)', xMax: 12, yMax: 28, series: [{ name: 'Sản phẩm cận biên MP', color: COLORS.cost, points: points(mp) }, { name: 'Sản phẩm bình quân AP', color: COLORS.teal, points: points(ap) }], markers: [{ x: r.labor, y: r.marginal, label: `MP = ${round(r.marginal, 1)}`, color: COLORS.cost }, { x: r.labor, y: r.average, label: `AP = ${round(r.average, 1)}`, color: COLORS.teal }] });
      const note = r.labor === 0 ? 'Chưa thuê lao động: sản phẩm bằng 0.' : r.labor < 4 ? `MP đang tăng vì lao động còn ít so với nhà xưởng và máy móc. Từ L = 4, MP bắt đầu giảm: đó là quy luật năng suất cận biên giảm dần.` : r.labor <= 8 ? `Từ L = 4, MP giảm dần khi thêm lao động (hiện MP = ${round(r.marginal, 1)}). Khi MP còn dương, tổng sản phẩm vẫn tăng; MP cắt AP tại L = 6 (AP tối đa).` : `Khi L > 8, MP âm: lao động thêm vào làm tổng sản phẩm giảm (hiện TP = ${round(r.total, 1)}). Doanh nghiệp không thuê quá L = 8 nếu mục tiêu tối đa sản lượng.`;
      return { chart, outputs: [{ label: 'Tổng sản phẩm TP', value: round(r.total, 1) }, { label: 'MP hiện tại', value: round(r.marginal, 1) }, { label: 'AP hiện tại', value: round(r.average, 1) }, { label: 'MP của người thứ L', value: round(r.discreteMarginal, 1) }, { label: 'TP tối đa', value: '128 tại L = 8' }], explanation: note };
    }
  },
  'cost-curves': {
    title: 'Các đường chi phí ngắn hạn',
    params: [{ id: 'quantity', label: 'Sản lượng Q (sản phẩm/ngày)', unit: '', min: 1, max: 14, step: 1, default: 4 }],
    build(values, r) {
      const qs = Array.from({ length: 30 }, (_, i) => 1.5 + i * 0.5);
      const chart = lineChart({ xLabel: 'Sản lượng Q', yLabel: 'Chi phí (triệu đồng)', xMax: 15, yMax: 18, series: [{ name: 'MC = 2 + Q', color: COLORS.red, points: [[0, 2], [14, 16]] }, { name: 'ATC = 20/Q + 2 + 0,5Q', color: COLORS.cost, points: qs.map(q => [q, 20 / q + 2 + 0.5 * q]) }, { name: 'AVC = 2 + 0,5Q', color: COLORS.teal, points: [[0, 2], [14, 9]] }], markers: [{ x: r.quantity, y: r.marginalCost, label: `MC = ${round(r.marginalCost, 1)}`, color: COLORS.red }, { x: r.quantity, y: r.averageTotalCost, label: `ATC = ${round(r.averageTotalCost, 1)}`, color: COLORS.cost }] });
      const relation = Math.abs(r.marginalCost - r.averageTotalCost) < 0.35 ? 'MC gần bằng ATC: ATC gần mức thấp nhất.' : r.marginalCost < r.averageTotalCost ? 'MC nhỏ hơn ATC nên ATC đang giảm khi tăng sản lượng.' : 'MC lớn hơn ATC nên ATC đang tăng khi tăng sản lượng.';
      return { chart, outputs: [{ label: 'FC (cố định)', value: `${round(r.fixedCost, 0)} triệu` }, { label: 'VC (biến đổi)', value: round(r.variableCost, 1) }, { label: 'TC (tổng)', value: round(r.totalCost, 1) }, { label: 'ATC', value: round(r.averageTotalCost, 2) }, { label: 'AVC', value: round(r.averageVariableCost, 2) }, { label: 'MC', value: round(r.marginalCost, 2) }, { label: 'AFC', value: round(r.averageFixedCost, 2) }], explanation: `Tổng chi phí TC = 20 + 2Q + 0,5Q². Tại Q = ${round(r.quantity, 0)}: TC = ${round(r.totalCost, 1)}, ATC = ${round(r.averageTotalCost, 2)}, MC = ${round(r.marginalCost, 2)}. ${relation} Đường MC luôn cắt đường ATC tại điểm ATC thấp nhất (khoảng Q ≈ 6,3).` };
    }
  },
  'profit-max': {
    title: 'Doanh nghiệp cạnh tranh hoàn hảo chọn sản lượng',
    params: [{ id: 'price', label: 'Giá thị trường P (triệu đồng)', unit: '', min: 0, max: 25, step: 1, default: 10 }],
    build(values, r) {
      const qs = Array.from({ length: 30 }, (_, i) => 1.5 + i * 0.5);
      const series = [{ name: 'MC = 2 + Q', color: COLORS.red, points: [[0, 2], [16, 18]] }, { name: 'ATC = 20/Q + 2 + 0,5Q', color: COLORS.cost, points: qs.map(q => [q, 20 / q + 2 + 0.5 * q]) }, { name: 'AVC = 2 + 0,5Q', color: COLORS.teal, points: [[0, 2], [16, 10]] }];
      const chart = lineChart({ xLabel: 'Sản lượng Q (sản phẩm)', yLabel: 'Giá, chi phí (triệu đồng)', xMax: 17, yMax: 22, series, hlines: [{ y: r.price, label: `P = MR = ${round(r.price, 1)}`, color: COLORS.demand }], markers: r.quantity > 0 ? [{ x: r.quantity, y: r.price, label: `Q* = ${round(r.quantity, 1)}`, color: COLORS.eq }] : [] });
      const decisionText = r.decision === 'shutdown' ? 'ngừng sản xuất (đóng cửa tạm thời)' : r.decision === 'profit' ? 'tiếp tục sản xuất và có lợi nhuận kinh tế dương' : 'tiếp tục sản xuất trong ngắn hạn dù bị lỗ';
      const explanation = r.decision === 'shutdown' ? `P = ${round(r.price, 1)} thấp hơn AVC tối thiểu (2 triệu). Sản xuất chỉ làm lỗ thêm so với chi phí biến đổi, nên doanh nghiệp ngừng sản xuất; lỗ bằng FC = ${round(r.fixedCost, 0)} triệu.` : r.decision === 'profit' ? `P = ${round(r.price, 1)} > ATC tối thiểu (≈ 8,32), doanh nghiệp chọn Q* tại P = MC: 2 + Q = ${round(r.price, 1)} → Q* = ${round(r.quantity, 1)}. Lợi nhuận = (P − ATC)×Q = ${round(r.profit, 1)} triệu.` : `P = ${round(r.price, 1)} nằm giữa AVC tối thiểu (2) và ATC tối thiểu (≈ 8,32): sản xuất Q* = ${round(r.quantity, 1)} tại P = MC giúp bù một phần chi phí cố định, lỗ ${round(Math.abs(r.profit), 1)} triệu ít hơn lỗ ${round(r.fixedCost, 0)} triệu nếu đóng cửa.`;
      return { chart, outputs: [{ label: 'Giá P = MR', value: `${round(r.price, 1)} triệu` }, { label: 'Sản lượng tối đa hóa lợi nhuận Q*', value: round(r.quantity, 1) }, { label: 'Tổng doanh thu TR', value: round(r.totalRevenue, 1) }, { label: 'Tổng chi phí TC', value: round(r.totalCost, 1) }, { label: 'Lợi nhuận', value: round(r.profit, 1) }, { label: 'Quyết định', value: r.decision === 'shutdown' ? 'Ngừng sản xuất' : r.decision === 'profit' ? 'Sản xuất có lãi' : 'Sản xuất chịu lỗ' }], explanation: `Với P = ${round(r.price, 1)}, doanh nghiệp nên ${decisionText}. ${explanation}` };
    }
  },
  'monopoly': {
    title: 'Nhà độc quyền chọn sản lượng',
    params: [{ id: 'quantity', label: 'Sản lượng Q (nghìn sản phẩm)', unit: '', min: 0, max: 32, step: 1, default: 16 }],
    build(values, r) {
      const chart = lineChart({ xLabel: 'Q (nghìn sản phẩm)', yLabel: 'P (nghìn đồng)', xMax: 34, yMax: 22, series: [{ name: 'Cầu P = 20 − 0,5Q', color: COLORS.demand, points: [[0, 20], [32, 4]] }, { name: 'MR = 20 − Q', color: COLORS.purple || COLORS.cost, points: [[0, 20], [20, 0]] }, { name: 'MC = 4', color: COLORS.supply, points: [[0, 4], [32, 4]] }], markers: [{ x: r.optimalQuantity, y: r.optimalPrice, label: `Tối ưu (${round(r.optimalQuantity, 0)}; ${round(r.optimalPrice, 1)})`, color: COLORS.eq }, { x: r.quantity, y: r.price, label: `Q = ${round(r.quantity, 0)}, P = ${round(r.price, 1)}`, color: COLORS.red }, { x: r.competitiveQuantity, y: r.competitivePrice, label: `Cạnh tranh (${round(r.competitiveQuantity, 0)}; ${round(r.competitivePrice, 1)})`, color: COLORS.supply }] });
      const isOptimal = Math.abs(r.quantity - r.optimalQuantity) < 0.01;
      return { chart, outputs: [{ label: 'Giá theo đường cầu', value: `${round(r.price, 1)} nghìn` }, { label: 'Doanh thu cận biên MR', value: `${round(r.marginalRevenue, 1)} nghìn` }, { label: 'Chi phí cận biên MC', value: `${round(r.marginalCost, 1)} nghìn` }, { label: 'Lợi nhuận', value: `${round(r.profit, 1)} triệu` }, { label: 'Sản lượng tối đa hóa lợi nhuận', value: round(r.optimalQuantity, 0) }, { label: 'Giá độc quyền', value: `${round(r.optimalPrice, 1)} nghìn` }, { label: 'Q, P nếu cạnh tranh', value: `${round(r.competitiveQuantity, 0)}, ${round(r.competitivePrice, 1)}` }, { label: 'Tổn thất vô ích', value: `${round(r.deadweightLoss, 0)} triệu` }], explanation: `${isOptimal ? 'Đây đúng là điểm tối đa hóa lợi nhuận: MR = MC = 4 tại Q = 16, giá bán theo đường cầu là 12.' : `Tại Q = ${round(r.quantity, 0)}, MR = ${round(r.marginalRevenue, 1)} và MC = ${round(r.marginalCost, 1)}. ${r.marginalRevenue > r.marginalCost ? 'MR > MC nên tăng sản lượng sẽ tăng lợi nhuận.' : 'MR < MC nên giảm sản lượng sẽ tăng lợi nhuận.'} Nhà độc quyền tối đa hóa lợi nhuận tại Q = 16.`} So với cạnh tranh (Q = 32, P = 4), độc quyền bán ít hơn, giá cao hơn và gây tổn thất vô ích ${round(r.deadweightLoss, 0)} triệu.` };
    }
  },
  'externality': {
    title: 'Ngoại tác và thuế/trợ cấp điều chỉnh',
    params: [
      { id: 'mode', type: 'select', label: 'Loại ngoại tác', options: [{ value: 'negative', label: 'Ngoại tác tiêu cực (ô nhiễm)' }, { value: 'positive', label: 'Ngoại tác tích cực (tiêm phòng)' }], default: 'negative' },
      { id: 'amount', label: 'Thuế hoặc trợ cấp mỗi đơn vị (nghìn đồng)', unit: '', min: 0, max: 20, step: 1, default: 0 }
    ],
    computePayload(values) { return { mode: values.mode, tax: values.amount, subsidy: values.amount }; },
    build(values, r) {
      if (r.mode === 'positive') {
        const chart = lineChart({ xLabel: 'Q (triệu liều)', yLabel: 'P (nghìn đồng)', xMax: 90, yMax: 45, series: [{ name: 'Lợi ích tư nhân (cầu)', color: COLORS.demand, points: [[100, 0], [0, 50]] }, { name: 'Lợi ích xã hội MSB', color: COLORS.teal, points: [[120, 0], [0, 60]] }, { name: 'Chi phí cận biên MSC', color: COLORS.supply, points: [[20, 0], [90, 35]] }], hlines: [{ y: r.buyerPrice, label: `Người mua trả ${round(r.buyerPrice, 1)}`, color: COLORS.demand }], markers: [{ x: r.socialQuantity, y: r.socialPrice, label: `Tối ưu xã hội (${round(r.socialQuantity, 0)}; ${round(r.socialPrice, 1)})`, color: COLORS.teal }, { x: r.quantity, y: r.buyerPrice, label: `Q = ${round(r.quantity, 0)}`, color: COLORS.red }] });
        return { chart, outputs: [{ label: 'Lượng thị trường tự do', value: `${round(r.privateQuantity, 0)} triệu` }, { label: 'Lượng tối ưu xã hội', value: `${round(r.socialQuantity, 0)} triệu` }, { label: 'Trợ cấp mỗi đơn vị', value: `${round(r.subsidy, 0)} nghìn` }, { label: 'Lượng khi có trợ cấp', value: `${round(r.quantity, 0)} triệu` }, { label: 'Người mua trả / người bán nhận', value: `${round(r.buyerPrice, 1)} / ${round(r.sellerPrice, 1)}` }, { label: 'Tổn thất vô ích còn lại', value: round(r.deadweightLoss, 1) }], explanation: `Khi tiêm phòng tạo lợi ích ngoại lai 10 nghìn/liều, lợi ích xã hội cao hơn lợi ích tư nhân. Thị trường tự do chỉ sản xuất ${round(r.privateQuantity, 0)} triệu liều, ít hơn mức tối ưu xã hội ${round(r.socialQuantity, 0)} triệu. Trợ cấp ${round(r.subsidy, 0)} nghìn/liều làm người mua trả ít hơn, khuyến khích tiêu dùng tăng lên ${round(r.quantity, 0)} triệu; trợ cấp 10 nghìn đạt đúng mức tối ưu xã hội.` };
      }
      const chart = lineChart({ xLabel: 'Q (sản phẩm)', yLabel: 'P (nghìn đồng)', xMax: 75, yMax: 55, series: [{ name: 'Cầu (lợi ích biên xã hội)', color: COLORS.demand, points: [[100, 0], [0, 50]] }, { name: 'Cung tư nhân MPC', color: COLORS.supply, points: [[20, 0], [90, 35]] }, { name: 'Chi phí xã hội MSC', color: COLORS.red, points: [[20, 5], [76, 33]] }], hlines: [{ y: r.buyerPrice, label: `Người mua trả ${round(r.buyerPrice, 1)}`, color: COLORS.demand }, { y: r.sellerPrice, label: `Người bán nhận ${round(r.sellerPrice, 1)}`, color: COLORS.supply }], markers: [{ x: r.socialQuantity, y: r.socialPrice, label: `Tối ưu xã hội (${round(r.socialQuantity, 0)}; ${round(r.socialPrice, 1)})`, color: COLORS.eq }, { x: r.quantity, y: r.buyerPrice, label: `Q = ${round(r.quantity, 0)}`, color: COLORS.red }] });
      return { chart, outputs: [{ label: 'Lượng thị trường tự do', value: `${round(r.privateQuantity, 0)} sản phẩm` }, { label: 'Lượng tối ưu xã hội', value: `${round(r.socialQuantity, 0)} sản phẩm` }, { label: 'Thuế mỗi đơn vị', value: `${round(r.tax, 0)} nghìn` }, { label: 'Thuế tối ưu (bằng chi phí ngoại lai biên)', value: `${round(r.taxAtOptimum, 1)} nghìn` }, { label: 'Lượng khi có thuế', value: round(r.quantity, 1) }, { label: 'Người mua trả / người bán nhận', value: `${round(r.buyerPrice, 1)} / ${round(r.sellerPrice, 1)}` }, { label: 'Tổn thất vô ích còn lại', value: round(r.deadweightLoss, 1) }], explanation: `Mỗi sản phẩm gây ô nhiễm ngoại lai nên chi phí xã hội MSC nằm trên cung tư nhân MPC. Thị trường tự do sản xuất ${round(r.privateQuantity, 0)}, nhiều hơn mức tối ưu ${round(r.socialQuantity, 0)}, gây tổn thất vô ích 90 khi chưa có thuế. Thuế ${round(r.tax, 0)} nghìn buộc người mua trả ${round(r.buyerPrice, 1)} và người bán nhận ${round(r.sellerPrice, 1)}, kéo lượng về ${round(r.quantity, 1)}. Thuế tối ưu xấp xỉ ${round(r.taxAtOptimum, 1)} nghìn/đơn vị.` };
    }
  },
  'labor-market': {
    title: 'Thị trường lao động và tiền lương',
    params: [{ id: 'wage', label: 'Lương W (nghìn đồng/giờ)', unit: '', min: 5, max: 45, step: 1, default: 20 }],
    build(values, r) {
      const chart = lineChart({ xLabel: 'L (triệu giờ/tháng)', yLabel: 'W (nghìn đồng/giờ)', xMax: 120, yMax: 50, series: [{ name: 'Cầu lao động Ld = 100 − 2W', color: COLORS.demand, points: [[90, 5], [10, 45]] }, { name: 'Cung lao động Ls = 20 + 2W', color: COLORS.supply, points: [[30, 5], [110, 45]] }], markers: [{ x: r.quantityDemanded, y: r.price, label: `Ld = ${round(r.quantityDemanded, 0)}`, color: COLORS.demand }, { x: r.quantitySupplied, y: r.price, label: `Ls = ${round(r.quantitySupplied, 0)}`, color: COLORS.supply }] });
      const state = r.state === 'equilibrium' ? 'Thị trường lao động cân bằng tại W = 20, L = 60.' : r.state === 'shortage' ? `W = ${round(r.price, 0)} thấp hơn lương cân bằng: cầu lao động vượt cung ${round(r.shortage, 0)} triệu giờ, doanh nghiệp thiếu lao động và có xu hướng nâng lương.` : `W = ${round(r.price, 0)} cao hơn lương cân bằng: cung lao động vượt cầu ${round(r.surplus, 0)} triệu giờ. Chênh lệch này là dư cung lao động, tương ứng thất nghiệp nếu mức lương bị giữ cứng.`;
      return { chart, outputs: [{ label: 'Cầu lao động Ld', value: `${round(r.quantityDemanded, 1)} triệu giờ` }, { label: 'Cung lao động Ls', value: `${round(r.quantitySupplied, 1)} triệu giờ` }, { label: 'Trạng thái', value: r.state === 'equilibrium' ? 'Cân bằng' : r.state === 'shortage' ? `Thiếu hụt ${round(r.shortage, 1)}` : `Dư cung ${round(r.surplus, 1)}` }], explanation: state };
    }
  },
  'gdp-components': {
    title: 'GDP theo các thành phần chi tiêu',
    params: [
      { id: 'consumption', label: 'Tiêu dùng C (nghìn tỷ đồng)', unit: '', min: 40, max: 80, step: 1, default: 65 },
      { id: 'investment', label: 'Đầu tư I (nghìn tỷ đồng)', unit: '', min: 10, max: 35, step: 1, default: 22 },
      { id: 'governmentSpending', label: 'Chi tiêu chính phủ G (nghìn tỷ đồng)', unit: '', min: 8, max: 30, step: 1, default: 18 },
      { id: 'exports', label: 'Xuất khẩu X (nghìn tỷ đồng)', unit: '', min: 10, max: 40, step: 1, default: 25 },
      { id: 'imports', label: 'Nhập khẩu M (nghìn tỷ đồng)', unit: '', min: 10, max: 45, step: 1, default: 27 }
    ],
    build(values, r) {
      const chart = barChart({ yLabel: 'Nghìn tỷ đồng', bars: [{ label: 'C', value: r.consumption, color: COLORS.demand }, { label: 'I', value: r.investment, color: COLORS.cost }, { label: 'G', value: r.governmentSpending, color: COLORS.supply }, { label: 'X', value: r.exports, color: COLORS.teal }, { label: 'M', value: r.imports, color: COLORS.red }] });
      const trade = r.netExports >= 0 ? `Xuất khẩu ròng dương ${round(r.netExports, 1)} (thặng dư thương mại) làm GDP cao hơn tổng chi tiêu nội địa.` : `Nhập khẩu lớn hơn xuất khẩu ${round(Math.abs(r.netExports), 1)}, nên xuất khẩu ròng âm và GDP thấp hơn C + I + G. Hàng nhập khẩu được trừ ra vì không phải sản xuất trong nước.`;
      return { chart, outputs: [{ label: 'GDP = C + I + G + X − M', value: `${round(r.gdp, 1)} nghìn tỷ` }, { label: 'Xuất khẩu ròng NX', value: round(r.netExports, 1) }, { label: 'Tỷ trọng C', value: `${round(r.shares.consumption, 1)}%` }, { label: 'Tỷ trọng I', value: `${round(r.shares.investment, 1)}%` }, { label: 'Tỷ trọng G', value: `${round(r.shares.government, 1)}%` }, { label: 'Tỷ trọng NX', value: `${round(r.shares.netExports, 1)}%` }], explanation: `GDP = ${round(r.consumption, 0)} + ${round(r.investment, 0)} + ${round(r.governmentSpending, 0)} + ${round(r.exports, 0)} − ${round(r.imports, 0)} = ${round(r.gdp, 1)}. ${trade} Tiêu dùng chiếm ${round(r.shares.consumption, 1)}% GDP. Tăng nhập khẩu mà các thành phần khác giữ nguyên làm GDP giảm.` };
    }
  },
  'gdp-deflator': {
    title: 'GDP danh nghĩa, GDP thực và chỉ số giảm phát',
    params: [
      { id: 'priceA', label: 'Giá phở năm hiện tại (nghìn đồng/tô)', unit: '', min: 25, max: 50, step: 1, default: 36 },
      { id: 'priceB', label: 'Giá cà phê năm hiện tại (nghìn đồng/ly)', unit: '', min: 20, max: 45, step: 1, default: 30 },
      { id: 'quantityA', label: 'Sản lượng phở năm hiện tại (nghìn tô)', unit: '', min: 80, max: 140, step: 5, default: 110 },
      { id: 'quantityB', label: 'Sản lượng cà phê năm hiện tại (nghìn ly)', unit: '', min: 60, max: 130, step: 5, default: 90 }
    ],
    build(values, r) {
      const chart = barChart({ yLabel: 'Triệu đồng', bars: [{ label: 'DN năm gốc', value: r.nominalBase / 1000, color: COLORS.grey }, { label: 'Thực năm gốc', value: r.realBase / 1000, color: COLORS.grey }, { label: 'DN hiện tại', value: r.nominalCurrent / 1000, color: COLORS.supply }, { label: 'Thực hiện tại', value: r.realCurrent / 1000, color: COLORS.demand }] });
      return { chart, outputs: [{ label: 'GDP danh nghĩa hiện tại', value: `${round(r.nominalCurrent / 1000, 1)} tỷ` }, { label: 'GDP thực hiện tại (giá gốc)', value: `${round(r.realCurrent / 1000, 1)} tỷ` }, { label: 'GDP danh nghĩa năm gốc', value: `${round(r.nominalBase / 1000, 1)} tỷ` }, { label: 'Chỉ số giảm phát GDP', value: round(r.deflator, 2) }, { label: 'Tăng trưởng danh nghĩa', value: `${round(r.nominalGrowth, 2)}%` }, { label: 'Tăng trưởng thực', value: `${round(r.realGrowth, 2)}%` }], explanation: `Năm gốc: giá phở 30, cà phê 25; sản lượng 100 và 80. GDP danh nghĩa hiện tại = ${round(r.nominalCurrent / 1000, 1)} tỷ; dùng giá gốc để định giá sản lượng hiện tại được GDP thực = ${round(r.realCurrent / 1000, 1)} tỷ. Chỉ số giảm phát = (danh nghĩa / thực) × 100 = ${round(r.deflator, 2)}. Tăng trưởng danh nghĩa ${round(r.nominalGrowth, 2)}% cao hơn tăng trưởng thực ${round(r.realGrowth, 2)}% vì có lạm phát giá cả.` };
    }
  },
  'cpi-basket': {
    title: 'CPI và giỏ hàng của sinh viên',
    params: [
      { id: 'coffeePrice', label: 'Giá cà phê sữa (nghìn đồng/ly)', unit: '', min: 20, max: 40, step: 1, default: 30 },
      { id: 'mealPrice', label: 'Giá suất cơm (nghìn đồng/suất)', unit: '', min: 30, max: 50, step: 1, default: 40 },
      { id: 'busPrice', label: 'Giá vé xe buýt (nghìn đồng/lượt)', unit: '', min: 8, max: 15, step: 1, default: 12 },
      { id: 'previousCpi', label: 'CPI kỳ trước (điểm)', unit: '', min: 100, max: 120, step: 0.5, default: 100 }
    ],
    build(values, r) {
      const chart = barChart({ yLabel: 'Nghìn đồng/tháng', bars: r.items.flatMap((item, index) => [{ label: `${['Cà phê', 'Cơm', 'Xe buýt'][index]} gốc`, value: item.baseCost, color: COLORS.grey }, { label: `${['Cà phê', 'Cơm', 'Xe buýt'][index]} nay`, value: item.currentCost, color: index === 1 ? COLORS.supply : index === 0 ? COLORS.demand : COLORS.teal }]) });
      return { chart, outputs: [{ label: 'Chi phí giỏ hàng kỳ gốc', value: `${round(r.baseCost, 0)} nghìn` }, { label: 'Chi phí giỏ hàng hiện tại', value: `${round(r.currentCost, 0)} nghìn` }, { label: 'CPI hiện tại', value: round(r.cpi, 2) }, { label: 'CPI kỳ trước', value: round(r.previousCpi, 1) }, { label: 'Tỷ lệ lạm phát', value: `${round(r.inflation, 2)}%` }], explanation: `Giỏ hàng gồm 2 ly cà phê, 30 suất cơm và 20 lượt xe buýt (số liệu giả định). Giá gốc: 25, 35 và 10 nghìn. Chi phí giỏ hàng tăng từ ${round(r.baseCost, 0)} lên ${round(r.currentCost, 0)} nghìn, nên CPI = ${round(r.currentCost, 0)}/${round(r.baseCost, 0)} × 100 = ${round(r.cpi, 2)}. So với CPI kỳ trước ${round(r.previousCpi, 1)}, lạm phát = (${round(r.cpi, 2)} − ${round(r.previousCpi, 1)})/${round(r.previousCpi, 1)} × 100 = ${round(r.inflation, 2)}%.` };
    }
  },
  'unemployment': {
    title: 'Tỷ lệ thất nghiệp từ dữ liệu lao động',
    params: [
      { id: 'population', label: 'Dân số (triệu người)', unit: '', min: 80, max: 100, step: 1, default: 98 },
      { id: 'laborForce', label: 'Lực lượng lao động (triệu người)', unit: '', min: 55, max: 85, step: 1, default: 70 },
      { id: 'unemployed', label: 'Người thất nghiệp (triệu người)', unit: '', min: 0, max: 12, step: 0.5, default: 4 }
    ],
    build(values, r) {
      const chart = barChart({ yLabel: 'Triệu người', bars: [{ label: 'Có việc', value: r.employed, color: COLORS.eq }, { label: 'Thất nghiệp', value: r.unemployed, color: COLORS.red }, { label: 'Ngoài LLĐ', value: r.outsideLaborForce, color: COLORS.grey }] });
      return { chart, outputs: [{ label: 'Lực lượng lao động', value: `${round(r.laborForce, 1)} triệu` }, { label: 'Có việc làm', value: `${round(r.employed, 1)} triệu` }, { label: 'Ngoài lực lượng lao động', value: `${round(r.outsideLaborForce, 1)} triệu` }, { label: 'Tỷ lệ thất nghiệp', value: `${round(r.unemploymentRate, 2)}%` }, { label: 'Tỷ lệ tham gia lực lượng lao động', value: `${round(r.laborForceParticipationRate, 2)}%` }], explanation: `Lực lượng lao động = có việc + thất nghiệp = ${round(r.laborForce, 1)} triệu. Tỷ lệ thất nghiệp = ${round(r.unemployed, 1)} / ${round(r.laborForce, 1)} × 100 = ${round(r.unemploymentRate, 2)}%. Trong ${round(r.population, 1)} triệu dân, ${round(r.outsideLaborForce, 1)} triệu người ngoài lực lượng lao động (trẻ em, người nghỉ hưu, sinh viên toàn thời gian, người không tìm việc). Tỷ lệ tham gia = ${round(r.laborForce, 1)}/${round(r.population, 1)} × 100 = ${round(r.laborForceParticipationRate, 2)}%.` };
    }
  },
  'business-cycle': {
    title: 'Chu kỳ kinh doanh quanh xu hướng',
    params: [{ id: 'year', label: 'Năm thứ t (từ năm gốc)', unit: '', min: 0, max: 12, step: 1, default: 5 }],
    build(values, r) {
      const path = Array.from({ length: 49 }, (_, i) => i / 4);
      const chart = lineChart({ xLabel: 'Năm (từ mốc 0)', yLabel: 'GDP thực (chỉ số)', xMax: 12, yMax: 200, series: [{ name: 'GDP tiềm năng', color: COLORS.grey, points: path.map(t => [t, 100 * Math.pow(1.05, t)]), dash: '5 4' }, { name: 'GDP thực tế', color: COLORS.demand, points: path.map(t => [t, 100 * Math.pow(1.05, t) * (1 + 0.06 * Math.sin(2 * Math.PI * t / 8))]) }], markers: [{ x: r.year, y: r.actual, label: `t = ${r.year}: ${round(r.actual, 1)}`, color: COLORS.red }] });
      return { chart, outputs: [{ label: 'GDP thực tế', value: round(r.actual, 1) }, { label: 'GDP tiềm năng', value: round(r.potential, 1) }, { label: 'Khoảng cách sản lượng', value: `${round(r.outputGap, 2)}%` }, { label: 'Pha chu kỳ', value: r.phase }], explanation: `GDP thực tế dao động quanh đường GDP tiềm năng tăng 5%/năm. Tại năm thứ ${r.year}, GDP thực tế ${round(r.actual, 1)} so với tiềm năng ${round(r.potential, 1)} (lệch ${round(r.outputGap, 2)}%): ${r.phase.toLowerCase()}. Chu kỳ kinh doanh là những dao động ngắn hạn không đều quanh xu hướng tăng trưởng dài hạn.` };
    }
  },
  'ad-as': {
    title: 'Cân bằng tổng cầu – tổng cung',
    params: [
      { id: 'adShift', label: 'Dịch chuyển tổng cầu AD', unit: '', min: -30, max: 30, step: 2, default: 0 },
      { id: 'asShift', label: 'Dịch chuyển tổng cung ngắn hạn SRAS', unit: '', min: -20, max: 20, step: 2, default: 0 }
    ],
    build(values, r) {
      const adLine = [0, 160].map(y => [y, Math.max(0, 180 - y + values.adShift)]);
      const asLine = [0, 160].map(y => [y, Math.max(0, 20 + y + values.asShift)]);
      const chart = lineChart({ xLabel: 'Sản lượng thực Y (nghìn tỷ)', yLabel: 'Mức giá chung P (điểm)', xMax: 160, yMax: 190, series: [{ name: 'AD', color: COLORS.demand, points: adLine }, { name: 'SRAS', color: COLORS.supply, points: asLine }], vlines: [{ x: r.potentialOutput, label: `LRAS Y* = ${r.potentialOutput}`, color: COLORS.grey }], markers: [{ x: r.quantity, y: r.price, label: `E (${round(r.quantity, 1)}; ${round(r.price, 1)})`, color: r.state === 'recessionary' ? COLORS.red : r.state === 'inflationary' ? COLORS.gold : COLORS.eq }] });
      const stateLabel = r.state === 'recessionary' ? `Khoảng cách suy thoái ${round(r.outputGap, 2)}%` : r.state === 'inflationary' ? `Khoảng cách lạm phát ${round(r.outputGap, 2)}%` : 'Gần toàn dụng';
      return { chart, outputs: [{ label: 'Sản lượng cân bằng Y', value: `${round(r.quantity, 2)} nghìn tỷ` }, { label: 'Mức giá cân bằng P', value: round(r.price, 2) }, { label: 'Sản lượng tiềm năng', value: r.potentialOutput }, { label: 'Khoảng cách sản lượng', value: `${round(r.outputGap, 2)}%` }, { label: 'Trạng thái', value: stateLabel }], explanation: `AD: P = 180 − Y + ${round(values.adShift, 0)}; SRAS: P = 20 + Y + ${round(values.asShift, 0)}. Cân bằng ngắn hạn tại Y = ${round(r.quantity, 2)}, P = ${round(r.price, 2)}. ${r.longRunAction}` };
    }
  },
  'fiscal-multiplier': {
    title: 'Số nhân chi tiêu và thuế',
    params: [
      { id: 'mpc', label: 'Xu hướng tiêu dùng cận biên MPC', unit: '', min: 0.5, max: 0.9, step: 0.05, default: 0.8 },
      { id: 'governmentChange', label: 'Thay đổi chi tiêu chính phủ ΔG (nghìn tỷ)', unit: '', min: -30, max: 50, step: 5, default: 20 },
      { id: 'taxChange', label: 'Thay đổi thuế ròng ΔT (nghìn tỷ)', unit: '', min: -20, max: 20, step: 5, default: 0 }
    ],
    build(values, r) {
      const bars = [{ label: 'Từ ΔG', value: r.changeFromSpending, color: COLORS.demand }, { label: 'Từ ΔT', value: r.changeFromTax, color: COLORS.supply }, { label: 'Tổng ΔY', value: r.totalChange, color: COLORS.eq }];
      const chart = barChart({ yLabel: 'Thay đổi sản lượng (nghìn tỷ)', bars });
      const warning = (r.newOutput > 135 || r.newOutput < 45) ? ' Lưu ý: kết quả vượt xa mức sản lượng tiềm năng 100, cho thấy mô hình số nhân đơn giản chỉ đúng trong điều kiện còn nguồn lực nhàn rỗi.' : '';
      return { chart, outputs: [{ label: 'Số nhân chi tiêu k = 1/(1 − MPC)', value: round(r.spendingMultiplier, 2) }, { label: 'Số nhân thuế', value: round(r.taxMultiplier, 2) }, { label: 'Tác động từ ΔG', value: round(r.changeFromSpending, 2) }, { label: 'Tác động từ ΔT', value: round(r.changeFromTax, 2) }, { label: 'Tổng thay đổi sản lượng ΔY', value: round(r.totalChange, 2) }, { label: 'Sản lượng sau can thiệp', value: round(r.newOutput, 2) }, { label: 'Khoảng cách sản lượng sau', value: `${round(r.outputGapAfter, 2)}%` }], explanation: `Với MPC = ${round(r.mpc, 2)}, số nhân chi tiêu = 1/(1 − ${round(r.mpc, 2)}) = ${round(r.spendingMultiplier, 2)}. ΔG = ${round(r.governmentChange, 0)} làm sản lượng thay đổi ${round(r.changeFromSpending, 2)} nghìn tỷ; số nhân thuế = −MPC/(1 − MPC) = ${round(r.taxMultiplier, 2)} nên ΔT = ${round(r.taxChange, 0)} làm sản lượng thay đổi ${round(r.changeFromTax, 2)}. Tổng ΔY = ${round(r.totalChange, 2)}, sản lượng mới ${round(r.newOutput, 2)}.${warning}` };
    }
  },
  'budget-deficit': {
    title: 'Thâm hụt ngân sách và đường nợ công',
    params: [
      { id: 'spending', label: 'Chi tiêu ngân sách (% GDP)', unit: '', min: 18, max: 32, step: 1, default: 25 },
      { id: 'revenue', label: 'Thu ngân sách (% GDP)', unit: '', min: 16, max: 30, step: 1, default: 22 },
      { id: 'initialDebt', label: 'Nợ công ban đầu (% GDP)', unit: '', min: 40, max: 90, step: 5, default: 60 },
      { id: 'growthRate', label: 'Tăng trưởng danh nghĩa GDP (%)', unit: '', min: 2, max: 9, step: 1, default: 6 },
      { id: 'interestRate', label: 'Lãi suất bình quân nợ (%)', unit: '', min: 1, max: 8, step: 1, default: 4 }
    ],
    build(values, r) {
      const chart = lineChart({ xLabel: 'Năm', yLabel: 'Nợ công (% GDP)', xMax: 10, yMax: Math.max(100, Math.ceil(Math.max(...r.path) / 20) * 20), series: [{ name: 'Nợ công / GDP', color: COLORS.red, points: r.path.map((value, index) => [index, value]) }], markers: [{ x: 10, y: r.finalDebt, label: `${round(r.finalDebt, 1)}%` }] });
      const trend = r.finalDebt > r.initialDebt + 0.5 ? 'Nợ công vẫn tăng so với ban đầu.' : r.finalDebt < r.initialDebt - 0.5 ? 'Tỷ lệ nợ công giảm dần.' : 'Tỷ lệ nợ công gần như ổn định.';
      return { chart, outputs: [{ label: 'Cân đối ngân sách (% GDP)', value: `${r.balance >= 0 ? '+' : ''}${round(r.balance, 1)}` }, { label: 'Trạng thái', value: r.balance >= 0 ? 'Thặng dư' : 'Thâm hụt' }, { label: 'Nợ ban đầu', value: `${round(r.initialDebt, 0)}% GDP` }, { label: 'Nợ sau 10 năm', value: `${round(r.finalDebt, 1)}% GDP` }, { label: 'Lãi suất thực so với tăng trưởng', value: `${round(r.interestRate, 1)}% − ${round(r.growthRate, 1)}% = ${round(r.effectiveInterest, 1)} điểm %` }], explanation: `Thu ${round(r.revenue, 0)}% GDP, chi ${round(r.spending, 0)}% GDP nên cân đối là ${round(r.balance, 1)}% GDP (${r.balance < 0 ? `thâm hụt ${Math.abs(round(r.balance, 1))}%` : 'thặng dư'}). Nợ năm sau = nợ năm nay × (1 + lãi suất)/(1 + tăng trưởng) + thâm hụt. Sau 10 năm, nợ công ${round(r.finalDebt, 1)}% GDP. ${trend} ${r.effectiveInterest < 0 ? 'Lãi suất thấp hơn tăng trưởng giúp giảm gánh nặng nợ so với GDP.' : 'Lãi suất cao hơn tăng trưởng làm nợ tự phình to nếu vẫn thâm hụt.'}` };
    }
  },
  'money-multiplier': {
    title: 'Quá trình tạo tiền của ngân hàng thương mại',
    params: [
      { id: 'reserveRatio', label: 'Tỷ lệ dự trữ bắt buộc rr', unit: '%', min: 5, max: 25, step: 1, default: 10 },
      { id: 'initialDeposit', label: 'Tiền gửi ban đầu (tỷ đồng)', unit: '', min: 50, max: 300, step: 10, default: 100 }
    ],
    build(values, r) {
      const chart = barChart({ yLabel: 'Tiền gửi tích lũy (tỷ đồng)', bars: r.rounds.map((round, index) => ({ label: `Vòng ${index + 1}`, value: round.cumulative, color: index === 7 ? COLORS.eq : COLORS.demand })) });
      return { chart, outputs: [{ label: 'Số nhân tiền 1/rr', value: round(r.multiplier, 2) }, { label: 'Tổng tiền gửi tối đa', value: `${round(r.totalDeposits, 1)} tỷ` }, { label: 'Dự trữ bắt buộc', value: `${round(r.requiredReserves, 1)} tỷ` }, { label: 'Tổng cho vay', value: `${round(r.totalLoans, 1)} tỷ` }, { label: 'Lượng tiền mới tạo ra', value: `${round(r.newMoney, 1)} tỷ` }], explanation: `Với rr = ${round(r.reserveRatio * 100, 0)}%, mỗi đồng gửi vào ngân hàng chỉ giữ lại ${round(r.reserveRatio * 100, 0)} xu làm dự trữ, phần còn lại được cho vay và quay lại hệ thống dưới dạng tiền gửi mới. Số nhân tiền = 1/${round(r.reserveRatio * 100, 0)}% = ${round(r.multiplier, 2)}. Từ ${round(r.initialDeposit, 0)} tỷ ban đầu, tổng tiền gửi tối đa ${round(r.totalDeposits, 1)} tỷ, tạo thêm ${round(r.newMoney, 1)} tỷ tiền mới. Giả định: không có tiền mặt rút ra khỏi hệ thống và ngân hàng cho vay hết phần dự trữ dư. rr càng thấp, số nhân càng lớn.` };
    }
  },
  'monetary-policy': {
    title: 'Kênh truyền dẫn của chính sách tiền tệ',
    params: [{ id: 'policyRate', label: 'Lãi suất điều hành (%)', unit: '', min: 2, max: 10, step: 0.5, default: 6 }],
    build(values, r) {
      const adLine = [0, 160].map(y => [y, Math.max(0, 180 - y + r.adShift)]);
      const asLine = [0, 160].map(y => [y, Math.max(0, 20 + y)]);
      const chart = lineChart({ xLabel: 'Sản lượng thực Y (nghìn tỷ)', yLabel: 'Mức giá chung P (điểm)', xMax: 160, yMax: 190, series: [{ name: 'AD ban đầu', color: COLORS.grey, points: [[0, 180], [160, 20]], dash: '5 4' }, { name: 'AD sau can thiệp', color: COLORS.demand, points: adLine }, { name: 'SRAS', color: COLORS.supply, points: asLine }], vlines: [{ x: r.potentialOutput, label: 'LRAS = 80', color: COLORS.grey }], markers: [{ x: 80, y: 100, label: 'Cân bằng gốc', color: COLORS.grey }, { x: r.quantity, y: r.price, label: `Mới (${round(r.quantity, 1)}; ${round(r.price, 1)})`, color: COLORS.red }] });
      const action = r.policyRate < 6 ? 'hạ lãi suất (chính sách tiền tệ mở rộng)' : r.policyRate > 6 ? 'tăng lãi suất (chính sách tiền tệ thắt chặt)' : 'giữ nguyên lãi suất';
      return { chart, outputs: [{ label: 'Lãi suất điều hành', value: `${round(r.policyRate, 1)}%` }, { label: 'Lãi suất cho vay (điều hành + 3%)', value: `${round(r.lendingRate, 1)}%` }, { label: 'Đầu tư I', value: `${round(r.investment, 1)} nghìn tỷ` }, { label: 'Tiêu dùng C', value: `${round(r.consumption, 1)} nghìn tỷ` }, { label: 'Dịch chuyển AD', value: round(r.adShift, 2) }, { label: 'Sản lượng Y', value: round(r.quantity, 2) }, { label: 'Mức giá P', value: round(r.price, 2) }, { label: 'Khoảng cách sản lượng', value: `${round(r.outputGap, 2)}%` }], explanation: `Ngân hàng trung ương ${action}. Lãi suất cho vay ${round(r.lendingRate, 1)}% khiến đầu tư ${round(r.investment, 1)} và tiêu dùng ${round(r.consumption, 1)} thay đổi so với mốc lãi suất 6%; tổng cầu dịch chuyển ${r.adShift >= 0 ? '+' : ''}${round(r.adShift, 1)}. Cân bằng mới Y = ${round(r.quantity, 2)}, P = ${round(r.price, 2)}, khoảng cách sản lượng ${round(r.outputGap, 2)}%. Đây là kênh lãi suất: lãi suất ↓ → chi phí vay ↓ → I, C ↑ → AD ↑ → Y, P tăng trong ngắn hạn.` };
    }
  },
  'growth': {
    title: 'Tăng trưởng GDP thực bình quân đầu người',
    params: [
      { id: 'initialGdp', label: 'GDP/người ban đầu (USD)', unit: '', min: 1000, max: 10000, step: 500, default: 3000 },
      { id: 'growthRate', label: 'Tăng trưởng thực bình quân (%/năm)', unit: '%', min: 0, max: 10, step: 0.5, default: 5 },
      { id: 'years', label: 'Số năm', unit: '', min: 0, max: 50, step: 1, default: 20 }
    ],
    build(values, r) {
      const chart = lineChart({ xLabel: 'Năm', yLabel: 'GDP/người (USD)', xMax: 50, yMax: Math.max(1000, r.path[50].value * 1.05), series: [{ name: `GDP/người tăng ${round(r.growthRate, 1)}%/năm`, color: COLORS.eq, points: r.path.map(point => [point.year, point.value]) }], markers: [{ x: r.years, y: r.finalGdp, label: `Năm ${r.years}: ${round(r.finalGdp, 0)} USD` }] });
      const doubling = r.doublingYearsApprox ? `Quy tắc 70 cho thấy GDP/người tăng gấp đôi sau khoảng ${round(r.doublingYearsApprox, 1)} năm (chính xác ${round(r.doublingYearsExact, 1)} năm).` : 'Với tăng trưởng 0%, GDP/người không bao giờ tăng gấp đôi.';
      return { chart, outputs: [{ label: 'GDP/người sau kỳ hạn', value: `${round(r.finalGdp, 0)} USD` }, { label: 'Tăng trưởng tích lũy', value: `${round(r.totalGrowth, 1)}%` }, { label: 'Thời gian tăng gấp đôi (quy tắc 70)', value: r.doublingYearsApprox ? `${round(r.doublingYearsApprox, 1)} năm` : 'Không xác định' }, { label: 'Thời gian tăng gấp đôi (chính xác)', value: r.doublingYearsExact ? `${round(r.doublingYearsExact, 1)} năm` : 'Không xác định' }], explanation: `Từ ${numberLabel(r.initialGdp, 0)} USD, tăng trưởng ${round(r.growthRate, 1)}%/năm trong ${r.years} năm cho GDP/người ${round(r.finalGdp, 0)} USD (tăng ${round(r.totalGrowth, 1)}%). ${doubling} Khác biệt nhỏ trong tốc độ tăng trưởng được nhân lên rất lớn qua nhiều thập kỷ.` };
    }
  },
  'exchange-rate': {
    title: 'Tỷ giá thực và xuất khẩu ròng',
    params: [
      { id: 'nominalRate', label: 'Tỷ giá danh nghĩa E (VND/USD)', unit: '', min: 20000, max: 28000, step: 500, default: 24000 },
      { id: 'domesticPrice', label: 'Mức giá trong nước P (chỉ số)', unit: '', min: 100, max: 140, step: 5, default: 120 },
      { id: 'foreignPrice', label: 'Mức giá nước ngoài P* (chỉ số)', unit: '', min: 100, max: 130, step: 5, default: 110 }
    ],
    build(values, r) {
      const points = Array.from({ length: 17 }, (_, index) => {
        const e = 20000 + index * 500;
        const real = e * r.foreignPrice / r.domesticPrice;
        const delta = real - r.baseRealRate;
        return [e, (60 + 0.002 * delta) - (70 - 0.002 * delta)];
      });
      const chart = lineChart({ xLabel: 'Tỷ giá danh nghĩa E (VND/USD)', yLabel: 'Xuất khẩu ròng (tỷ USD)', xMin: 20000, xMax: 28000, yMin: -45, yMax: 25, xTickDigits: 0, series: [{ name: 'Xuất khẩu ròng NX', color: COLORS.demand, points }], markers: [{ x: r.nominalRate, y: r.netExports, label: `NX = ${round(r.netExports, 1)}`, color: r.netExports >= 0 ? COLORS.eq : COLORS.red }] });
      const currency = r.currencyStatus === 'real-depreciation' ? 'đồng tiền thực tế yếu hơn so với mốc' : r.currencyStatus === 'real-appreciation' ? 'đồng tiền thực tế mạnh hơn so với mốc' : 'tỷ giá thực gần mốc';
      return { chart, outputs: [{ label: 'Tỷ giá danh nghĩa', value: `${numberLabel(r.nominalRate, 0)} VND/USD` }, { label: 'Tỷ giá thực E×P*/P', value: `${numberLabel(r.realRate, 0)}` }, { label: 'Xuất khẩu X', value: `${round(r.exportsValue, 1)} tỷ USD` }, { label: 'Nhập khẩu M', value: `${round(r.importsValue, 1)} tỷ USD` }, { label: 'Xuất khẩu ròng NX', value: `${r.netExports >= 0 ? '+' : ''}${round(r.netExports, 1)} tỷ USD` }, { label: 'Cán cân thương mại', value: r.status === 'surplus' ? 'Thặng dư' : r.status === 'deficit' ? 'Thâm hụt' : 'Cân bằng' }], explanation: `Tỷ giá thực = E × P*/P = ${numberLabel(r.nominalRate, 0)} × ${round(r.foreignPrice, 0)}/${round(r.domesticPrice, 0)} = ${numberLabel(r.realRate, 0)}. So với mốc ${numberLabel(r.baseRealRate, 0)}, ${currency}. Khi tỷ giá thực tăng (VND yếu hơn), hàng Việt Nam rẻ hơn tương đối với người nước ngoài nên xuất khẩu tăng lên ${round(r.exportsValue, 1)} tỷ USD, nhập khẩu giảm còn ${round(r.importsValue, 1)} tỷ USD; NX = ${round(r.netExports, 1)} tỷ USD (${r.status === 'surplus' ? 'thặng dư thương mại' : r.status === 'deficit' ? 'thâm hụt thương mại' : 'cân bằng'}).` };
    }
  },
  'real-interest': {
    title: 'Lãi suất thực và sức mua',
    params: [
      { id: 'nominalRate', label: 'Lãi suất danh nghĩa (%/năm)', unit: '%', min: 0, max: 15, step: 0.5, default: 9 },
      { id: 'inflationRate', label: 'Tỷ lệ lạm phát (%/năm)', unit: '%', min: 0, max: 12, step: 0.5, default: 5 }
    ],
    build(values, r) {
      const chart = barChart({ yLabel: 'Triệu đồng (tiền gốc 100 triệu)', bars: [{ label: 'Tiền gốc', value: 100, color: COLORS.grey }, { label: 'Sau 1 năm (danh nghĩa)', value: r.nominalFuture, color: COLORS.supply }, { label: 'Sức mua thực tế', value: r.realFuture, color: COLORS.demand }] });
      return { chart, outputs: [{ label: 'Lãi suất thực chính xác', value: `${round(r.exact, 2)}%` }, { label: 'Lãi suất thực xấp xỉ i − π', value: `${round(r.approximate, 2)}%` }, { label: 'Số tiền sau 1 năm (danh nghĩa)', value: `${round(r.nominalFuture, 2)} triệu đồng` }, { label: 'Sức mua tương đương giá gốc', value: `${round(r.realFuture, 2)} triệu đồng` }, { label: 'Lợi tức thực', value: `${round(r.realGain, 2)} triệu đồng` }], explanation: `Gửi 100 triệu với lãi suất danh nghĩa ${round(r.nominalRate, 1)}% một năm, sau 1 năm nhận ${round(r.nominalFuture, 2)} triệu. Nếu lạm phát ${round(r.inflationRate, 1)}%, số tiền đó chỉ mua được lượng hàng tương đương ${round(r.realFuture, 2)} triệu ở giá gốc. Lãi suất thực chính xác = (1 + i)/(1 + π) − 1 = ${round(r.exact, 2)}%; xấp xỉ i − π = ${round(r.approximate, 2)}%. ${r.exact < 0 ? 'Lãi suất thực âm: gửi tiết kiệm mất sức mua.' : 'Lãi suất thực dương: người gửi tiền được đền bù cho lạm phát.'}` };
    }
  }
};

function marketShiftMeta(title) {
  return {
    title,
    params: [
      { id: 'price', label: 'Giá P (nghìn đồng)', unit: '', min: 0, max: 50, step: 1, default: 20 },
      { id: 'demandShift', label: 'Dịch chuyển cầu (đơn vị)', unit: '', min: -20, max: 20, step: 5, default: 0 },
      { id: 'supplyShift', label: 'Dịch chuyển cung (đơn vị)', unit: '', min: -20, max: 20, step: 5, default: 0 }
    ],
    build(values, r) {
      const a = 100 + r.demandShift, c = 20 + r.supplyShift;
      const chart = lineChart({
        xLabel: 'Q (sản phẩm)', yLabel: 'P (nghìn đồng)', xMax: 140, yMax: 60,
        series: [
          { name: `Cầu Qd = ${a} − 2P`, color: COLORS.demand, points: [[a, 0], [Math.max(0, a - 100), 50]] },
          { name: `Cung Qs = ${c} + 2P`, color: COLORS.supply, points: [[c, 0], [c + 100, 50]] }
        ],
        markers: [
          { x: r.equilibrium.quantity, y: r.equilibrium.price, label: `E* (${round(r.equilibrium.quantity, 1)}; ${round(r.equilibrium.price, 1)})` },
          { x: r.quantityDemanded, y: r.price, label: `Qd = ${round(r.quantityDemanded, 0)}`, color: COLORS.demand },
          { x: r.quantitySupplied, y: r.price, label: `Qs = ${round(r.quantitySupplied, 0)}`, color: COLORS.supply }
        ]
      });
      const state = r.state === 'equilibrium' ? 'Cân bằng' : r.state === 'shortage' ? `Thiếu hụt ${round(r.shortage, 0)}` : `Dư thừa ${round(r.surplus, 0)}`;
      return {
        chart,
        outputs: [{ label: 'Qd', value: round(r.quantityDemanded, 0) }, { label: 'Qs', value: round(r.quantitySupplied, 0) }, { label: 'Trạng thái', value: state }, { label: 'Giá cân bằng P*', value: round(r.equilibrium.price, 2) }, { label: 'Lượng cân bằng Q*', value: round(r.equilibrium.quantity, 2) }],
        explanation: `Cầu dịch ${r.demandShift > 0 ? `phải ${round(r.demandShift, 0)}` : r.demandShift < 0 ? `trái ${round(Math.abs(r.demandShift), 0)}` : 'không dịch'}, cung dịch ${r.supplyShift > 0 ? `phải ${round(r.supplyShift, 0)}` : r.supplyShift < 0 ? `trái ${round(Math.abs(r.supplyShift), 0)}` : 'không dịch'}. Cân bằng mới: P* = ${round(r.equilibrium.price, 2)}, Q* = ${round(r.equilibrium.quantity, 2)}. Tại mức giá đang chọn P = ${round(r.price, 0)}, thị trường ở trạng thái: ${state.toLowerCase()}.`
      };
    }
  };
}

function classifyMarkup(sim, options = {}) {
  const config = sim.config || {};
  const categories = config.categories || [];
  const items = config.items || [];
  const anchorId = options.anchorId || 'lesson-simulation';
  return `<section class="lesson-simulation" id="${escape(anchorId)}" data-sim-type="classify"><p class="eyebrow">Hoạt động tương tác</p><h3>${escape(config.title || 'Phân loại tình huống')}</h3><p class="sim-question">${escape(sim.question || '')}</p><ol class="sim-classify-list">${items.map((item, index) => `<li data-classify-item="${index}"><p>${escape(item.text)}</p><div class="sim-classify-actions">${categories.map((category, categoryIndex) => `<button type="button" class="button button-ghost" data-classify-choice="${index}:${categoryIndex}">${escape(category)}</button>`).join('')}</div><p class="sim-classify-feedback" data-classify-feedback="${index}" aria-live="polite"></p></li>`).join('')}</ol><p class="sim-classify-score" data-classify-score>Đã trả lời 0/${items.length} tình huống.</p><p class="simulation-assumption">Giả định: các tình huống được xây dựng giả định phục vụ học tập.</p></section>`;
}

function gameMarkup(sim, options = {}) {
  const config = sim.config || {};
  const rows = config.rows || ['Giữ giá cao', 'Giảm giá'];
  const cols = config.cols || ['Giữ giá cao', 'Giảm giá'];
  const payoffs = config.payoffs || [[[12, 12], [4, 16]], [[16, 4], [7, 7]]];
  const unit = config.unit || 'triệu đồng lợi nhuận/tháng';
  const anchorId = options.anchorId || 'lesson-simulation';
  const prefix = options.prefix || 'sim';
  const selectAId = `${prefix}-game-a`;
  const selectBId = `${prefix}-game-b`;
  return `<section class="lesson-simulation" id="${escape(anchorId)}" data-sim-type="game-theory"><p class="eyebrow">Hoạt động tương tác</p><h3>${escape(config.title || 'Ma trận lợi ích 2×2')}</h3><p class="sim-question">${escape(sim.question || '')}</p><div class="sim-game-grid" role="table" aria-label="Ma trận lợi ích">${rows.map((row, rowIndex) => `<div class="sim-game-row">${cols.map((col, colIndex) => { const payoff = payoffs[rowIndex][colIndex]; return `<div class="sim-game-cell" data-game-row="${rowIndex}" data-game-col="${colIndex}"><span>Quán A: ${escape(row)} · Quán B: ${escape(col)}</span><strong>(${escape(payoff[0])}; ${escape(payoff[1])})</strong></div>`; }).join('')}</div>`).join('')}</div><div class="sim-game-controls"><label for="${escape(selectAId)}">Lựa chọn của quán A</label><select class="select-field" id="${escape(selectAId)}" data-sim-game-select="a">${rows.map((row, index) => `<option value="${index}">${escape(row)}</option>`).join('')}</select><label for="${escape(selectBId)}">Lựa chọn của quán B</label><select class="select-field" id="${escape(selectBId)}" data-sim-game-select="b">${cols.map((col, index) => `<option value="${index}">${escape(col)}</option>`).join('')}</select></div><div class="lesson-sim-results" data-sim-results></div><p class="lesson-sim-explanation" id="${escape(prefix)}-explanation" data-sim-explanation aria-live="polite"></p><p class="simulation-assumption">Đơn vị: ${escape(unit)}. Giả định mỗi quán chỉ quan tâm lợi nhuận của mình và biết lợi ích của đối thủ.</p></section>`;
}

export function simulationMarkup(sim, options = {}) {
  if (!sim || !sim.type) return '';
  if (sim.type === 'classify') return classifyMarkup(sim, options);
  if (sim.type === 'game-theory') return gameMarkup(sim, options);
  const meta = SIM_META[sim.type];
  if (!meta) return '';
  const anchorId = options.anchorId || 'lesson-simulation';
  const prefix = options.prefix || 'sim';
  const config = sim.config || {};
  const values = {};
  meta.params.forEach(param => { values[param.id] = param.default; });
  const overrides = config.defaults || config;
  meta.params.forEach(param => { if (Object.prototype.hasOwnProperty.call(overrides, param.id)) values[param.id] = overrides[param.id]; });
  return `<section class="lesson-simulation" id="${escape(anchorId)}" data-sim-type="${escape(sim.type)}"><p class="eyebrow">Mô phỏng tương tác</p><h3>${escape(meta.title)}</h3><p class="sim-question">${escape(sim.question || '')}</p><div class="sim-controls">${controlsMarkup(meta.params, values, prefix)}</div><div class="sim-chart" data-sim-chart></div><div class="lesson-sim-results" data-sim-results></div><p class="lesson-sim-explanation" id="${escape(prefix)}-explanation" data-sim-explanation aria-live="polite"></p><button class="button button-ghost" type="button" data-sim-reset>Đặt lại</button><p class="simulation-assumption">Giả định: ${escape(sim.assumptions || 'Các yếu tố khác được giữ nguyên; số liệu là giả định phục vụ học tập.')}</p></section>`;
}

export function setupLessonSimulation(sim, rootElement) {
  const root = rootElement || document.querySelector('#lesson-simulation');
  if (!root || !sim) return;
  if (sim.type === 'classify') { setupClassify(root, sim); return; }
  if (sim.type === 'game-theory') { setupGame(root, sim); return; }
  const meta = SIM_META[sim.type];
  const compute = SIMULATION_CALCULATORS[sim.type];
  if (!meta || !compute) return;
  const config = sim.config || {};
  const initialValues = {};
  meta.params.forEach(param => { initialValues[param.id] = param.default; });
  const overrides = config.defaults || config;
  meta.params.forEach(param => { if (Object.prototype.hasOwnProperty.call(overrides, param.id)) initialValues[param.id] = overrides[param.id]; });
  const values = { ...initialValues };
  const chartTarget = root.querySelector('[data-sim-chart]');
  const resultsTarget = root.querySelector('[data-sim-results]');
  const explanationTarget = root.querySelector('[data-sim-explanation]');
  const update = () => {
    meta.params.forEach(param => {
      const input = root.querySelector(`[data-sim-input="${param.id}"]`);
      if (!input) return;
      values[param.id] = param.type === 'select' ? input.value : Number(input.value);
      const output = root.querySelector(`[data-sim-output="${param.id}"]`);
      if (output) output.textContent = `${round(values[param.id], param.step < 1 ? 2 : 0)}${param.unit || ''}`;
    });
    try {
      const payload = meta.computePayload ? meta.computePayload(values) : { ...values };
      const result = compute(payload);
      const built = meta.build(values, result, sim);
      chartTarget.innerHTML = built.chart || '';
      resultsTarget.innerHTML = built.outputs.map(item => `<span>${escape(item.label)} <strong>${escape(item.value)}</strong></span>`).join('');
      explanationTarget.textContent = built.explanation || '';
    } catch (error) {
      resultsTarget.innerHTML = `<span>${escape(error.message)}</span>`;
      explanationTarget.textContent = '';
    }
  };
  root.querySelectorAll('[data-sim-input]').forEach(input => input.addEventListener('input', update));
  root.querySelector('[data-sim-reset]')?.addEventListener('click', () => { Object.assign(values, initialValues); meta.params.forEach(param => { const input = root.querySelector(`[data-sim-input="${param.id}"]`); if (input) input.value = values[param.id]; }); update(); });
  update();
}

function setupClassify(root, sim) {
  const config = sim.config || {};
  const items = config.items || [];
  const answered = new Map();
  const scoreLabel = root.querySelector('[data-classify-score]');
  const refreshScore = () => {
    const correct = [...answered.values()].filter(Boolean).length;
    if (scoreLabel) scoreLabel.textContent = `Đúng ${correct}/${items.length} tình huống đã trả lời (${answered.size}/${items.length} đã làm).`;
  };
  root.querySelectorAll('[data-classify-choice]').forEach(button => button.addEventListener('click', () => {
    const [itemIndex, categoryIndex] = button.dataset.classifyChoice.split(':').map(Number);
    const item = items[itemIndex];
    const feedback = root.querySelector(`[data-classify-feedback="${itemIndex}"]`);
    const correct = categoryIndex === item.category;
    if (!answered.has(itemIndex) || answered.get(itemIndex) === false) answered.set(itemIndex, correct);
    button.disabled = true;
    feedback.textContent = `${correct ? 'Chính xác.' : `Chưa đúng — đáp án phù hợp là "${(config.categories || [])[item.category]}".`} ${item.explanation || ''}`;
    feedback.style.color = correct ? '#15803d' : '#b91c1c';
    refreshScore();
  }));
  refreshScore();
}

function setupGame(root, sim) {
  const config = sim.config || {};
  const rows = config.rows || ['Giữ giá cao', 'Giảm giá'];
  const cols = config.cols || ['Giữ giá cao', 'Giảm giá'];
  const payoffs = config.payoffs || [[[12, 12], [4, 16]], [[16, 4], [7, 7]]];
  const nash = config.nash || [1, 1];
  const selectA = root.querySelector('[data-sim-game-select="a"]');
  const selectB = root.querySelector('[data-sim-game-select="b"]');
  if (!selectA || !selectB) return;
  const results = root.querySelector('[data-sim-results]');
  const explanation = root.querySelector('[data-sim-explanation]');
  const update = () => {
    const a = Number(selectA.value), b = Number(selectB.value);
    const payoff = payoffs[a][b];
    root.querySelectorAll('.sim-game-cell').forEach(cell => { cell.classList.toggle('sim-game-cell-choosen', Number(cell.dataset.gameRow) === a && Number(cell.dataset.gameCol) === b); });
    results.innerHTML = `<span>Quán A: <strong>${escape(rows[a])}</strong> → <strong>${escape(payoff[0])}</strong> triệu</span><span>Quán B: <strong>${escape(cols[b])}</strong> → <strong>${escape(payoff[1])}</strong> triệu</span>`;
    if (a === nash[0] && b === nash[1]) explanation.textContent = 'Đây là cân bằng Nash: với lựa chọn của đối thủ, không quán nào muốn đơn phương đổi chiến lược. Cả hai cùng thua thiệt so với hợp tác giữ giá cao — đó là thế lưỡng nan của người tù.';
    else explanation.textContent = `Kết quả hiện tại (${payoff[0]}; ${payoff[1]}). Hãy tự hỏi: nếu quán kia giữ lựa chọn này, mình có muốn đổi chiến lược để lợi nhuận cao hơn không? Nếu cả hai đều không muốn đổi, đó là cân bằng Nash.`;
  };
  selectA.addEventListener('change', update);
  selectB.addEventListener('change', update);
  update();
}
