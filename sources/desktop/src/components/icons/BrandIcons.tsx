/**
 * Brand icon set for Gold Inventory — "engraved line + offset gold" style.
 *
 * Each icon is a monoline ink drawing (like a jeweller's catalogue engraving) printed over
 * a flat gold shape that is deliberately mis-registered (shifted down-right), as in
 * screen printing. No gradients, no gloss, no sparkles.
 *
 * Style rules (keep new icons consistent):
 * - 48×48 grid, artwork inside ~4..44.
 * - Ink: navy, stroke 2.2, round caps and joins, no fill (or PAPER where a shape must hide what is behind it).
 * - Gold: flat fill inside <Gold>, which shifts it by OFFSET. Usually the main shape of the icon, sometimes a stroke.
 * - One idea per icon; at most ~6 ink paths.
 */
import type { ReactNode, SVGProps } from "react";

export const INK = "#13294B";
export const GOLD = "#E2B04A";
export const PAPER = "#FFFDF8";
const OFFSET = 2.4;

export interface BrandIconProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  size?: number;
  /** Accepted for drop-in compatibility with lucide icons; ignored. */
  strokeWidth?: number;
}

function Svg({ size = 32, strokeWidth: _sw, children, ...rest }: BrandIconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      stroke={INK}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** The mis-registered gold layer. Children are filled gold unless they set their own stroke. */
function Gold({ children }: { children: ReactNode }) {
  return (
    <g transform={`translate(${OFFSET} ${OFFSET})`} fill={GOLD} stroke="none">
      {children}
    </g>
  );
}

/** Ingot (trapezoid) outline: bottom edge at y + h. */
const ingot = (x: number, y: number, w: number, h: number) => `M${x} ${y + h}h${w}l-${h * 0.42} -${h}h-${w - h * 0.84}z`;

function gearPath(cx: number, cy: number, rOut: number, rIn: number, teeth: number) {
  const pts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  const pt = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    pts.push(pt(rIn, a - step * 0.5), pt(rIn, a - step * 0.27), pt(rOut, a - step * 0.16), pt(rOut, a + step * 0.16), pt(rIn, a + step * 0.27));
  }
  return `M${pts.join("L")}z`;
}

/* ---------- sales ---------- */

const BAG = "M11 17h26l-1.8 24H12.8z";
/** Mua bán: shopping bag with an ingot. */
export const IconSales = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={BAG} />
    </Gold>
    <path d={BAG} />
    <path d="M18 17v-3.5a6 6 0 0 1 12 0V17" />
    <path d={ingot(17.5, 28.5, 13, 6.5)} />
    <path d="M15 21.5h18" strokeWidth={1.2} />
  </Svg>
);

const W_A = ingot(5.5, 29, 18, 8);
const W_B = ingot(24.5, 29, 18, 8);
const W_C = ingot(15, 21, 18, 8);
/** Bán buôn: a stack of ingots on a pallet. */
export const IconWholesale = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={W_A} />
      <path d={W_B} />
    </Gold>
    <path d={W_A} />
    <path d={W_B} />
    {/* top ingot sits in front: paper hides the bars behind it */}
    <path d={W_C} fill={PAPER} stroke="none" />
    <Gold>
      <path d={W_C} />
    </Gold>
    <path d={W_C} />
    <path d="M4 41h40M9 41v3M24 41v3M39 41v3" />
  </Svg>
);

/** Đặt hàng: clipboard checklist with a "+" seal. */
export const IconOrders = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <rect x={8} y={8} width={26} height={34} rx={3} />
    </Gold>
    <rect x={8} y={8} width={26} height={34} rx={3} />
    <rect x={15} y={4.5} width={12} height={6.5} rx={2} fill={PAPER} />
    <path d="M13.5 18.5l1.6 1.6 2.6-2.8M21 18.5h8M13.5 25.5l1.6 1.6 2.6-2.8M21 25.5h8M21 32.5h5" />
    <circle cx={36} cy={36} r={7.5} fill={PAPER} />
    <path d="M36 32.5v7M32.5 36h7" />
  </Svg>
);

const BB_ARC = "M10.5 15.5A16 16 0 1 1 8.6 29.5";
const BB_INGOT = ingot(15.5, 21, 17, 8.5);
/** Hồi hàng: loop arrow bringing an ingot back. */
export const IconBuyback = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={BB_INGOT} />
      <path d={BB_ARC} fill="none" stroke={GOLD} strokeWidth={3.6} />
    </Gold>
    <path d={BB_ARC} />
    <path d="M4.5 10.5l6 5 5-6.5" />
    <path d={BB_INGOT} />
  </Svg>
);

const RT_TOP = "M8 16h30M31 9l7 7-7 7";
const RT_BOT = "M40 32H10M17 25l-7 7 7 7";
/** Đổi trả hàng: two opposite arrows. */
export const IconReturns = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={RT_BOT} fill="none" stroke={GOLD} strokeWidth={4.4} strokeLinecap="round" strokeLinejoin="round" />
    </Gold>
    <path d={RT_TOP} />
    <path d={RT_BOT} />
  </Svg>
);

const CU_BACK = "M31 9.5a5.5 5.5 0 1 1 0 11a5.5 5.5 0 1 1 0-11zM21 38a10 10 0 0 1 20 0z";
/** Khách hàng: two people. */
export const IconCustomers = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={CU_BACK} />
    </Gold>
    <path d={CU_BACK} />
    <circle cx={18.5} cy={18} r={7} fill={PAPER} />
    <path d="M5.5 41a13 12 0 0 1 26 0z" fill={PAPER} />
  </Svg>
);

/* ---------- warehouse ---------- */

/** In lại tem: printer feeding out a tag. */
export const IconRelabel = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <rect x={5} y={15} width={38} height={17} rx={3} />
    </Gold>
    <rect x={14} y={5} width={20} height={10} rx={1.5} />
    <rect x={5} y={15} width={38} height={17} rx={3} />
    <circle cx={37} cy={21} r={1.4} fill={INK} stroke="none" />
    <rect x={15} y={27} width={18} height={15} rx={1.5} fill={PAPER} />
    <path d="M10 27h28" />
    <path d="M19 32v6M22 32v6M26 32v6M29 32v6" strokeWidth={1.6} strokeLinecap="butt" />
  </Svg>
);

const HOUSE = "M7 21 24 10l17 11v20a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z";
/** Nhập kho: arrow going down into the warehouse. */
export const IconReceipts = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={HOUSE} />
    </Gold>
    <path d={HOUSE} />
    <path d="M4 22.5 24 9.5l20 13" />
    <path d="M24 17v14M18.5 25.5 24 31l5.5-5.5" />
  </Svg>
);

/** Xuất kho: arrow coming up out of the warehouse. */
export const IconIssues = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={HOUSE} />
    </Gold>
    <path d={HOUSE} />
    <path d="M4 22.5 24 9.5l20 13" />
    <path d="M24 33V18M18.5 23.5 24 18l5.5 5.5" />
  </Svg>
);

const TRUCK = "M6 12h23a2 2 0 0 1 2 2v19H6zM31 18h6.5l5.5 7v8H31z";
/** Chuyển kho: truck with speed lines. */
export const IconTransfer = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={TRUCK} />
    </Gold>
    <path d={TRUCK} />
    <path d="M34 21h3l3 4h-6z" strokeWidth={1.4} />
    <path d="M1.5 17h2.5M0.5 23h3.5M1.5 29h2.5" />
    <path d={ingot(11, 24, 14, 6)} strokeWidth={1.6} />
    <circle cx={13} cy={35} r={4} fill={PAPER} />
    <circle cx={37} cy={35} r={4} fill={PAPER} />
  </Svg>
);

const ST_INGOT = ingot(5, 31, 24, 10);
/** Kiểm kho: magnifier checking an ingot. */
export const IconStocktake = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={ST_INGOT} />
    </Gold>
    <path d={ST_INGOT} />
    <circle cx={29} cy={18} r={10.5} fill={PAPER} />
    <path d="M36.5 25.5 43 32" strokeWidth={4.2} />
    <path d="M24.5 18l3 3 6-6.2" />
    <path d="M22.5 14a7.5 7.5 0 0 1 3.5-3.4" strokeWidth={1.2} />
  </Svg>
);

const SK_I1 = ingot(23, 14.5, 14, 7.5);
const SK_I2 = ingot(10, 31.5, 13, 7.5);
const SK_I3 = ingot(25, 31.5, 13, 7.5);
/** Tồn kho: shelf with a box and ingots. */
export const IconStock = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={SK_I1} />
      <path d={SK_I2} />
      <path d={SK_I3} />
    </Gold>
    <path d="M6 5v38M42 5v38M6 22h36M6 39h36" />
    <rect x={10} y={12} width={10} height={10} />
    <path d="M15 12v3.5" strokeWidth={1.4} />
    <path d={SK_I1} />
    <path d={SK_I2} />
    <path d={SK_I3} />
  </Svg>
);

const RING_BAND = "M13 31a11 11 0 1 0 22 0a11 11 0 1 0-22 0zM16.2 31a7.8 7.8 0 1 0 15.6 0a7.8 7.8 0 1 0-15.6 0z";
/** Danh mục hàng: ring set with a faceted stone. */
export const IconProducts = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={RING_BAND} fillRule="evenodd" />
    </Gold>
    <circle cx={24} cy={31} r={11} />
    <circle cx={24} cy={31} r={7.8} strokeWidth={1.2} />
    <path d="M17 5h14l5 7-12 13-12-13z" fill={PAPER} />
    <path d="M12 12h24M20 12l4 13 4-13M17 5l3 7 4-7 4 7 3-7" strokeWidth={1.2} />
  </Svg>
);

/* ---------- finance ---------- */

/** Thu chi: wallet with a banknote. */
export const IconCashbook = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <rect x={10} y={5.5} width={22} height={13} rx={1.5} transform="rotate(-8 21 12)" />
    </Gold>
    <rect x={10} y={5.5} width={22} height={13} rx={1.5} transform="rotate(-8 21 12)" />
    <rect x={5} y={14} width={36} height={28} rx={4} fill={PAPER} />
    <path d="M5 21h36" strokeWidth={1.4} />
    <rect x={29} y={25} width={15} height={10} rx={3} fill={PAPER} />
    <circle cx={34.5} cy={30} r={1.6} fill={INK} stroke="none" />
  </Svg>
);

/** BC Chốt ca: report sheet with a clock. */
export const IconShiftReport = (p: BrandIconProps) => (
  <Svg {...p}>
    <path d="M10 5h17l10 10v26a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
    <path d="M27 5v10h10" />
    <path d="M13 20h12M13 26h8M13 32h5" />
    <circle cx={34} cy={34} r={10.2} fill={PAPER} stroke="none" />
    <Gold>
      <circle cx={34} cy={34} r={9} />
    </Gold>
    <circle cx={34} cy={34} r={9} />
    <path d="M34 29.5V34l3 2" />
  </Svg>
);

/** Báo cáo: bar chart. */
export const IconReports = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <rect x={32} y={8} width={8} height={33} />
    </Gold>
    <rect x={8} y={26} width={8} height={15} />
    <rect x={20} y={17} width={8} height={24} />
    <rect x={32} y={8} width={8} height={33} />
    <path d="M4 41h40" />
  </Svg>
);

const LG_SHEET = "M10 5h28a3 3 0 0 1 3 3v32a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z";
/** Tài khoản kế toán: a T-account (debit | credit) on a ledger sheet. */
export const IconLedger = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={LG_SHEET} />
    </Gold>
    <path d={LG_SHEET} />
    <path d="M17 11.5h14" strokeWidth={1.6} />
    <path d="M11.5 18h25M24 18v20" strokeWidth={2.6} />
    <path d="M13.5 24.5h7M13.5 30h5M27.5 24.5h7M27.5 30h5" strokeWidth={1.6} />
  </Svg>
);

/* ---------- system ---------- */

/** Tổng quan: dashboard tiles. */
export const IconOverview = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <rect x={25} y={6} width={17} height={10} rx={2} />
      <rect x={6} y={29} width={15} height={13} rx={2} />
    </Gold>
    <rect x={6} y={6} width={15} height={19} rx={2} />
    <rect x={25} y={6} width={17} height={10} rx={2} />
    <rect x={25} y={20} width={17} height={22} rx={2} />
    <rect x={6} y={29} width={15} height={13} rx={2} />
    <path d="M9.5 20l3-3.5 2.5 2 3-4.5" strokeWidth={1.5} />
    <circle cx={33.5} cy={31} r={4.5} strokeWidth={1.5} />
  </Svg>
);

const PL_BOARD = "M5 7h38v28H5z";
/** Bảng giá: the shop's price board on its stand, buy/sell rows with up/down marks. */
export const IconPriceList = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={PL_BOARD} />
    </Gold>
    <path d={PL_BOARD} />
    <path d="M5 15h38" />
    <path d={ingot(19, 9.5, 10, 3.5)} strokeWidth={1.4} />
    <path d="M10 22h12M10 29h12M34 22h5M34 29h5" strokeWidth={1.6} />
    <path d="M27 23.5l2.2-2.8 2.2 2.8M27 27.5l2.2 2.8 2.2-2.8" strokeWidth={1.6} />
    <path d="M13 35l-3 8M35 35l3 8" />
  </Svg>
);

const EM_BADGE = "M11 10h26a3 3 0 0 1 3 3v27a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3z";
/** Nhân viên: staff ID badge on a lanyard. */
export const IconEmployees = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={EM_BADGE} />
    </Gold>
    <path d={EM_BADGE} />
    <path d="M24 4v6M19.5 15h9" />
    <circle cx={24} cy={24} r={4.8} fill={PAPER} />
    <path d="M15.5 37.5a8.5 7.5 0 0 1 17 0z" fill={PAPER} />
  </Svg>
);

const WH_AWNING = "M7 8h34l3 9H4z";
/** Kho, quầy: shopfront with a striped awning and a display window. */
export const IconWarehouses = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={WH_AWNING} />
    </Gold>
    <path d="M8 21v21h32V21" />
    <path d={WH_AWNING} />
    <path d="M4 17a5 5 0 0 0 10 0a5 5 0 0 0 10 0a5 5 0 0 0 10 0a5 5 0 0 0 10 0" fill={PAPER} />
    <path d="M14 8l-2 9M24 8v9M34 8l2 9" strokeWidth={1.2} />
    <path d="M13 42V30h8v12M26 28h10v7H26z" />
  </Svg>
);

const SU_FACTORY = "M5 42V24l9 5.5V24l9 5.5V24l9 5.5V9h7v33z";
/** Nhà cung cấp: workshop with a sawtooth roof and chimney. */
export const IconSuppliers = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={SU_FACTORY} />
    </Gold>
    <path d={SU_FACTORY} />
    <path d="M3 42h42" />
    <path d="M10 35h4M18 35h4M26 35h4" strokeWidth={2.6} />
    <path d="M37 5.5c2-1.5 4-1.5 6 0" strokeWidth={1.4} />
  </Svg>
);

const AL_BOOK = "M9 6h25a3 3 0 0 1 3 3v32a3 3 0 0 1-3 3H9z";
/** Nhật ký thao tác: logbook with a clock (who did what, when). */
export const IconAuditLog = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={AL_BOOK} />
    </Gold>
    <path d={AL_BOOK} />
    <path d="M14 6v38" />
    <path d="M19 14h12M19 20h9M19 26h6" strokeWidth={1.6} />
    <circle cx={34} cy={34} r={10.2} fill={PAPER} stroke="none" />
    <circle cx={34} cy={34} r={9} />
    <path d="M34 29.5V34h4" />
  </Svg>
);

const BR_HQ = "M16 19V10.5l8-6 8 6V19z";
const BR_LEFT = "M4 43V33l8-6 8 6v10z";
const BR_RIGHT = "M28 43V33l8-6 8 6v10z";
/** Quản trị chi nhánh: head office linked down to two branch shops (an org chart of buildings). */
export const IconBranches = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={BR_HQ} />
      <path d={BR_LEFT} />
      <path d={BR_RIGHT} />
    </Gold>
    <path d={BR_HQ} />
    <path d={BR_LEFT} />
    <path d={BR_RIGHT} />
    <path d="M24 19v4M12 23h24M12 23v4M36 23v4" />
    <path d="M22 19v-5h4v5M10 43v-6h4v6M34 43v-6h4v6" strokeWidth={1.6} />
  </Svg>
);

/** Hình thức thanh toán: bank card in front of a bank building. */
export const IconPaymentMethods = (p: BrandIconProps) => (
  <Svg {...p}>
    <path d="M6 16 21 7l15 9M8 16v13M14 16v13M20 16v13M5 29h21" />
    <Gold>
      <rect x={18} y={22} width={25} height={18} rx={2.5} />
    </Gold>
    <rect x={18} y={22} width={25} height={18} rx={2.5} fill={PAPER} />
    <path d="M18 28h25" strokeWidth={2.6} />
    <path d="M23 35h6" strokeWidth={1.6} />
  </Svg>
);

const GEAR = gearPath(24, 24, 19, 14.5, 8);
/** Hệ thống / Cài đặt: gear. */
export const IconSettings = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={GEAR} />
    </Gold>
    <path d={GEAR} />
    <circle cx={24} cy={24} r={6} fill={PAPER} />
  </Svg>
);

/* ---------- titlebar tools (assistant, messages, notifications, help) ---------- */

/** Trợ lý AI: đầu robot. */
export const IconAssistant = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <rect x={10} y={15} width={28} height={23} rx={6} />
    </Gold>
    <rect x={10} y={15} width={28} height={23} rx={6} />
    <path d="M24 15V9" />
    <circle cx={24} cy={7.5} r={2} />
    <circle cx={18.5} cy={25} r={2.4} fill={PAPER} />
    <circle cx={29.5} cy={25} r={2.4} fill={PAPER} />
    <path d="M19.5 32h9M6 24v7M42 24v7" />
  </Svg>
);

/** Tin nhắn: bong bóng hội thoại. */
const BUBBLE = "M9 11h30a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H21l-8 7v-7H9a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3z";
export const IconMessages = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={BUBBLE} />
    </Gold>
    <path d={BUBBLE} />
    <circle cx={16} cy={22} r={1.6} fill={INK} stroke="none" />
    <circle cx={24} cy={22} r={1.6} fill={INK} stroke="none" />
    <circle cx={32} cy={22} r={1.6} fill={INK} stroke="none" />
  </Svg>
);

/** Thông báo: chuông. */
const BELL = "M24 7a10 10 0 0 0-10 10v8l-4 7h28l-4-7v-8A10 10 0 0 0 24 7z";
export const IconNotifications = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <path d={BELL} />
    </Gold>
    <path d={BELL} />
    <path d="M20 36a4 4 0 0 0 8 0" />
  </Svg>
);

/** Trợ giúp: dấu hỏi trong vòng tròn. */
export const IconHelp = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <circle cx={24} cy={24} r={17} />
    </Gold>
    <circle cx={24} cy={24} r={17} />
    <path d="M19 19.5a5 5 0 1 1 7 4.6c-1.3.6-2 1.6-2 3V28" />
    <circle cx={24} cy={33} r={1.5} fill={INK} stroke="none" />
  </Svg>
);

/* ---------- sales screen tiles ---------- */

/** Quick-add tile (bought-in gold): a plain band ring seen at an angle. */
export const IconRing = (p: BrandIconProps) => (
  <Svg {...p}>
    <Gold>
      <ellipse cx={24} cy={26} rx={16} ry={10} />
    </Gold>
    <ellipse cx={24} cy={26} rx={16} ry={10} />
    <ellipse cx={24} cy={23.5} rx={11} ry={5.5} fill={PAPER} />
    <path d="M8 26v-2.5M40 26v-2.5" strokeWidth={1.4} />
  </Svg>
);


/* ---------- brand mark ---------- */

const LOGO_INGOT = ingot(12.5, 25, 23, 9.5);
/** Logo: an ingot with a check mark inside a double ring (a stamped seal). */
export const LogoMark = (p: BrandIconProps) => (
  <Svg {...p}>
    <circle cx={24} cy={24} r={20.5} />
    <circle cx={24} cy={24} r={17.2} strokeWidth={1.1} />
    <Gold>
      <path d={LOGO_INGOT} />
    </Gold>
    <path d={LOGO_INGOT} />
    <path d="M18.5 17.5l3.8 3.8 7.4-7.6" strokeWidth={2.6} />
  </Svg>
);
