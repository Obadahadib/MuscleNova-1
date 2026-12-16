"use client";

import { useActionForm } from "./use-action-form";
import { saveArticleAction, saveSupplementAction } from "@/app/actions/research";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { checkbox } from "@/components/ui/notices";
import { SubmitButton } from "@/components/ui/submit-button";
import { EVIDENCE_LABELS, EVIDENCE_LEVELS, RESEARCH_CATEGORIES, RESEARCH_CATEGORY_LABELS, RESEARCH_TYPES, RESEARCH_TYPE_INFO, REVIEW_LABELS, REVIEW_STATUSES } from "@/lib/research";
import { FormMessage } from "./form-shell";

const MUSCLE_GROUPS = ["arms", "shoulders", "chest", "back", "legs"] as const;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function Checks({ name, options, selected }: { name: string; options: { value: string; label: string }[]; selected: string[] }) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-2">
      {options.map((o) => (
        <label key={o.value} className="flex items-center gap-2.5 text-sm text-navy">
          <input type="checkbox" name={name} value={o.value} defaultChecked={selected.includes(o.value)} className={checkbox} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export type ArticleValues = {
  id?: string;
  title: string;
  slug: string;
  authors: string;
  journal: string;
  year: string;
  researchType: string;
  summary: string;
  keyFindings: string;
  limitations: string;
  practicalImplications: string;
  doi: string;
  sourceUrl: string;
  fullTextUrl: string;
  pmid: string;
  categories: string[];
  tags: string;
  muscleCategories: string[];
  reviewStatus: string;
};

export const emptyArticle: ArticleValues = {
  title: "", slug: "", authors: "", journal: "", year: "", researchType: "", summary: "", keyFindings: "", limitations: "", practicalImplications: "",
  doi: "", sourceUrl: "", fullTextUrl: "", pmid: "", categories: [], tags: "", muscleCategories: [], reviewStatus: "ai_drafted",
};

export function ArticleForm({ values }: { values: ArticleValues }) {
  const { state, pending, formProps } = useActionForm(saveArticleAction);
  const f = state?.fields;
  return (
    <form {...formProps} className="space-y-5" noValidate>
      <FormMessage state={state} />
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}

      <fieldset className="space-y-5">
        <legend className="text-sm font-bold text-navy">The publication</legend>
        <p className="-mt-4 text-xs text-navy-soft">Copy these details exactly from the publisher&apos;s page or PubMed. Never fill them in from memory.</p>
        <TextAreaField label="Title" name="title" defaultValue={values.title} rows={2} maxLength={400} required error={f?.title} />
        <TextAreaField label="Authors" name="authors" defaultValue={values.authors} rows={4} error={f?.authors} hint="One author per line, in the published order." />
        <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
          <Field label="Journal" name="journal" defaultValue={values.journal} maxLength={200} error={f?.journal} />
          <Field label="Year" name="year" type="number" min={1900} max={2100} defaultValue={values.year} error={f?.year} />
        </div>
        <SelectField label="Research type" name="researchType" defaultValue={values.researchType} error={f?.researchType}>
          <option value="">Choose…</option>
          {RESEARCH_TYPES.map((t) => (
            <option key={t} value={t}>
              {RESEARCH_TYPE_INFO[t].label}
            </option>
          ))}
        </SelectField>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="DOI" name="doi" defaultValue={values.doi} maxLength={200} error={f?.doi} hint="For example 10.1136/bjsports-2017-097608." />
          <Field label="PubMed ID (optional)" name="pmid" defaultValue={values.pmid} maxLength={9} inputMode="numeric" error={f?.pmid} />
        </div>
        <Field label="Link to the original publication" name="sourceUrl" type="url" defaultValue={values.sourceUrl} maxLength={500} error={f?.sourceUrl} hint="Leave empty to use the DOI link." />
        <Field label="Free full text (optional)" name="fullTextUrl" type="url" defaultValue={values.fullTextUrl} maxLength={500} error={f?.fullTextUrl} hint="Only a legally free copy, such as PubMed Central or the publisher's open-access page." />
      </fieldset>

      <fieldset className="space-y-5 border-t border-line pt-5">
        <legend className="sr-only">MuscleNova&apos;s description</legend>
        <p className="text-sm font-bold text-navy">MuscleNova&apos;s description</p>
        <p className="-mt-4 text-xs text-navy-soft">Write in your own words. Do not paste the abstract or other copyrighted text, and do not state anything the publication does not support.</p>
        <Field label="Web address" name="slug" defaultValue={values.slug} maxLength={100} required error={f?.slug} hint="Lowercase letters, numbers and hyphens, such as protein-timing-and-muscle-gains." />
        <TextAreaField label="Summary" name="summary" defaultValue={values.summary} rows={5} maxLength={3000} required error={f?.summary} />
        <TextAreaField label="Key findings" name="keyFindings" defaultValue={values.keyFindings} rows={5} error={f?.keyFindings} hint="One per line." />
        <TextAreaField label="Limitations" name="limitations" defaultValue={values.limitations} rows={4} error={f?.limitations} hint="One per line. Say what the study cannot tell us." />
        <TextAreaField label="Practical implications" name="practicalImplications" defaultValue={values.practicalImplications} rows={4} error={f?.practicalImplications} hint="One per line." />
        <SelectField label="Review status" name="reviewStatus" defaultValue={values.reviewStatus} error={f?.reviewStatus} hint="Choose “expert-reviewed” only after a qualified person has checked this description against the publication.">
          {REVIEW_STATUSES.map((r) => (
            <option key={r} value={r}>
              {REVIEW_LABELS[r]}
            </option>
          ))}
        </SelectField>
      </fieldset>

      <fieldset className="space-y-5 border-t border-line pt-5">
        <legend className="sr-only">Classification</legend>
        <div>
          <p className="mb-2 text-sm font-semibold text-navy">Categories</p>
          <Checks name="categories" options={RESEARCH_CATEGORIES.map((c) => ({ value: c, label: RESEARCH_CATEGORY_LABELS[c] }))} selected={values.categories} />
          {f?.categories ? <p className="mt-1.5 text-xs font-medium text-danger">{f.categories}</p> : null}
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-navy">Related muscle groups</p>
          <Checks name="muscleCategories" options={MUSCLE_GROUPS.map((m) => ({ value: m, label: cap(m) }))} selected={values.muscleCategories} />
          <p className="mt-1.5 text-xs text-navy-soft">Tick a group only when the study measured or concerns it. Leave empty for general training research.</p>
        </div>
        <Field label="Tags" name="tags" defaultValue={values.tags} maxLength={400} error={f?.tags} hint="Separate with commas, such as sets, volume." />
      </fieldset>

      <SubmitButton pending={pending} pendingLabel="Saving…">
        {values.id ? "Save article" : "Create draft"}
      </SubmitButton>
    </form>
  );
}

export type SupplementValues = { id: string; name: string; whatItIs: string; evidence: string; evidenceLevel: string; benefits: string; limitations: string; risks: string; status: string };

export function SupplementForm({ values }: { values: SupplementValues }) {
  const { state, pending, formProps } = useActionForm(saveSupplementAction);
  const f = state?.fields;
  const id = (name: string) => `${values.id}-${name}`;
  return (
    <form {...formProps} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="id" value={values.id} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={id("name")} label="Name" name="name" defaultValue={values.name} maxLength={80} required error={f?.name} />
        <SelectField id={id("status")} label="Visibility" name="status" defaultValue={values.status} error={f?.status}>
          <option value="published">Published</option>
          <option value="draft">Hidden (draft)</option>
        </SelectField>
      </div>
      <TextAreaField id={id("what")} label="What it is" name="whatItIs" defaultValue={values.whatItIs} rows={3} maxLength={1500} required error={f?.whatItIs} />
      <TextAreaField id={id("evidence")} label="What the evidence says" name="evidence" defaultValue={values.evidence} rows={5} maxLength={2000} required error={f?.evidence} hint="State only what the linked research supports." />
      <SelectField id={id("level")} label="How well supported" name="evidenceLevel" defaultValue={values.evidenceLevel} error={f?.evidenceLevel}>
        {EVIDENCE_LEVELS.map((l) => (
          <option key={l} value={l}>
            {EVIDENCE_LABELS[l]}
          </option>
        ))}
      </SelectField>
      <TextAreaField id={id("benefits")} label="Potential benefits" name="benefits" defaultValue={values.benefits} rows={3} error={f?.benefits} hint="One per line." />
      <TextAreaField id={id("limitations")} label="Limitations" name="limitations" defaultValue={values.limitations} rows={3} error={f?.limitations} hint="One per line." />
      <TextAreaField id={id("risks")} label="Possible risks" name="risks" defaultValue={values.risks} rows={3} error={f?.risks} hint="One per line. Do not give medical or dosing advice." />
      <SubmitButton pending={pending} pendingLabel="Saving…">
        Save supplement
      </SubmitButton>
    </form>
  );
}
