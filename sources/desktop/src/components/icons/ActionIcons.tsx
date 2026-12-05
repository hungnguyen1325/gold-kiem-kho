/**
 * Toolbar icons (sales screen action bar): the brand "engraved line + offset gold" style of
 * BrandIcons.tsx, redrawn on a 24×24 grid so they stay crisp at 16–20 px.
 *
 * Style rules:
 * - Ink: stroke 1.7, round caps and joins, no fill (or PAPER where a shape must hide what is behind it).
 * - Gold: one flat accent shape per icon inside <Accent>, shifted down-right like a mis-registered print.
 * - `ink` / `accent` override the two colors (e.g. on a gold button the accent becomes paper).
 */
import type { ReactNode, SVGProps } from "react";
import { GOLD, INK, PAPER } from "./BrandIcons";

const OFFSET = 1.1;

export interface ActionIconProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  size?: number;
  ink?: string;
  accent?: string;
}

function Svg({ size = 18, ink = INK, accent = GOLD, children, ...rest }: ActionIconProps & { children: (accent: string) => ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke={ink}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      {...rest}
    >
      {children(accent)}
    </svg>
  );
}

/** The offset gold layer. Children are filled with the accent unless they set their own stroke. */
function Accent({ color, children }: { color: string; children: ReactNode }) {
  return (
    <g transform={`translate(${OFFSET} ${OFFSET})`} fill={color} stroke="none">
      {children}
    </g>
  );
}

const DOC = "M5.5 2.5h8l4 4v15h-12z";
const DOC_FOLD = "M13.5 2.5v4h4";

/** Thêm mới: a blank sheet with a gold seal carrying a plus (the seal is solid, so it reads on dark buttons too). */
export const IconActionNew = (p: ActionIconProps) => (
  <Svg {...p}>
    {(a) => (
      <>
        <path d={DOC} />
        <path d={DOC_FOLD} />
        <circle cx={16.5} cy={16.5} r={4.8} fill={a} />
        <path d="M16.5 14.3v4.4M14.3 16.5h4.4" strokeWidth={1.9} />
      </>
    )}
  </Svg>
);

/** Lưu: entering the invoice into the ledger: an arrow dropping into a gold tray. */
export const IconActionSave = (p: ActionIconProps) => (
  <Svg {...p}>
    {(a) => (
      <>
        <Accent color={a}>
          <path d="M3 14h18v6.5H3z" />
        </Accent>
        <path d="M3 14v6.5h18V14" />
        <path d="M3 14h4.5l1.5 2.5h6l1.5-2.5H21" />
        <path d="M12 2.5v10M8 8.5l4 4 4-4" />
      </>
    )}
  </Svg>
);

/** Tìm kiếm: a jeweller's loupe with a gold lens. */
export const IconActionSearch = (p: ActionIconProps) => (
  <Svg {...p}>
    {(a) => (
      <>
        <Accent color={a}>
          <circle cx={10} cy={10} r={6.5} />
        </Accent>
        <circle cx={10} cy={10} r={6.5} />
        <path d="M14.8 14.8l6 6" strokeWidth={2.4} />
        <path d="M7 8.2a3.3 3.3 0 0 1 3-2.2" strokeWidth={1.2} />
      </>
    )}
  </Svg>
);

/** Sửa hóa đơn: a gold pen writing on a sheet. */
export const IconActionEdit = (p: ActionIconProps) => (
  <Svg {...p}>
    {(a) => (
      <>
        <path d="M13 21.5H4.5v-19h8l3 3" />
        <path d="M7.5 9h5M7.5 12.5h3" strokeWidth={1.3} />
        <Accent color={a}>
          <path d="M19 6.5l2.5 2.5-8 8-3.5 1 1-3.5z" />
        </Accent>
        <path d="M19 6.5l2.5 2.5-8 8-3.5 1 1-3.5z" />
        <path d="M17.3 8.2l2.5 2.5" />
      </>
    )}
  </Svg>
);

/** In: a printer feeding a gold sheet. */
export const IconActionPrint = (p: ActionIconProps) => (
  <Svg {...p}>
    {(a) => (
      <>
        <Accent color={a}>
          <path d="M7 2.5h10v6H7z" />
        </Accent>
        <path d="M7 8.5v-6h10v6" />
        <path d="M6.5 17.5H4a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 4 8.5h16a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-2.5" />
        <path d="M6.5 14h11v7.5h-11z" fill={PAPER} />
        <path d="M9 17h6M9 19.2h4" strokeWidth={1.2} />
      </>
    )}
  </Svg>
);

/** Hóa đơn điện tử: a sheet with a gold lightning bolt. */
export const IconActionEInvoice = (p: ActionIconProps) => (
  <Svg {...p}>
    {(a) => (
      <>
        <path d={DOC} />
        <path d={DOC_FOLD} />
        <Accent color={a}>
          <path d="M12.5 8.5l-4.5 6h3.5l-1 5 4.5-6h-3.5z" />
        </Accent>
        <path d="M12.5 8.5l-4.5 6h3.5l-1 5 4.5-6h-3.5z" />
      </>
    )}
  </Svg>
);

/** Xuất nháp: a dashed (draft) sheet leaving with a gold arrow. */
export const IconActionDraft = (p: ActionIconProps) => (
  <Svg {...p}>
    {(a) => (
      <>
        <path d="M14 21.5H3.5v-19h8l4 4V10" strokeDasharray="2.6 2.4" />
        <Accent color={a}>
          <path d="M12 13.5h6v-2.5l4.5 4.5-4.5 4.5v-2.5h-6z" />
        </Accent>
        <path d="M12 13.5h6v-2.5l4.5 4.5-4.5 4.5v-2.5h-6z" />
      </>
    )}
  </Svg>
);

/** Xóa dòng: lines of a list, the gold one struck out. */
export const IconActionRemoveLine = (p: ActionIconProps) => (
  <Svg {...p}>
    {(a) => (
      <>
        <path d="M3 5h13M3 19h13" />
        <Accent color={a}>
          <rect x={2.5} y={9.5} width={12} height={5} rx={1} />
        </Accent>
        <rect x={2.5} y={9.5} width={12} height={5} rx={1} />
        <path d="M17.5 9.5l5 5M22.5 9.5l-5 5" />
      </>
    )}
  </Svg>
);

/** Bỏ qua: a turn-back arrow over a gold disc. */
export const IconActionDiscard = (p: ActionIconProps) => (
  <Svg {...p}>
    {(a) => (
      <>
        <Accent color={a}>
          <circle cx={14} cy={14} r={6.5} />
        </Accent>
        <path d="M8.5 4L4 8.5 8.5 13" />
        <path d="M4 8.5h10a6.5 6.5 0 0 1 0 13H9" />
      </>
    )}
  </Svg>
);

/** Xóa hóa đơn: a bin with a gold body. */
export const IconActionDelete = (p: ActionIconProps) => (
  <Svg {...p}>
    {(a) => (
      <>
        <Accent color={a}>
          <path d="M5.5 7l1.2 14h10.6l1.2-14z" />
        </Accent>
        <path d="M5.5 7l1.2 14h10.6l1.2-14" />
        <path d="M3 7h18M9 7V3.5h6V7" />
        <path d="M10 10.5v7M14 10.5v7" strokeWidth={1.3} />
      </>
    )}
  </Svg>
);
