import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";

import { Footer } from "@/components/home/Footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { docs } from "./content";
import { CopyUrl } from "./CopyUrl";

type PageProps = { params: Promise<{ locale: string }> };

const endpoints = [
  { key: "sources", path: "/api/v1/sources", example: "/api/v1/sources" },
  {
    key: "species",
    path: "/api/v1/species",
    example: "/api/v1/species?q=elephas&source=tt85-2025&limit=10",
  },
  {
    key: "detail",
    path: "/api/v1/species/{id}",
    example: "/api/v1/species/sp_elephas-maximus",
  },
] as const;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const content = docs[locale === "vi" ? "vi" : "en"];
  return { title: content.title, description: content.description };
}

export default async function ApiDocsPage({ params }: PageProps) {
  const { locale } = await params;
  const content = docs[locale === "vi" ? "vi" : "en"];

  return (
    <div className="mx-auto max-w-4xl">
      <article className="space-y-8">
        <header className="space-y-4">
          <Link
            href={`/${locale}`}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {content.back}
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight">{content.title}</h1>
          <p className="max-w-2xl text-muted-foreground">{content.description}</p>
        </header>

        <nav aria-label={content.endpoints} className="flex flex-wrap gap-x-6 gap-y-2 border-y py-3 text-sm">
          {endpoints.map(({ key }) => (
            <a key={key} href={`#${key}`} className="font-medium underline-offset-4 hover:underline">
              {content[key].title}
            </a>
          ))}
          <a href="#errors" className="font-medium underline-offset-4 hover:underline">
            {content.errors}
          </a>
        </nav>

        {endpoints.map(({ key, path, example }) => (
          <section key={key} id={key} className="scroll-mt-6" aria-labelledby={`${key}-title`}>
            <Card>
              <CardHeader className="gap-3">
                <h2 id={`${key}-title`} className="text-xl font-semibold">{content[key].title}</h2>
                <div className="flex min-w-0 items-center gap-3">
                  <Badge variant="secondary">GET</Badge>
                  <code className="min-w-0 break-all text-sm">{path}</code>
                </div>
                <p className="text-sm text-muted-foreground">{content[key].description}</p>
              </CardHeader>

              <CardContent className="space-y-5 text-sm">
                {key === "species" && (
                  <section className="space-y-2" aria-labelledby="parameters">
                    <h3 id="parameters" className="font-semibold">{content.parameters}</h3>
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b text-muted-foreground">
                          <th className="py-2 pr-4 font-medium" scope="col">{content.parameter}</th>
                          <th className="py-2 font-medium" scope="col">{content.behavior}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(content.query).map(([name, description]) => (
                          <tr className="border-b align-top last:border-0" key={name}>
                            <th className="py-2 pr-4 font-normal" scope="row"><code>{name}</code></th>
                            <td className="py-2 text-muted-foreground">{description}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                )}

                <div className="space-y-2">
                  <h3 className="font-semibold">{content.example}</h3>
                  <pre className="overflow-x-auto rounded-md border bg-muted/50 p-3"><code>GET {example}</code></pre>
                  <div className="flex flex-wrap items-center gap-2">
                    <CopyUrl path={example} label={content.copy} copied={content.copied} failed={content.copyFailed} />
                    <Button asChild size="sm" variant="ghost">
                      <a href={example} target="_blank" rel="noopener noreferrer">
                        {content.open}
                        <ExternalLink aria-hidden="true" />
                      </a>
                    </Button>
                  </div>
                </div>

                <div className="space-y-1">
                  <h3 className="font-semibold">{content.response}</h3>
                  <p className="text-muted-foreground">{content[key].response}</p>
                </div>

                {key === "species" && (
                  <div className="space-y-1">
                    <h3 className="font-semibold">{content.pagination}</h3>
                    <p className="text-muted-foreground">{content.paginationDescription}</p>
                  </div>
                )}
                {key === "detail" && (
                  <div className="space-y-1">
                    <h3 className="font-semibold">{content.listingDetails}</h3>
                    <p className="text-muted-foreground">{content.listingDescription}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        ))}

        <section id="errors" aria-labelledby="errors-title" className="scroll-mt-6 space-y-3 text-sm">
          <h2 id="errors-title" className="text-xl font-semibold">{content.errors}</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt><code>400</code></dt>
            <dd className="text-muted-foreground">{content.invalidRequest}</dd>
            <dt><code>404</code></dt>
            <dd className="text-muted-foreground">{content.notFound}</dd>
          </dl>
          <p className="text-muted-foreground">{content.errorResponse}</p>
          <p className="text-muted-foreground">{content.caching}</p>
        </section>
      </article>

      <Footer />
    </div>
  );
}
