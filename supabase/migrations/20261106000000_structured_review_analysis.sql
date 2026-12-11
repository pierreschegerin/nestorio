alter table public.analysis_results
  add column if not exists themes jsonb not null default '[]'::jsonb,
  add column if not exists intent text,
  add column if not exists emotion text,
  add column if not exists urgency text,
  add column if not exists severity smallint,
  add column if not exists actionability text,
  add column if not exists confidence double precision;

alter table public.analysis_results
  drop constraint if exists analysis_results_intent_check,
  add constraint analysis_results_intent_check
    check (intent is null or intent in ('complaint', 'praise', 'suggestion', 'question', 'churn_risk', 'comparison')),
  drop constraint if exists analysis_results_emotion_check,
  add constraint analysis_results_emotion_check
    check (emotion is null or emotion in ('joy', 'satisfaction', 'disappointment', 'frustration', 'anger', 'neutral')),
  drop constraint if exists analysis_results_urgency_check,
  add constraint analysis_results_urgency_check
    check (urgency is null or urgency in ('low', 'medium', 'high')),
  drop constraint if exists analysis_results_severity_check,
  add constraint analysis_results_severity_check
    check (severity is null or severity between 1 and 4),
  drop constraint if exists analysis_results_actionability_check,
  add constraint analysis_results_actionability_check
    check (actionability is null or actionability in ('fix_issue', 'improve', 'maintain', 'none')),
  drop constraint if exists analysis_results_confidence_check,
  add constraint analysis_results_confidence_check
    check (confidence is null or confidence between 0 and 1);
