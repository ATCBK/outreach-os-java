"use client";

import { RiMoonLine, RiSunLine } from "@remixicon/react";
import { IconButton } from "@/components/ui";
import { useTheme } from "@/components/providers";

export interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <IconButton
      icon={isDark ? RiSunLine : RiMoonLine}
      label={isDark ? "切换到浅色模式" : "切换到深色模式"}
      variant="ghost"
      size="sm"
      className={className}
      onClick={toggleTheme}
    />
  );
}
