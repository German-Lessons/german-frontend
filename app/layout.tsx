import "@fontsource-variable/inter/index.css";
import "./globals.css";
import { Provider } from "@/components/provider";
export const metadata = {
  title: "DeutschHub | Learn German",
  description: "Learn German with guided lessons, practice and feedback.",
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/brand/app-icon-180.png", sizes: "180x180" }],
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
