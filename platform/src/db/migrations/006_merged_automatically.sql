-- Whether GitHub merged a fix by itself (auto-merge) or a person did. Null until known; reconcile fills it in.
alter table outcomes add column if not exists merged_automatically boolean;
