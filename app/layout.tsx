import "@fontsource-variable/inter/index.css";
import "./globals.css";
import { Provider } from "@/components/provider";
export const metadata = {
  title: "DeutschHub | Learn German",
  description: "Learn German with guided lessons, practice and feedback.",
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
