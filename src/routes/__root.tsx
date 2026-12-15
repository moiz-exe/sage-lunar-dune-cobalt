import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import appCss from "../styles.css?url";

const APP_NAME = "Endless Runner";
const APP_BASE = import.meta.env.BASE_URL;
const IS_GITHUB_PAGES = import.meta.env.VITE_GITHUB_PAGES === "true";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: APP_NAME },
      { name: "description", content: "Jump and slide through a sunlit sandstone canyon. How far can you run?" },
      { name: "theme-color", content: "#6EAFDC" },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: `${APP_BASE}favicon.svg` },
      { rel: "stylesheet", href: appCss },
      ...(!IS_GITHUB_PAGES
        ? [{ rel: "manifest", href: "/__grok/manifest.webmanifest" }]
        : []),
      { rel: "apple-touch-icon", href: `${APP_BASE}__grok/icon-180.png` },
    ],
  }),
  component: () => (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <Outlet />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
