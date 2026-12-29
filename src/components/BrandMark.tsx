/**
 * Official UniverX Brand Assets.
 * Preserves original aspect ratios and brand colors without distortion or redesign.
 */
export const UNIVERX_ICON_SRC = '/assets/aistudio/file_00000000a70892109cc0f1ff8f9e1e0c_46283dce.png';
export const UNIVERX_LOGO_SRC = '/assets/aistudio/file_0000000053a492108acfceb51e442639_e0f0f7f3.png';

export function BrandIcon({
  size = 'md',
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}) {
  const dims = {
    sm: 'w-8 h-8 rounded-[9px]',
    md: 'w-10 h-10 rounded-[11px]',
    lg: 'w-14 h-14 rounded-[16px]',
    xl: 'w-20 h-20 rounded-[22px]',
    '2xl': 'w-28 h-28 rounded-[28px]',
  }[size];

  return (
    <div
      className={`${dims} relative shrink-0 overflow-hidden bg-white shadow-sm ring-1 ring-black/5 dark:ring-white/10 ${className}`}
    >
      {/* Slight scale cleanly crops the black outer corners of the squircle PNG without distorting the inner emblem */}
      <img
        src={UNIVERX_ICON_SRC}
        alt="UniverX app icon"
        className="w-full h-full object-cover scale-[1.04]"
        draggable={false}
      />
    </div>
  );
}

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  className?: string;
}) {
  if (!showWordmark) {
    return <BrandIcon size={size} className={className} />;
  }

  const heightCls = {
    sm: 'h-7',
    md: 'h-8',
    lg: 'h-10',
    xl: 'h-14',
  }[size];

  return (
    <div
      className={`inline-flex items-center shrink-0 select-none dark:bg-white dark:px-2.5 dark:py-1 dark:rounded-xl dark:shadow-sm ${className}`}
    >
      <img
        src={UNIVERX_LOGO_SRC}
        alt="UniverX"
        className={`${heightCls} w-auto object-contain`}
        draggable={false}
      />
    </div>
  );
}
