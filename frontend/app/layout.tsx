import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { AppProviders } from "@/components/providers";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: "发邮件 · AI 求职工作台",
  icons: { icon: "/brand/logo.png", shortcut: "/brand/logo.png", apple: "/brand/logo.png" },
  description:
    "本地优先的 AI 求职冷启动工作台：简历库、联系人、冷邮件策略、模板与跟进追踪。",
};

const themeInitScript = `(function(){try{var stored=localStorage.getItem("outreach-theme");var dark=stored==="dark";var root=document.documentElement;if(dark)root.classList.add("dark");root.style.colorScheme=dark?"dark":"light";}catch(error){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <AppProviders>
          <AppShell>{children}</AppShell>
        </AppProviders>
      </body>
    </html>
  );
}
