-- Thesis methods: fixed-sequence LTT is the default, a noise-corrected method, a decision tier
-- (merge / review / reject; the PR label stays AUTO-MERGE or NEEDS REVIEW) and per-repository
-- calibrations. Additive only: existing runs keep their values.

alter table repos drop constraint if exists repos_method_check;
alter table repos add constraint repos_method_check check (method in ('crc', 'ltt', 'noisy'));
alter table repos alter column method set default 'ltt';
alter table repos add column if not exists delta numeric(4, 3) not null default 0.100;
alter table repos add column if not exists beta numeric(4, 3) not null default 0.100;
-- Benchmark calibrations are no longer delivered: a guarantee measured on other projects does not carry over.
alter table repos alter column calibration_ref set default 'none';

alter table user_settings drop constraint if exists user_settings_default_method_check;
alter table user_settings add constraint user_settings_default_method_check check (default_method in ('crc', 'ltt', 'noisy'));
alter table user_settings alter column default_method set default 'ltt';

alter table runs add column if not exists tier text check (tier in ('merge', 'review', 'reject'));
alter table runs add column if not exists reject_threshold double precision;
alter table runs add column if not exists certified boolean;
alter table runs add column if not exists oracle text;

-- A calibration built for one repository (scope repo:<owner/name>). Benchmark ones have repo_id null and never merge.
create table if not exists calibrations (
  id bigserial primary key,
  repo_id bigint references repos on delete cascade,
  source text not null,
  scope text not null,
  schema int not null default 2,
  n_calibration int not null,
  n_audit int not null default 0,
  kappa numeric(4, 3),
  fingerprint text not null,
  created_at timestamptz not null default now()
);
create index if not exists calibrations_repo on calibrations (repo_id);
