"use client";

import type { KeyboardEvent } from "react";
import { deleteKnowledgeAction, saveAiSettingsAction, saveCoachAction, saveKnowledgeAction, sendMessageAction } from "@/app/actions/coaches";
import { CoachAvatar } from "@/components/coaches/avatar";
import { Button } from "@/components/ui/button";
import { Field, SelectField, TextAreaField } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { COACH_AVATARS } from "@/lib/coach-avatars";
import { FormMessage } from "./form-shell";
import { useActionForm } from "./use-action-form";

/** The chat box. Enter sends; Shift+Enter starts a new line. */
export function ChatForm({ coach, coachName, conversationId, maxLength }: { coach: string; coachName: string; conversationId: string | null; maxLength: number }) {
  const { state, pending, formProps } = useActionForm(sendMessageAction);
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }
  return (
    <form {...formProps} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="coach" value={coach} />
      <input type="hidden" name="conversationId" value={conversationId ?? ""} />
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="question" className="sr-only">
            Your question for the {coachName}
          </label>
          <textarea
            id="question"
            name="question"
            rows={2}
            maxLength={maxLength}
            required
            onKeyDown={onKeyDown}
            placeholder={`Ask the ${coachName}…`}
            className="block w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy placeholder:text-navy-soft/60 focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15"
          />
        </div>
        <SubmitButton pending={pending} pendingLabel="Sending…">
          Send
        </SubmitButton>
      </div>
    </form>
  );
}

function Toggle({ name, checked, title, children, tone = "plain" }: { name: string; checked: boolean; title: string; children: React.ReactNode; tone?: "plain" | "warn" }) {
  return (
    <label className={`flex items-start gap-3 rounded-xl border p-4 ${tone === "warn" ? "border-warn-ink/20 bg-warn-tint" : "border-line bg-canvas"}`}>
      <input type="checkbox" name={name} defaultChecked={checked} className="mt-0.5 size-4 accent-electric" />
      <span>
        <span className="block text-sm font-semibold text-navy">{title}</span>
        <span className="block text-xs text-navy-soft">{children}</span>
      </span>
    </label>
  );
}

export type CoachFormValues = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  specialties: string;
  systemPrompt: string;
  responseRules: string;
  provider: string;
  model: string;
  defaultAvatar: string;
  maxExercises: number;
  maxMuscles: number;
  maxNotes: number;
  enabled: boolean;
};

export function CoachForm({ values, providers, models }: { values: CoachFormValues; providers: { id: string; label: string }[]; models: { id: string; label: string }[] }) {
  const { state, pending, formProps } = useActionForm(saveCoachAction);
  const f = state?.fields ?? {};
  return (
    <form {...formProps} className="space-y-8" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="slug" value={values.slug} />

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-bold text-navy">Identity</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" name="name" defaultValue={values.name} error={f.name} required />
          <Field label="Tagline" name="tagline" defaultValue={values.tagline} error={f.tagline} required />
        </div>
        <TextAreaField label="Description" name="description" defaultValue={values.description} error={f.description} hint="Shown to members on the coach's page. Written in the coach's own voice." />
        <TextAreaField label="Specialties" name="specialties" defaultValue={values.specialties} error={f.specialties} hint="One per line." className="min-h-36" />
        <div>
          <p className="mb-2 text-sm font-semibold text-navy">Default avatar</p>
          <div className="flex flex-wrap gap-3">
            {COACH_AVATARS.map((a) => (
              <label key={a.id} className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-line bg-canvas p-3 text-xs font-semibold text-navy has-[:checked]:border-electric has-[:checked]:bg-electric-tint">
                <CoachAvatar avatar={a.id} size={56} />
                <span className="flex items-center gap-1.5">
                  <input type="radio" name="defaultAvatar" value={a.id} defaultChecked={values.defaultAvatar === a.id} className="accent-electric" />
                  {a.label}
                </span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-navy-soft">Members can pick a different avatar for themselves.</p>
          {f.defaultAvatar ? <p className="mt-1.5 text-sm text-danger">{f.defaultAvatar}</p> : null}
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-bold text-navy">Instructions</legend>
        <TextAreaField label="Coach instructions (system prompt)" name="systemPrompt" defaultValue={values.systemPrompt} error={f.systemPrompt} className="min-h-72 font-mono text-xs" hint="Sent to the AI model when live AI is on. Demo responses do not use it." />
        <TextAreaField label="Response rules" name="responseRules" defaultValue={values.responseRules} error={f.responseRules} className="min-h-32" hint="How the coach should answer. The platform's safety rules are always added after these." />
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-bold text-navy">Knowledge retrieval</legend>
        <p className="text-sm text-navy-soft">How much of the library this coach reads for each question. It only ever reads its own muscle category.</p>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Named exercises" name="maxExercises" type="number" min={1} max={8} defaultValue={values.maxExercises} error={f.maxExercises} />
          <Field label="Muscles" name="maxMuscles" type="number" min={1} max={8} defaultValue={values.maxMuscles} error={f.maxMuscles} />
          <Field label="Knowledge notes" name="maxNotes" type="number" min={0} max={6} defaultValue={values.maxNotes} error={f.maxNotes} />
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-bold text-navy">Availability and model</legend>
        <Toggle name="enabled" checked={values.enabled} title="Coach is switched on">
          When off, members cannot send this coach any messages. Existing conversations are kept.
        </Toggle>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField label="Answer source" name="provider" defaultValue={values.provider} error={f.provider} hint="A live provider is only used when the master switch is on and a key is set on the server.">
            <option value="demo">Demo mode (prepared responses, free)</option>
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} — live AI, paid
              </option>
            ))}
          </SelectField>
          <SelectField label="Model for live AI" name="model" defaultValue={values.model} error={f.model} hint="Ignored in demo mode.">
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </SelectField>
        </div>
      </fieldset>

      <SubmitButton pending={pending} pendingLabel="Saving…">
        Save coach
      </SubmitButton>
    </form>
  );
}

export type AiSettingsValues = { liveEnabled: boolean; dailyMessagesPerUser: number; monthlyBudgetUsd: number; maxOutputTokens: number; historyTurns: number; safetyRules: string; extraSafetyTerms: string };

export function AiSettingsForm({ values }: { values: AiSettingsValues }) {
  const { state, pending, formProps } = useActionForm(saveAiSettingsAction);
  const f = state?.fields ?? {};
  return (
    <form {...formProps} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <Toggle name="liveEnabled" checked={values.liveEnabled} title="Live AI master switch" tone="warn">
        Off by default. While it is off, no AI provider is ever called and nothing can be charged, whatever the individual coaches are set to. Untick it to stop all live AI immediately.
      </Toggle>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Monthly budget (US dollars)" name="monthlyBudgetUsd" type="number" min={0} step="0.5" defaultValue={values.monthlyBudgetUsd} error={f.monthlyBudgetUsd} hint="When this month's estimated spend reaches this amount, all coaches fall back to demo mode." />
        <Field label="Messages per member per day" name="dailyMessagesPerUser" type="number" min={1} max={500} defaultValue={values.dailyMessagesPerUser} error={f.dailyMessagesPerUser} hint="Applies in demo and live mode." />
        <Field label="Maximum length of a live answer (tokens)" name="maxOutputTokens" type="number" min={500} max={16000} step={100} defaultValue={values.maxOutputTokens} error={f.maxOutputTokens} hint="Caps the cost of a single answer." />
        <Field label="Earlier messages sent with each question" name="historyTurns" type="number" min={0} max={40} defaultValue={values.historyTurns} error={f.historyTurns} hint="More gives the coach more memory and costs more." />
      </div>
      <TextAreaField label="Safety rules" name="safetyRules" defaultValue={values.safetyRules} error={f.safetyRules} className="min-h-36" hint="Added to every coach's instructions when live AI is on." />
      <TextAreaField
        label="Extra words that trigger the medical referral"
        name="extraSafetyTerms"
        defaultValue={values.extraSafetyTerms}
        error={f.extraSafetyTerms}
        hint="Separate with commas. Pain, injury and drug terms are always covered; add anything else you want referred to a healthcare professional."
      />
      <SubmitButton pending={pending} pendingLabel="Saving…">
        Save AI settings
      </SubmitButton>
    </form>
  );
}

export type KnowledgeFormValues = { id: string; coachSlug: string; title: string; keywords: string; content: string; enabled: boolean };

export function KnowledgeForm({ values, coaches }: { values: KnowledgeFormValues; coaches: { slug: string; name: string }[] }) {
  const { state, pending, formProps } = useActionForm(saveKnowledgeAction);
  const f = state?.fields ?? {};
  const uid = values.id || "new";
  return (
    <div className="space-y-4">
      <form {...formProps} className="space-y-4" noValidate>
        <FormMessage state={state} />
        <input type="hidden" name="id" value={values.id} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`title-${uid}`} className="mb-1.5 block text-sm font-semibold text-navy">
              Title
            </label>
            <input id={`title-${uid}`} name="title" defaultValue={values.title} className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-navy focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15" />
            {f.title ? <p className="mt-1.5 text-sm text-danger">{f.title}</p> : null}
          </div>
          <div>
            <label htmlFor={`coach-${uid}`} className="mb-1.5 block text-sm font-semibold text-navy">
              Used by
            </label>
            <select id={`coach-${uid}`} name="coachSlug" defaultValue={values.coachSlug} className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-navy focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15">
              <option value="">All five coaches</option>
              {coaches.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name} only
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor={`keywords-${uid}`} className="mb-1.5 block text-sm font-semibold text-navy">
            Keywords
          </label>
          <input id={`keywords-${uid}`} name="keywords" defaultValue={values.keywords} className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-navy focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15" />
          {f.keywords ? <p className="mt-1.5 text-sm text-danger">{f.keywords}</p> : <p className="mt-1.5 text-xs text-navy-soft">Separate with commas. The note is used when a question contains one of these words or phrases.</p>}
        </div>
        <div>
          <label htmlFor={`content-${uid}`} className="mb-1.5 block text-sm font-semibold text-navy">
            Content
          </label>
          <textarea id={`content-${uid}`} name="content" defaultValue={values.content} className="min-h-40 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15" />
          {f.content ? <p className="mt-1.5 text-sm text-danger">{f.content}</p> : <p className="mt-1.5 text-xs text-navy-soft">Write only what you can stand behind. Do not add studies or statistics you cannot source.</p>}
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold text-navy">
          <input type="checkbox" name="enabled" defaultChecked={values.enabled} className="size-4 accent-electric" />
          In use
        </label>
        <SubmitButton pending={pending} pendingLabel="Saving…" size="sm">
          {values.id ? "Save note" : "Add note"}
        </SubmitButton>
      </form>
      {values.id ? (
        <form action={deleteKnowledgeAction} className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <input type="hidden" name="id" value={values.id} />
          <label className="flex items-center gap-2 text-sm text-navy-soft">
            <input type="checkbox" name="confirm" className="size-4 accent-electric" />
            Yes, delete this note permanently
          </label>
          <Button variant="danger" size="sm">
            Delete note
          </Button>
        </form>
      ) : null}
    </div>
  );
}
