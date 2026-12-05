-- A fix pull request closed without merging is finished: it no longer waits for review.
alter table outcomes add column if not exists closed_at timestamptz;
