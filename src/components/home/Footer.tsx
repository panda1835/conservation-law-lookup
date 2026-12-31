import { useLocale } from "next-intl";
export function Footer() {
  const locale = useLocale();
  return (
    <footer className="mt-12 border-t pt-8 pb-4">
      <div className="max-w-6xl mx-auto px-4 text-center text-sm text-muted-foreground">
        <p className="mb-2">
          Built by <span className="font-medium text-foreground">Phuc</span>{" "}
          with ❤️
        </p>
        <p className="mb-2">© {new Date().getFullYear()} All rights reserved</p>
        <div className="flex justify-center gap-4 text-xs">
          <a
            href="mailto:lehoangphuc1820@gmail.com"
            className="hover:text-foreground transition-colors"
          >
            lehoangphuc1820@gmail.com
          </a>
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs">
          <a href={`/${locale}/ai-species`} className="hover:text-foreground transition-colors">
            {locale === "vi" ? "Các loài được AI nhận diện" : "AI supported species"}
          </a>
          <a href={`/${locale}/api-docs`} className="hover:text-foreground transition-colors">
            {locale === "vi" ? "Tài liệu API" : "API documentation"}
          </a>
          <a
            href={`/${locale}/privacy-policy`}
            className="hover:text-foreground transition-colors text-xs"
            target="_blank"
            rel="noopener noreferrer"
          >
            {locale === "vi" ? "Chính sách Bảo mật" : "Privacy Policy"}
          </a>
        </div>
      </div>
    </footer>
  );
}
