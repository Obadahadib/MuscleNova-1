import type { Metadata } from "next";
import Link from "next/link";
import { ArticleForm, emptyArticle } from "@/components/forms/research-forms";
import { Card, PageHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: "New research article" };

export default async function NewArticlePage() {
  await requireAdmin();
  return (
    <>
      <p className="mb-2 text-sm text-navy-soft">
        <Link href="/admin/research" className="font-semibold text-electric-deep hover:underline">
          Research library
        </Link>{" "}
        / New article
      </p>
      <PageHeader title="New research article" description="The article is saved as a draft. You can add references and related exercises after saving, then publish it." />
      <div className="mb-5">
        <Alert tone="warn">
          <strong>Accuracy first.</strong> Only add publications you have looked up yourself. Copy the title, authors, journal, year and DOI from the publisher or PubMed, and write the summary in your own words: do not paste the abstract.
        </Alert>
      </div>
      <Card className="max-w-3xl">
        <ArticleForm values={emptyArticle} />
      </Card>
    </>
  );
}
