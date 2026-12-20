import { cn } from "@/lib/cn";

export interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
}

const markSizes = {
  sm: "h-[30px] w-[30px] rounded-[8px]",
  md: "h-[34px] w-[34px] rounded-[9px]",
  lg: "h-10 w-10 rounded-[11px]",
} as const;

const nameSizes = {
  sm: "text-[15px]",
  md: "text-base",
  lg: "text-lg",
} as const;

export function Logo({
  className,
  size = "md",
  showSubtitle = false,
}: LogoProps) {
  return (
    <div className={cn("flex select-none items-center gap-2.5", className)}>
      <img
        src="/brand/logo.png"
        alt=""
        aria-hidden
        width={40}
        height={40}
        className={cn("shrink-0 object-contain", markSizes[size])}
      />
      <span className="min-w-0 leading-tight">
        <span
          className={cn(
            "block font-semibold tracking-tight text-ink",
            nameSizes[size],
          )}
        >
          发邮件
        </span>
        {showSubtitle ? (
          <span className="mt-0.5 block text-[11px] font-medium tracking-wide text-ink-3">
            Outreach OS
          </span>
        ) : null}
      </span>
    </div>
  );
}
